// Housekeeping that runs by itself: a daily database backup, and deleting private information past its keep-by date.
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { retain, setSetting } from '../shared/operations.js';

const KEEP = 7;
export function dailyBackup(db, dataDir) {
  const folder = path.join(dataDir, 'backups', 'daily');
  mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${new Date().toISOString().slice(0, 10)}.db`);
  if (existsSync(file)) return;
  db.run('VACUUM INTO ?', file);
  readdirSync(folder).sort().slice(0, -KEEP).forEach((old) => rmSync(path.join(folder, old)));
  setSetting(db, 'backup_ok', new Date().toISOString());
}
export function startJobs({ db, dataDir, documentDir, backups }) {
  const run = () => {
    try {
      retain(db).forEach((file) => rmSync(path.join(documentDir, path.basename(file)), { force: true }));
      if (backups) dailyBackup(db, dataDir);
    } catch (e) {
      console.error('Housekeeping failed:', e);
    }
  };
  run();
  const timer = setInterval(run, 3600e3);
  timer.unref();
  return () => clearInterval(timer);
}
