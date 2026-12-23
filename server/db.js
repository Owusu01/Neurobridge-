import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { setUp } from '../shared/schema.js';

export function openDb(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  return setUp({
    exec: (sql) => db.exec(sql),
    get: (sql, ...params) => db.prepare(sql).get(...params),
    all: (sql, ...params) => db.prepare(sql).all(...params),
    run: (sql, ...params) => db.prepare(sql).run(...params),
    close: () => db.close(),
  });
}

export const DATA_DIR = path.resolve(process.env.DATA_DIR || 'data');
export const DB_FILE = path.join(DATA_DIR, 'neurobridge.db');
