// The web layer: sign-in, files and rate limits. The platform's own rules are in shared/api.js.
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { HttpError, createApi, findUser, registration, text } from '../shared/api.js';
import { mayRegister } from '../shared/operations.js';
import {
  createUser, endSession, hashPassword, hashToken, loadUser, requireUser, startSession, verifyPassword,
} from './auth.js';

function passwordOf(body, field = 'password') {
  const value = body?.[field];
  if (typeof value !== 'string' || value.length < 8) throw new HttpError(400, 'Use a password of at least 8 characters.');
  if (value.length > 200) throw new HttpError(400, 'That password is too long.');
  return value;
}
const given = (value) => String(value ?? '').slice(0, 200);
const emailOf = (body) => text(body, 'email', 'Email', { min: 1, max: 254 }).toLowerCase();

/** Trusts the file's own bytes, not the name or type the browser claims. */
function fileKind(buf) {
  if (!Buffer.isBuffer(buf)) return null;
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (buf.toString('latin1', 0, 5) === '%PDF-') return 'pdf';
  return null;
}

export function createApp({
  db, uploadDir, documentDir, distDir, sendMail = () => {}, appUrl = 'http://localhost:5173',
  live = false, authLimit = 20, writeLimit = 120,
}) {
  const app = express();
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
  mkdirSync(uploadDir, { recursive: true });
  mkdirSync(documentDir, { recursive: true });

  const platform = createApi({
    db, sendMail, appUrl, system: () => ({ live, appUrl, email: Boolean(sendMail.now) }),
    onPhotosRemoved: (urls) => urls
      .filter((url) => !db.get('SELECT 1 AS x WHERE EXISTS (SELECT 1 FROM equipment WHERE instr(photos, ?1) > 0) OR EXISTS (SELECT 1 FROM facilities WHERE photo = ?1)', url))
      .forEach((url) => rm(path.join(uploadDir, path.basename(url)), { force: true }).catch(console.error)),
  });

  app.use(helmet({
    contentSecurityPolicy: { directives: { imgSrc: ["'self'", 'data:', 'blob:'], upgradeInsecureRequests: null } },
  }));
  app.use('/uploads', express.static(uploadDir, { immutable: true, maxAge: '1y', index: false }));

  const api = express.Router();
  app.use('/api', api);
  api.get('/health', (_req, res) => res.json({ ok: Boolean(db.get('SELECT 1 AS ok')) }));
  // For checking TRUST_PROXY: this must show the visitor's own address, not the host's.
  api.get('/my-address', (req, res) => res.json({ address: req.ip }));
  api.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const limit = (windowMs, max, extra) => rateLimit({
    windowMs, limit: max, standardHeaders: true, legacyHeaders: false,
    message: { error: 'Too many attempts. Please wait a little and try again.' }, ...extra,
  });
  // Whole hospitals and mobile networks can share one address, so only failed sign-ins count here.
  const limiter = limit(15 * 60e3, authLimit, { skipSuccessfulRequests: true });
  const signUpLimiter = limit(15 * 60e3, authLimit * 5);
  api.use(limit(60e3, writeLimit, { skip: (req) => req.method === 'GET' }));
  api.use(express.json({ limit: '100kb' }));
  api.use(loadUser(db));

  // ----- accounts -----

  /** Emails a link that proves the address is theirs. Older links stop working. */
  const sendConfirmation = (user) => {
    const token = randomBytes(32).toString('base64url');
    db.run('DELETE FROM email_tokens WHERE user_id = ?', user.id);
    db.run('INSERT INTO email_tokens VALUES (?, ?, ?, ?)', hashToken(token), user.id, user.email, Date.now() + 48 * 3600e3);
    sendMail({
      to: user.email, subject: 'Confirm your email for NeuroBridge',
      text: `Please confirm that this is your email address. The link works for two days:\n${appUrl}/confirm#${token}\n\nIf you did not sign up, ignore this email.`,
    });
  };

  api.post('/auth/register', signUpLimiter, async (req, res) => {
    if (!mayRegister(db, live, given(req.body?.invite))) throw new HttpError(403, 'NeuroBridge is not open for sign-ups yet.');
    const password = passwordOf(req.body);
    const id = await createUser(db, registration(db, req.body), password);
    startSession(db, res, id);
    const user = findUser(db, id);
    sendConfirmation(user);
    res.status(201).json(user);
  });
  api.post('/auth/confirm', limiter, (req, res) => {
    const user = db.tx(() => {
      const t = db.get(
        `SELECT t.user_id FROM email_tokens t JOIN users u ON u.id = t.user_id AND u.email = t.email
         WHERE t.token_hash = ? AND t.expires_at > ?`, hashToken(given(req.body?.token)), Date.now());
      if (!t) throw new HttpError(400, 'This link has expired or was already used. Log in and ask for a new one.');
      db.run('UPDATE users SET email_verified = 1 WHERE id = ?', t.user_id);
      db.run('DELETE FROM email_tokens WHERE user_id = ?', t.user_id);
      return findUser(db, t.user_id);
    });
    if (user.verification === 'pending') platform.notify(db.all("SELECT id FROM users WHERE role = 'admin'").map((a) => a.id), 'review', 'A new account is waiting for verification.', '/admin/accounts');
    res.json({ ok: true });
  });
  const mailLimiter = limit(60 * 60e3, authLimit / 4, { keyGenerator: (req) => req.user.id });
  api.post('/auth/confirm/resend', requireUser, mailLimiter, (req, res) => {
    if (!req.user.email_verified) sendConfirmation(req.user);
    res.json({ ok: true });
  });
  api.post('/auth/email', requireUser, mailLimiter, async (req, res) => {
    const email = emailOf(req.body);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email address.');
    const row = db.get('SELECT password_hash FROM users WHERE id = ?', req.user.id);
    if (!(await verifyPassword(given(req.body.password), row.password_hash))) throw new HttpError(400, 'That password is incorrect.');
    if (email !== req.user.email) {
      if (db.get('SELECT 1 AS x FROM users WHERE email = ?', email)) throw new HttpError(409, 'Another account uses this email.');
      db.run('UPDATE users SET email = ?, email_verified = 0 WHERE id = ?', email, req.user.id);
      db.run('DELETE FROM password_resets WHERE user_id = ?', req.user.id);
      if (req.user.email_verified) {
        sendMail({ to: req.user.email, subject: 'Your NeuroBridge email address was changed', text: 'If you did not do this, please contact the NeuroBridge team right away.' });
      }
      sendConfirmation({ id: req.user.id, email });
    }
    res.json(findUser(db, req.user.id));
  });
  api.post('/auth/check-email', signUpLimiter, (req, res) => {
    // Lets the first registration step warn early. Registering would reveal the same thing.
    res.json({ taken: Boolean(db.get('SELECT 1 AS x FROM users WHERE email = ?', emailOf(req.body))) });
  });
  api.post('/auth/login', limiter, async (req, res) => {
    const row = db.get('SELECT id, password_hash, suspended FROM users WHERE email = ?', emailOf(req.body));
    if (!(await verifyPassword(given(req.body.password), row?.password_hash))) throw new HttpError(401, 'Email or password is incorrect.');
    if (row.suspended) throw new HttpError(403, 'This account has been suspended.');
    startSession(db, res, row.id);
    res.json(findUser(db, row.id));
  });
  api.post('/auth/logout', (req, res) => {
    endSession(db, req, res);
    res.json({ ok: true });
  });
  api.get('/auth/me', (req, res) => res.json(req.user));

  api.post('/auth/password', limiter, requireUser, async (req, res) => {
    const next = passwordOf(req.body, 'new_password');
    const row = db.get('SELECT password_hash FROM users WHERE id = ?', req.user.id);
    if (!(await verifyPassword(given(req.body.current_password), row.password_hash))) throw new HttpError(400, 'Your current password is incorrect.');
    db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(next), req.user.id);
    db.run('DELETE FROM sessions WHERE user_id = ?', req.user.id); // signs out other devices
    startSession(db, res, req.user.id);
    res.json({ ok: true });
  });
  api.post('/auth/forgot', signUpLimiter, (req, res) => {
    const user = db.get('SELECT id, email FROM users WHERE email = ? AND suspended = 0', emailOf(req.body));
    if (user) {
      const token = randomBytes(32).toString('base64url');
      db.run('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?', user.id, Date.now());
      db.run('INSERT INTO password_resets VALUES (?, ?, ?)', hashToken(token), user.id, Date.now() + 3600e3);
      sendMail({
        to: user.email, subject: 'Reset your NeuroBridge password',
        text: `Choose a new password here. The link works once, for one hour:\n${appUrl}/reset#${token}\n\nIf you did not ask for this, ignore this email. Your password has not changed.`,
      });
    }
    res.json({ ok: true }); // the same answer either way, so it doesn't reveal who has an account
  });
  api.post('/auth/reset', limiter, async (req, res) => {
    const hash = await hashPassword(passwordOf(req.body));
    db.tx(() => {
      const reset = db.get('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?', hashToken(given(req.body.token)), Date.now());
      if (!reset) throw new HttpError(400, 'This link has expired or was already used. Ask for a new one.');
      db.run('UPDATE users SET password_hash = ?, email_verified = 1 WHERE id = ?', hash, reset.user_id); // the link proved the address
      db.run('DELETE FROM password_resets WHERE user_id = ?', reset.user_id);
      db.run('DELETE FROM sessions WHERE user_id = ?', reset.user_id);
    });
    res.json({ ok: true });
  });
  api.delete('/me', limiter, requireUser, async (req, res) => {
    const row = db.get('SELECT password_hash FROM users WHERE id = ?', req.user.id);
    if (!(await verifyPassword(given(req.body?.password), row.password_hash))) throw new HttpError(400, 'That password is incorrect.');
    const files = platform.eraseUser(req.user);
    files.forEach((f) => rm(path.join(documentDir, f), { force: true }).catch(console.error));
    endSession(db, req, res);
    res.json({ ok: true });
  });

  // ----- files -----

  const raw = express.raw({ type: ['image/*', 'application/pdf'], limit: '8mb' });
  api.post('/uploads', requireUser, raw, async (req, res) => {
    const kind = fileKind(req.body);
    if (!kind || kind === 'pdf') throw new HttpError(400, 'Choose a JPG, PNG or WebP photo.');
    const name = `${randomUUID()}.${kind}`;
    await writeFile(path.join(uploadDir, name), req.body);
    res.status(201).json({ url: `/uploads/${name}` });
  });
  api.post('/documents', requireUser, raw, async (req, res) => {
    const kind = fileKind(req.body);
    if (!kind) throw new HttpError(400, 'Choose a PDF or a photo (JPG, PNG or WebP).');
    const purpose = req.query.purpose === 'verification' ? 'verification' : 'request';
    const name = given(req.query.name).replace(/[^\w .()-]/g, '_').slice(0, 100) || 'Document';
    const id = randomUUID();
    const file = `${id}.${kind}`;
    await writeFile(path.join(documentDir, file), req.body);
    db.insert('documents', { id, owner_id: req.user.id, purpose, name, file, created_date: new Date().toISOString() });
    res.status(201).json({ id, name, purpose });
  });
  api.get('/documents/:id/file', requireUser, (req, res) => {
    const doc = db.get('SELECT * FROM documents WHERE id = ?', req.params.id);
    if (!doc || (doc.owner_id !== req.user.id && req.user.role !== 'admin')) throw new HttpError(404, 'This document no longer exists.');
    if (doc.owner_id !== req.user.id) platform.record(req.user, 'document', doc.id, 'opened');
    res.sendFile(doc.file, { root: documentDir, headers: { 'Content-Disposition': `inline; filename="${doc.name}"`, 'Cache-Control': 'no-store' } });
  });

  // ----- everything else -----

  api.post('/admin/test-email', requireUser, async (req, res) => {
    if (req.user.role !== 'admin') throw new HttpError(403, 'Your account does not have access to this.');
    if (!sendMail.now) throw new HttpError(409, 'No email service is connected. Set SMTP_URL and MAIL_FROM.');
    try {
      await sendMail.now({ to: req.user.email, subject: 'NeuroBridge test email', text: 'Email from NeuroBridge is working.' });
    } catch (e) {
      throw new HttpError(409, `The email service refused it: ${String(e.message).slice(0, 200)}`);
    }
    res.json({ to: req.user.email });
  });

  api.use((req, res) => {
    res.json(platform.handle({ method: req.method, path: req.path, query: req.query, body: req.body, me: req.user }));
  });

  if (distDir && existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*path}', (req, res, next) =>
      /^\/(uploads|equipment|places)\//.test(req.path) ? next() : res.sendFile('index.html', { root: distDir }));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    let status = err.status || 500;
    let message = err instanceof HttpError ? err.message : 'That request was not valid.';
    if (err.type === 'entity.too.large') message = 'That file is too large (8 MB at most).';
    if (status >= 500) {
      console.error(err);
      message = 'Something went wrong on our side. Please try again.';
    }
    res.status(status).json({ error: message });
  });
  return app;
}
