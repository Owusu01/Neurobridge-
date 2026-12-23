import { CATEGORIES, FACILITIES, TYPES } from './reference.js';

const NOW = 'TEXT NOT NULL';
export const SCHEMA = `
CREATE TABLE IF NOT EXISTS facilities (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, region TEXT NOT NULL, town TEXT NOT NULL,
  website TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  photo TEXT NOT NULL DEFAULT '',                  -- uploaded by the hospital or the team
  facts TEXT NOT NULL DEFAULT '[]',                -- [[label, value, source, confirmed]]
  listed INTEGER NOT NULL DEFAULT 0,               -- shown in the public directory
  participating INTEGER NOT NULL DEFAULT 0,        -- has a verified representative
  sample INTEGER NOT NULL DEFAULT 0,               -- fictional, for demonstrations only
  created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('donor','recipient','admin')),
  account_type TEXT NOT NULL,
  email_verified INTEGER NOT NULL DEFAULT 0,
  verification TEXT NOT NULL DEFAULT 'pending' CHECK (verification IN ('pending','verified','rejected')),
  suspended INTEGER NOT NULL DEFAULT 0,
  facility_id TEXT REFERENCES facilities(id),
  created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  full_name TEXT NOT NULL, birth_date TEXT NOT NULL DEFAULT '', country TEXT NOT NULL DEFAULT 'Ghana',
  region TEXT NOT NULL DEFAULT '', town TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '',
  org_name TEXT NOT NULL DEFAULT '', department TEXT NOT NULL DEFAULT '', position TEXT NOT NULL DEFAULT '',
  official_contact TEXT NOT NULL DEFAULT '',
  email_updates INTEGER NOT NULL DEFAULT 1, consent_date ${NOW}
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS email_tokens (
  token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), email TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Team members whose professional registration another administrator has checked.
CREATE TABLE IF NOT EXISTS clinicians (
  user_id TEXT PRIMARY KEY REFERENCES users(id), profession TEXT NOT NULL, council TEXT NOT NULL, reg_number TEXT NOT NULL,
  expires_date TEXT NOT NULL, check_note TEXT NOT NULL, checked_by TEXT NOT NULL REFERENCES users(id), checked_date ${NOW}
);
-- Private notes on each hospital's agreement to take part.
CREATE TABLE IF NOT EXISTS partnerships (
  facility_id TEXT PRIMARY KEY REFERENCES facilities(id), stage TEXT NOT NULL, contact_name TEXT NOT NULL DEFAULT '',
  contact_detail TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', updated_date ${NOW}
);
CREATE TABLE IF NOT EXISTS transporters (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, vehicle TEXT NOT NULL, regions TEXT NOT NULL,
  check_note TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, position INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS equipment_types (
  id TEXT PRIMARY KEY, category_id TEXT NOT NULL REFERENCES categories(id), name TEXT NOT NULL,
  description TEXT NOT NULL, needs_fitting INTEGER NOT NULL DEFAULT 1, active INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL
);
-- One donation: an item (or several of the same item) that a donor offers.
CREATE TABLE IF NOT EXISTS equipment (
  id TEXT PRIMARY KEY, donor_id TEXT NOT NULL REFERENCES users(id),
  type_id TEXT NOT NULL REFERENCES equipment_types(id),
  title TEXT NOT NULL, quantity INTEGER NOT NULL CHECK (quantity > 0), condition TEXT NOT NULL,
  description TEXT NOT NULL, photos TEXT NOT NULL DEFAULT '[]', region TEXT NOT NULL, town TEXT NOT NULL,
  handover TEXT NOT NULL, share_name INTEGER NOT NULL DEFAULT 0,
  for_request_id TEXT, for_facility_id TEXT REFERENCES facilities(id),
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','under_review','approved','rejected','withdrawn')),
  review_note TEXT NOT NULL DEFAULT '', created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE,
  requester_id TEXT NOT NULL REFERENCES users(id),
  facility_id TEXT REFERENCES facilities(id),
  type_id TEXT NOT NULL REFERENCES equipment_types(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0), region TEXT NOT NULL, town TEXT NOT NULL,
  patient_name TEXT NOT NULL DEFAULT '',           -- private
  reason TEXT NOT NULL DEFAULT '',                 -- private: reviewers only
  at_home INTEGER NOT NULL DEFAULT 0, recommended TEXT NOT NULL DEFAULT 'no',
  document_id TEXT,                                -- private
  urgency TEXT NOT NULL, public_summary TEXT NOT NULL DEFAULT '', -- written by a reviewer for donors
  status TEXT NOT NULL DEFAULT 'submitted'
    CHECK (status IN ('submitted','verified','rejected','cancelled','fulfilled')),
  closed_date TEXT NOT NULL DEFAULT '',            -- set by retain()
  review_note TEXT NOT NULL DEFAULT '', created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, equipment_id TEXT NOT NULL REFERENCES equipment(id),
  request_id TEXT NOT NULL REFERENCES requests(id), quantity INTEGER NOT NULL CHECK (quantity > 0),
  status TEXT NOT NULL CHECK (status IN
    ('asked','offered','approved','prepared','arranged','delivered','completed','cancelled')),
  suitability_note TEXT NOT NULL DEFAULT '', safety_note TEXT NOT NULL DEFAULT '',
  transport_help INTEGER NOT NULL DEFAULT 0,
  cancel_reason TEXT NOT NULL DEFAULT '', created_date ${NOW}, updated_date ${NOW}
);
CREATE TABLE IF NOT EXISTS deliveries (
  match_id TEXT PRIMARY KEY REFERENCES matches(id), method TEXT NOT NULL, date TEXT NOT NULL,
  place TEXT NOT NULL, cost_ghs REAL NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '',
  transporter_id TEXT REFERENCES transporters(id)
);
CREATE TABLE IF NOT EXISTS disputes (
  id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(id), raised_by TEXT NOT NULL REFERENCES users(id),
  text TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution TEXT NOT NULL DEFAULT '', created_date ${NOW}
);
-- thread is 'match:<id>' or 'support:<user id>'
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, thread TEXT NOT NULL, sender_id TEXT NOT NULL REFERENCES users(id),
  body TEXT NOT NULL, created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS thread_reads (
  thread TEXT NOT NULL, user_id TEXT NOT NULL REFERENCES users(id), read_date ${NOW}, PRIMARY KEY (thread, user_id)
);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), kind TEXT NOT NULL,
  text TEXT NOT NULL, link TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, created_date ${NOW}
);
-- Private files. Served only to their owner and administrators.
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id), purpose TEXT NOT NULL,
  name TEXT NOT NULL, file TEXT NOT NULL, created_date ${NOW}
);
CREATE TABLE IF NOT EXISTS inventory (
  facility_id TEXT NOT NULL REFERENCES facilities(id), type_id TEXT NOT NULL REFERENCES equipment_types(id),
  quantity INTEGER NOT NULL CHECK (quantity >= 0), updated_date ${NOW}, PRIMARY KEY (facility_id, type_id)
);
CREATE TABLE IF NOT EXISTS caregiver_links (
  id TEXT PRIMARY KEY, patient_id TEXT NOT NULL REFERENCES users(id), caregiver_id TEXT REFERENCES users(id),
  code TEXT UNIQUE, expires_date TEXT, created_date ${NOW}
);
-- Every decision an administrator makes, and every private document they open.
CREATE TABLE IF NOT EXISTS verification_records (
  id TEXT PRIMARY KEY, admin_id TEXT NOT NULL REFERENCES users(id), subject TEXT NOT NULL,
  subject_id TEXT NOT NULL, decision TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_date ${NOW}
);
CREATE INDEX IF NOT EXISTS equipment_by_donor ON equipment(donor_id);
CREATE INDEX IF NOT EXISTS equipment_by_type ON equipment(type_id, status);
CREATE INDEX IF NOT EXISTS requests_by_type ON requests(type_id, status);
CREATE INDEX IF NOT EXISTS requests_by_requester ON requests(requester_id);
CREATE INDEX IF NOT EXISTS requests_by_facility ON requests(facility_id);
CREATE INDEX IF NOT EXISTS matches_by_equipment ON matches(equipment_id);
CREATE INDEX IF NOT EXISTS matches_by_request ON matches(request_id);
CREATE INDEX IF NOT EXISTS messages_by_thread ON messages(thread, created_date);
CREATE INDEX IF NOT EXISTS notifications_by_user ON notifications(user_id, created_date);
`;

// Columns added after the first version, for databases that already exist.
const ADDED = [
  ['facilities', 'photo', "TEXT NOT NULL DEFAULT ''"],
  ['users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0'], ['requests', 'closed_date', "TEXT NOT NULL DEFAULT ''"],
  ['matches', 'transport_help', 'INTEGER NOT NULL DEFAULT 0'], ['deliveries', 'transporter_id', 'TEXT REFERENCES transporters(id)'],
];

/** Wraps a raw { exec, get, all, run } driver, and creates the tables and reference data if missing. */
export function setUp(driver) {
  driver.exec(SCHEMA);
  for (const [table, column, type] of ADDED) {
    if (!driver.all(`PRAGMA table_info(${table})`).some((c) => c.name === column)) driver.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
  const db = {
    ...driver,
    /** The callback must be synchronous. */
    tx(fn) {
      driver.exec('BEGIN IMMEDIATE');
      try {
        const result = fn();
        driver.exec('COMMIT');
        return result;
      } catch (e) {
        driver.exec('ROLLBACK');
        throw e;
      }
    },
    insert(table, row) {
      const keys = Object.keys(row);
      driver.run(
        `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
        ...Object.values(row)
      );
      return row;
    },
  };
  if (!db.get('SELECT 1 AS x FROM categories')) {
    const created_date = new Date().toISOString();
    db.tx(() => {
      CATEGORIES.forEach(([id, name], position) => db.insert('categories', { id, name, position }));
      TYPES.forEach(([id, category_id, name, description, needs_fitting], position) =>
        db.insert('equipment_types', { id, category_id, name, description, needs_fitting, position }));
      FACILITIES.forEach(({ facts, ...f }) =>
        db.insert('facilities', { ...f, facts: JSON.stringify(facts), listed: 1, created_date }));
    });
  }
  return db;
}
