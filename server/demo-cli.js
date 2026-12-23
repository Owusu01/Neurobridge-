// npm run seed: fills an EMPTY database with fictional people and activity.
import { DEMO_PASSWORD, loadDemo } from '../shared/demo.js';
import { hashPassword } from './auth.js';
import { DB_FILE, openDb } from './db.js';

const stop = (message) => { console.error(message); process.exit(1); };
if (process.env.NODE_ENV === 'production') stop('Refusing to add demo accounts in production.');
const db = openDb(DB_FILE);
if (db.get('SELECT 1 AS x FROM users')) stop('The database already has users, so nothing was added. Delete the data folder to start over.');
loadDemo(db, await hashPassword(DEMO_PASSWORD));
console.log(`Demo accounts (password: ${DEMO_PASSWORD}):
  donor@example.com, patient@example.com, caregiver@example.com, hospital@example.com, admin@example.com`);
