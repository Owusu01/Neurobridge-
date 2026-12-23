import path from 'node:path';
import { setSetting } from '../shared/operations.js';
import { createApp } from './app.js';
import { createMailer } from './mail.js';
import { DATA_DIR, DB_FILE, openDb } from './db.js';
import { startJobs } from './jobs.js';

const port = Number(process.env.PORT) || 3001;
const live = process.env.NODE_ENV === 'production';
// RENDER_EXTERNAL_URL is set by Render, and is right until you add your own web address.
const appUrl = (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || '').replace(/\/$/, '') || undefined;
if (live && !/^https:\/\//.test(appUrl ?? '')) {
  console.error('Set APP_URL to the public https:// address. Links in emails and safe sign-in depend on it.');
  process.exit(1);
}
const db = openDb(DB_FILE);
const documentDir = path.join(DATA_DIR, 'documents');
const server = createApp({
  db, live, appUrl, documentDir,
  sendMail: createMailer({ onSent: () => setSetting(db, 'mail_ok', new Date().toISOString()) }),
  uploadDir: path.join(DATA_DIR, 'uploads'),
  distDir: path.resolve('dist'),
}).listen(port, () => console.log(`NeuroBridge server on ${live ? appUrl : `http://localhost:${port}`}`));
const stopJobs = startJobs({ db, dataDir: DATA_DIR, documentDir, backups: live });

// Lets requests in progress finish when the host restarts the app.
process.on('SIGTERM', () => {
  stopJobs();
  server.close(() => {
    db.close();
    process.exit(0);
  });
  server.closeIdleConnections();
  setTimeout(() => process.exit(0), 8000).unref();
});
