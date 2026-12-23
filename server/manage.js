// npm run user -- create-admin someone@example.com "Full Name"
// npm run user -- make-admin someone@example.com
// npm run user -- reset-password someone@example.com
import { randomBytes } from 'node:crypto';
import { createUser, hashPassword } from './auth.js';
import { DB_FILE, openDb } from './db.js';

const [command, rawEmail, name] = process.argv.slice(2);
const email = rawEmail?.trim().toLowerCase();
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
if (!['create-admin', 'make-admin', 'reset-password'].includes(command) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '') || (command === 'create-admin' && !name?.trim())) {
  fail('Usage: npm run user -- create-admin <email> "<full name>"\n       npm run user -- <make-admin|reset-password> <email>');
}
const db = openDb(DB_FILE);
const temporary = randomBytes(9).toString('base64url');
if (command === 'create-admin') {
  if (db.get('SELECT 1 AS x FROM users WHERE email = ?', email)) fail('That email already has an account. Use make-admin.');
  await createUser(db, {
    user: { email, email_verified: 1, role: 'admin', account_type: 'admin', facility_id: null },
    profile: { full_name: name.trim(), consent_date: new Date().toISOString() },
  }, temporary, 'verified');
  console.log(`Administrator ${email} created. Temporary password: ${temporary}\nLog in and change it under Settings.`);
  process.exit(0);
}
const user = db.get('SELECT id FROM users WHERE email = ?', email);
if (!user) fail(`No account for ${email}.`);
if (command === 'make-admin') {
  db.run("UPDATE users SET role = 'admin', account_type = 'admin', verification = 'verified', email_verified = 1, facility_id = NULL WHERE id = ?", user.id);
  console.log(`${email} is now an administrator.`);
} else {
  db.run('UPDATE users SET password_hash = ? WHERE id = ?', await hashPassword(temporary), user.id);
  db.run('DELETE FROM sessions WHERE user_id = ?', user.id);
  console.log(`Temporary password for ${email}: ${temporary}`);
}
