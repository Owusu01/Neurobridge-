// Safe while the app is running: copies the database, photos and private documents into DATA_DIR/backups/<time>.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { DATA_DIR, DB_FILE, openDb } from './db.js';

const target = path.join(DATA_DIR, 'backups', new Date().toISOString().replace(/[:.]/g, '-'));
mkdirSync(target, { recursive: true });
const db = openDb(DB_FILE);
db.run('VACUUM INTO ?', path.join(target, 'neurobridge.db'));
db.close();
for (const folder of ['uploads', 'documents']) {
  const from = path.join(DATA_DIR, folder);
  if (existsSync(from)) cpSync(from, path.join(target, folder), { recursive: true });
}
console.log(`Backed up to ${target}`);
