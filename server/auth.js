import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { HttpError, findUser } from '../shared/api.js';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const COOKIE = 'neurobridge_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, 64);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

// Compared against when the email is unknown, so response time doesn't reveal who has an account.
const DUMMY_HASH = await hashPassword(randomUUID());

export async function verifyPassword(password, stored) {
  const [salt, key] = (stored || DUMMY_HASH).split(':').map((h) => Buffer.from(h, 'hex'));
  const matches = timingSafeEqual(key, await scryptAsync(password, salt, 64));
  return matches && Boolean(stored);
}

export const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function readToken(req) {
  const match = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]+)`));
  return match?.[1];
}

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
});

export function startSession(db, res, userId) {
  const token = randomBytes(32).toString('base64url');
  const expires = Date.now() + SESSION_MS;
  db.run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  db.run('INSERT INTO sessions VALUES (?, ?, ?)', hashToken(token), userId, expires);
  res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MS });
}

export function endSession(db, req, res) {
  const token = readToken(req);
  if (token) db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token));
  res.clearCookie(COOKIE, cookieOptions());
}

export const loadUser = (db) => (req, _res, next) => {
  const token = readToken(req);
  const session =
    token &&
    db.get(
      'SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
      hashToken(token),
      Date.now()
    );
  const user = session && findUser(db, session.user_id);
  req.user = user && !user.suspended ? user : null;
  next();
};

export function requireUser(req, _res, next) {
  next(req.user ? undefined : new HttpError(401, 'Please sign in first.'));
}

/** Stores a checked registration (see registration() in shared/api.js). */
export async function createUser(db, { user, profile, facility }, password, verification = 'pending') {
  const id = randomUUID();
  const password_hash = await hashPassword(password);
  const created_date = new Date().toISOString();
  db.tx(() => {
    if (db.get('SELECT 1 AS x FROM users WHERE email = ?', user.email)) {
      throw new HttpError(409, 'An account with this email already exists. Try signing in.');
    }
    if (facility) db.insert('facilities', facility);
    db.insert('users', { id, ...user, password_hash, verification, created_date });
    db.insert('profiles', { user_id: id, ...profile });
  });
  return id;
}
