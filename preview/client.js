// The preview runs the server's own rules (shared/api.js) on an in-memory database in the browser. Nothing is sent anywhere.
import initSqlJs from 'sql.js/dist/sql-asm.js';
import { createApi, findUser, registration } from '@shared/api.js';
import { loadDemo } from '@shared/demo.js';
import { setUp } from '@shared/schema.js';

const SQL = await initSqlJs();
const raw = new SQL.Database();
raw.exec('PRAGMA foreign_keys = ON');
function all(sql, ...params) {
  const statement = raw.prepare(sql);
  const rows = [];
  statement.bind(params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? Number(p) : p)));
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
}
const db = setUp({
  exec: (sql) => raw.exec(sql),
  get: (sql, ...params) => all(sql, ...params)[0],
  all,
  run: (sql, ...params) => { all(sql, ...params); return { changes: raw.getRowsModified() }; },
});
loadDemo(db, 'none');
const rules = createApi({ db });

let me = null;
export const signInAs = (id) => { me = id; };
const files = new Map();
const urlOf = async (file) => URL.createObjectURL(file);

async function send(method, path, body) {
  await new Promise((r) => setTimeout(r, 60));
  const url = new URL(path, 'http://preview');
  const user = me && findUser(db, me);
  switch (`${method} ${url.pathname}`) {
    case 'GET /auth/me': return user;
    case 'POST /auth/logout': me = null; return { ok: true };
    case 'POST /auth/check-email': return { taken: Boolean(db.get('SELECT 1 AS x FROM users WHERE email = ?', body.email.trim().toLowerCase())) };
    case 'POST /auth/register': {
      const { user: account, profile, facility } = registration(db, body);
      me = crypto.randomUUID();
      if (facility) db.insert('facilities', facility);
      db.insert('users', { id: me, password_hash: 'none', email_verified: 1, verification: 'pending', created_date: new Date().toISOString(), ...account });
      db.insert('profiles', { user_id: me, ...profile });
      return findUser(db, me);
    }
    default:
      return structuredClone(rules.handle({ method, path: url.pathname, query: Object.fromEntries(url.searchParams), body: body && JSON.parse(JSON.stringify(body)), me: user })) ?? null;
  }
}
export const api = {
  get: (path) => send('GET', path),
  post: (path, body = {}) => send('POST', path, body),
  patch: (path, body) => send('PATCH', path, body),
  delete: (path, body) => send('DELETE', path, body),
};
export const documentUrl = (id) => files.get(id) ?? '#';
export const uploadPhoto = urlOf;
export async function uploadDocument(file, purpose) {
  const id = crypto.randomUUID();
  files.set(id, await urlOf(file));
  db.insert('documents', { id, owner_id: me, purpose, name: file.name, file: id, created_date: new Date().toISOString() });
  return { id, name: file.name, purpose };
}
