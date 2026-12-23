// Running the service: the team, hospital agreements, transport partners, launch checks and data retention.
import { PARTNER_STAGES, PROFESSIONS, REGIONS } from './options.js';

export const getSetting = (db, key) => db.get('SELECT value FROM settings WHERE key = ?', key)?.value ?? '';
export const setSetting = (db, key, value) =>
  db.run('INSERT INTO settings VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', key, value);
const DAY = 86400e3;
const today = () => new Date().toISOString().slice(0, 10);
const CLOSED = "('rejected','cancelled','fulfilled')";

/** Sign-ups stay closed on a live site until an administrator opens them. An invite code still lets the team in. */
export function mayRegister(db, live, invite) {
  if (!live || getSetting(db, 'signups') === 'open') return true;
  const code = getSetting(db, 'invite');
  return Boolean(code) && invite === code;
}

export function addOperations({ route, db, no, text, choice, isoDate, uuid, code, now, notify, record, system, setFacilityPhoto }) {
  // ----- what visitors may know -----

  route('GET', '/status', 'public', () => ({
    open: mayRegister(db, system().live),
    dpc_number: getSetting(db, 'dpc_number'), privacy_contact: getSetting(db, 'privacy_contact'),
  }));

  // ----- the team -----

  const clinicians = () =>
    db.all(`SELECT c.*, p.full_name FROM clinicians c JOIN users u ON u.id = c.user_id JOIN profiles p ON p.user_id = u.id
      WHERE u.role = 'admin' AND u.suspended = 0 AND c.expires_date >= ?`, today());

  route('GET', '/admin/team', 'admin', () => ({
    invite: mayRegister(db, system().live) ? '' : getSetting(db, 'invite'),
    people: db.all(
      `SELECT u.id, u.email, u.suspended, p.full_name, p.phone, c.profession, c.council, c.reg_number, c.expires_date, c.check_note,
         c.checked_date, k.full_name AS checked_by_name
       FROM users u JOIN profiles p ON p.user_id = u.id LEFT JOIN clinicians c ON c.user_id = u.id
         LEFT JOIN profiles k ON k.user_id = c.checked_by
       WHERE u.role = 'admin' ORDER BY u.suspended, p.full_name`),
  }));
  route('POST', '/admin/team', 'admin', ({ body, me }) => {
    const email = text(body, 'email', 'Email', { min: 3, max: 254 }).toLowerCase();
    const user = db.get('SELECT * FROM users WHERE email = ? AND suspended = 0', email) ?? no(404, 'No account uses this email. Ask them to sign up first.');
    if (user.role === 'admin') no(409, 'This person is already on the team.');
    if (!user.email_verified) no(409, 'They have not confirmed their email address yet.');
    if (db.get(
      `SELECT 1 AS x WHERE EXISTS (SELECT 1 FROM equipment WHERE donor_id = ?1) OR EXISTS (SELECT 1 FROM requests WHERE requester_id = ?1)
         OR EXISTS (SELECT 1 FROM caregiver_links WHERE patient_id = ?1 OR caregiver_id = ?1)`, user.id)) {
      no(409, 'This account has already given or asked for equipment. Team members need a separate account.');
    }
    db.tx(() => {
      db.run("UPDATE users SET role = 'admin', account_type = 'admin', verification = 'verified', facility_id = NULL WHERE id = ?", user.id);
      record(me, 'team', user.id, 'added');
    });
    notify(user.id, 'account', 'You are now part of the NeuroBridge team.', '/');
    return { ok: true };
  });

  const teammate = (id, me) => {
    if (id === me.id) no(400, 'Another administrator must check your registration.');
    return db.get("SELECT id FROM users WHERE id = ? AND role = 'admin'", id) ?? no(404, 'This person is not on the team.');
  };
  route('POST', '/admin/team/:id/clinician', 'admin', ({ params, body, me }) => {
    const { id } = teammate(params.id, me);
    const expires_date = text(body, 'expires_date', 'Expiry date', { min: 1 });
    if (!isoDate(expires_date) || expires_date < today()) no(400, 'This registration has expired. Enter a current one.');
    const row = {
      user_id: id, profession: choice(body, 'profession', 'a profession', PROFESSIONS),
      council: text(body, 'council', 'Professional council', { min: 3, max: 120 }),
      reg_number: text(body, 'reg_number', 'Registration number', { min: 2, max: 60 }), expires_date,
      check_note: text(body, 'check_note', 'How you checked it', { min: 10, max: 500 }), checked_by: me.id, checked_date: now(),
    };
    db.tx(() => {
      db.run('DELETE FROM clinicians WHERE user_id = ?', id);
      db.insert('clinicians', row);
      record(me, 'registration', id, 'checked', `${row.council} ${row.reg_number}, valid to ${expires_date}. ${row.check_note}`);
    });
    notify(id, 'approval', 'Your professional registration was checked. You can now confirm suitability.', '/admin/matches');
    return { ok: true };
  });
  route('DELETE', '/admin/team/:id/clinician', 'admin', ({ params, me }) => {
    db.run('DELETE FROM clinicians WHERE user_id = ?', params.id);
    record(me, 'registration', params.id, 'removed');
    return { ok: true };
  });

  // ----- hospital agreements -----

  const partner = (id) =>
    db.get(`SELECT f.*, COALESCE(p.stage, 'none') AS stage, COALESCE(p.contact_name, '') AS contact_name, COALESCE(p.contact_detail, '') AS contact_detail,
        COALESCE(p.note, '') AS note, p.updated_date FROM facilities f LEFT JOIN partnerships p ON p.facility_id = f.id WHERE f.id = ?`, id)
      ?? no(404, 'This facility no longer exists.');
  route('GET', '/admin/partners', 'admin', () =>
    db.all('SELECT id FROM facilities ORDER BY sample, name').map(({ id }) => {
      const f = partner(id);
      return {
        ...f, facts: JSON.parse(f.facts),
        people: db.all(`SELECT u.id, u.verification, p.full_name, p.position FROM users u JOIN profiles p ON p.user_id = u.id
          WHERE u.facility_id = ? AND u.suspended = 0`, id),
      };
    }));
  route('POST', '/admin/partners/:id', 'admin', ({ params, body, me }) => {
    const f = partner(params.id);
    const stage = choice(body, 'stage', 'where things stand', PARTNER_STAGES);
    const agreed = stage === 'agreed';
    const row = {
      facility_id: f.id, stage,
      contact_name: text(body, 'contact_name', 'Who you spoke to', { min: agreed ? 2 : 0, max: 120 }),
      contact_detail: text(body, 'contact_detail', 'Their phone or email', { max: 200 }),
      note: text(body, 'note', 'Notes', { min: agreed ? 10 : 0, max: 1000 }), updated_date: now(),
    };
    db.tx(() => {
      db.run('DELETE FROM partnerships WHERE facility_id = ?', f.id);
      db.insert('partnerships', row);
      if (f.stage === 'agreed' && !agreed) { // without an agreement nobody may act for the hospital
        db.run("UPDATE users SET verification = 'pending' WHERE facility_id = ? AND verification = 'verified'", f.id);
        db.run('UPDATE facilities SET participating = 0 WHERE id = ?', f.id);
      }
      record(me, 'partnership', f.id, stage, `${f.name}. ${row.note}`);
    });
    return { ok: true };
  });
  /** Corrects what we say about a hospital, after speaking to it. */
  route('POST', '/admin/partners/:id/facts', 'admin', ({ params, body, me }) => {
    const f = partner(params.id);
    const spoke = text(body, 'spoke_to', 'Who confirmed this', { min: 3, max: 200 });
    const website = text(body, 'website', 'Website', { max: 200 });
    if (website && !/^https?:\/\//.test(website)) no(400, 'The website should start with https://');
    const old = JSON.parse(f.facts);
    if (!Array.isArray(body.facts) || body.facts.length !== old.length) no(409, 'These details changed since you opened them. Please refresh.');
    const facts = old.map(([label, value, source, ok, on], i) => {
      const next = text(body.facts[i], 'value', label, { min: 2, max: 400 });
      if (body.facts[i].confirmed) return [label, next, next === value ? source : null, 1, today()];
      if (next !== value) no(400, `Tick "confirmed" for ${label.toLowerCase()}, or leave it as it was.`);
      return [label, value, source, ok, ...(on ? [on] : [])];
    });
    db.tx(() => {
      db.run('UPDATE facilities SET facts = ?, phone = ?, email = ?, website = ? WHERE id = ?', JSON.stringify(facts),
        text(body, 'phone', 'Phone', { max: 60 }), text(body, 'email', 'Email', { max: 200 }), website, f.id);
      record(me, 'facility', f.id, 'details confirmed', `${f.name}, with ${spoke}`);
    });
    return { ok: true };
  });

  route('POST', '/admin/partners/:id/photo', 'admin', ({ params, body, me }) => {
    const f = partner(params.id);
    setFacilityPhoto(f.id, body?.photo);
    record(me, 'facility', f.id, body.photo ? 'photo added' : 'photo removed', f.name);
    return { ok: true };
  });

  // ----- transport -----

  const transporterRow = (body) => {
    const regions = body?.regions;
    if (!Array.isArray(regions) || !regions.length || regions.some((r) => !REGIONS.includes(r))) no(400, 'Choose at least one region.');
    return {
      name: text(body, 'name', 'Name', { min: 2, max: 120 }), phone: text(body, 'phone', 'Phone', { min: 7, max: 30 }),
      vehicle: text(body, 'vehicle', 'Vehicle', { min: 2, max: 120 }), regions: JSON.stringify([...new Set(regions)]),
      check_note: text(body, 'check_note', 'How you checked them', { min: 10, max: 500 }),
    };
  };
  route('GET', '/admin/transporters', 'admin', () =>
    db.all('SELECT * FROM transporters ORDER BY active DESC, name').map((t) => ({ ...t, regions: JSON.parse(t.regions) })));
  route('POST', '/admin/transporters', 'admin', ({ body, me }) => {
    const t = db.insert('transporters', { id: uuid(), ...transporterRow(body), created_date: now() });
    record(me, 'transport', t.id, 'added', t.name);
    return { id: t.id };
  });
  route('POST', '/admin/transporters/:id', 'admin', ({ params, body, me }) => {
    if (!db.run('UPDATE transporters SET active = ? WHERE id = ?', body?.active ? 1 : 0, params.id).changes) no(404, 'Not found.');
    record(me, 'transport', params.id, body?.active ? 'resumed' : 'paused');
    return { ok: true };
  });

  // ----- opening the service -----

  const checklist = () => {
    const s = system();
    const n = (sql, ...p) => db.get(sql, ...p).n;
    const agreed = n("SELECT COUNT(*) AS n FROM partnerships p JOIN facilities f ON f.id = p.facility_id WHERE stage = 'agreed' AND f.sample = 0");
    const loose = db.all('SELECT facts FROM facilities WHERE listed = 1 AND sample = 0').flatMap((f) => JSON.parse(f.facts)).filter((x) => !x[4]).length;
    const mailed = getSetting(db, 'mail_ok');
    const backup = getSetting(db, 'backup_ok');
    const samples = n('SELECT COUNT(*) AS n FROM facilities WHERE sample = 1');
    const doctors = clinicians().length;
    const soon = clinicians().filter((c) => Date.parse(c.expires_date) < Date.now() + 30 * DAY);
    const dpc = getSetting(db, 'dpc_number');
    const expires = getSetting(db, 'dpc_expires');
    return [
      { id: 'hosting', must: true, done: Boolean(s.live), title: 'Hosting', detail: s.live ? `Online at ${s.appUrl}.` : 'This copy runs on a private computer.' },
      { id: 'email', must: true, done: Boolean(s.email && mailed), title: 'Email', detail: !s.email ? 'No email service is connected.' : mailed ? `Last email accepted on ${mailed.slice(0, 10)}.` : 'Connected. Send a test to be sure.' },
      { id: 'dpc', must: true, done: Boolean(dpc && expires >= today()), title: 'Data Protection Commission', detail: !dpc ? 'No registration number yet.' : expires < today() ? 'The registration has expired.' : `Registration ${dpc}, valid to ${expires}.` },
      { id: 'reviewers', must: true, done: doctors > 0, title: 'Qualified reviewers', link: '/admin/team', detail: !doctors ? 'Nobody can confirm suitability yet.' : `${doctors} registered ${doctors === 1 ? 'professional' : 'professionals'}.${soon.length ? ` Renew soon: ${soon.map((c) => c.full_name).join(', ')}.` : ''}` },
      { id: 'samples', must: true, done: samples === 0, title: 'No sample data', detail: samples ? `${samples} fictional facilities are in this database. Start the live site with an empty one.` : 'Only real records.' },
      { id: 'backups', must: true, done: Boolean(backup && Date.now() - Date.parse(backup) < 1.5 * DAY), title: 'Daily backups', detail: backup ? `Last backup on ${backup.slice(0, 10)}.` : 'No daily backup has run yet.' },
      { id: 'hospitals', done: agreed > 0, title: 'Hospital agreements', link: '/admin/partners', detail: `${agreed} agreed. ${loose} listed ${loose === 1 ? 'fact is' : 'facts are'} not yet confirmed by the hospital.` },
      { id: 'transport', done: n('SELECT COUNT(*) AS n FROM transporters WHERE active = 1') > 0, title: 'Transport partners', link: '/admin/transport', detail: `${n('SELECT COUNT(*) AS n FROM transporters WHERE active = 1')} active.` },
      { id: 'team', done: n("SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND suspended = 0") > 1, title: 'A second administrator', link: '/admin/team', detail: 'So that one lost password does not stop the service.' },
    ];
  };
  route('GET', '/admin/launch', 'admin', () => ({
    items: checklist(), live: Boolean(system().live), open: mayRegister(db, system().live),
    settings: Object.fromEntries(['dpc_number', 'dpc_expires', 'privacy_contact'].map((k) => [k, getSetting(db, k)])),
  }));
  route('POST', '/admin/settings', 'admin', ({ body, me }) => {
    const dpc_expires = text(body, 'dpc_expires', 'Expiry date', { max: 10 });
    if (dpc_expires && !isoDate(dpc_expires)) no(400, 'Enter a valid expiry date.');
    const next = {
      dpc_number: text(body, 'dpc_number', 'Registration number', { max: 60 }), dpc_expires,
      privacy_contact: text(body, 'privacy_contact', 'Privacy contact', { min: 5, max: 200 }),
    };
    if (next.dpc_number && !dpc_expires) no(400, 'Enter the date the registration expires.');
    Object.entries(next).forEach(([k, v]) => setSetting(db, k, v));
    record(me, 'settings', 'privacy', 'updated', next.dpc_number);
    return { ok: true };
  });
  route('POST', '/admin/signups', 'admin', ({ body, me }) => {
    if (body?.open) {
      const missing = checklist().filter((i) => i.must && !i.done).map((i) => i.title);
      if (missing.length) no(409, `Finish these first: ${missing.join(', ')}.`);
    }
    setSetting(db, 'signups', body?.open ? 'open' : 'closed');
    record(me, 'signups', 'all', body?.open ? 'opened' : 'closed');
    return { ok: true };
  });
  if (!getSetting(db, 'invite')) setSetting(db, 'invite', code(12));

  return { isClinician: (id) => clinicians().some((c) => c.user_id === id) };
}

/** Deletes private health information once it is no longer needed. Returns the files to remove. */
export function retain(db) {
  const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
  return db.tx(() => {
    db.run(`UPDATE requests SET closed_date = ? WHERE closed_date = '' AND status IN ${CLOSED}`, new Date().toISOString());
    const old = db.all(
      `SELECT d.id, d.file FROM documents d WHERE d.purpose = 'request' AND d.created_date < ?
         AND NOT EXISTS (SELECT 1 FROM requests r WHERE r.document_id = d.id AND (r.closed_date = '' OR r.closed_date >= ?))`, ago(7), ago(90));
    for (const d of old) {
      db.run('UPDATE requests SET document_id = NULL WHERE document_id = ?', d.id);
      db.run('DELETE FROM documents WHERE id = ?', d.id);
    }
    db.run("UPDATE requests SET reason = '', patient_name = '' WHERE closed_date <> '' AND closed_date < ? AND facility_id IS NULL", ago(365));
    db.run('DELETE FROM notifications WHERE created_date < ?', ago(365));
    db.run('DELETE FROM password_resets WHERE expires_at < ?', Date.now());
    db.run('DELETE FROM email_tokens WHERE expires_at < ?', Date.now());
    return old.map((d) => d.file);
  });
}
