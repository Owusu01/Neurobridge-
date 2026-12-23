import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';
import { loadDemo } from '../shared/demo.js';
import { SAFETY_CHECKS } from '../shared/options.js';
import { getSetting, retain, setSetting } from '../shared/operations.js';
import { createMailer } from '../server/mail.js';

let server, base, db, dir;
const mail = [];
const p = {};
class Client {
  async call(method, url, body, type = 'application/json') {
    const res = await fetch(base + url, {
      method, headers: { ...(body && { 'Content-Type': type }), ...(this.cookie && { Cookie: this.cookie }) },
      body: body && (type === 'application/json' ? JSON.stringify(body) : body),
    });
    const set = res.headers.get('set-cookie');
    if (set) this.cookie = set.split(';')[0];
    const textBody = await res.text();
    let json = null;
    try { json = JSON.parse(textBody); } catch { /* a file */ }
    return { status: res.status, body: json, text: textBody };
  }
  async ok(...args) {
    const r = await this.call(...args);
    assert.ok(r.status < 300, `${args[0]} ${args[1]} gave ${r.status}: ${r.text}`);
    return r.body;
  }
  async fails(status, ...args) {
    const r = await this.call(...args);
    assert.equal(r.status, status, `${args[0]} ${args[1]}: ${r.text}`);
    return r.body;
  }
}
const base1 = {
  full_name: 'Test Person', birth_date: '1980-01-01', country: 'Ghana', region: 'Ashanti', town: 'Kumasi',
  phone: '0200000000', password: 'password123', consent: true,
};
const confirmLink = (to) => mail.filter((m) => m.to === to && m.subject.startsWith('Confirm')).at(-1).text.match(/confirm#([\w-]+)/)[1];
const register = async (name, extra, confirm = true) => {
  const c = (p[name] = new Client());
  c.me = await c.ok('POST', '/auth/register', { ...base1, email: `${name}@x.test`, full_name: `${name} Person`, ...extra });
  if (confirm) await c.ok('POST', '/auth/confirm', { token: confirmLink(`${name}@x.test`) });
  return c;
};
const item = { type_id: 'wheelchair', title: 'Wheelchair', quantity: 1, condition: 'good', description: 'A sturdy folding chair', region: 'Ashanti', town: 'Kumasi', handover: 'either' };
const need = { type_id: 'wheelchair', quantity: 1, region: 'Ashanti', town: 'Kumasi', urgency: 'soon', at_home: true, recommended: 'yes', reason: 'SECRET-REASON', patient_name: 'SECRET-NAME' };
const give = async (extra = {}, approve = true) => {
  const e = await p.donor.ok('POST', '/donations', { ...item, ...extra });
  if (approve) await p.admin.ok('POST', `/admin/equipment/${e.id}`, { decision: 'approved' });
  return p.donor.ok('GET', `/donations/${e.id}`);
};
const ask = async (extra = {}, who = p.patient) => {
  const [r] = await who.ok('POST', '/requests', { ...need, ...extra });
  await p.admin.ok('POST', `/admin/requests/${r.id}`, { decision: 'verified', public_summary: 'A wheelchair is needed in Kumasi.' });
  return r;
};
const checks = Object.values(SAFETY_CHECKS).flat();
const agree = (id, stage = 'agreed') => p.admin.ok('POST', `/admin/partners/${id}`, { stage, contact_name: 'Dr Test', note: 'Signed on paper, copy filed.' });
const move = (who, m, step, body) => who.ok('POST', `/matches/${m.id}/${step}`, body);
const credential = { profession: 'physiotherapist', council: 'Test council', reg_number: 'T-1', expires_date: '2090-01-01', check_note: 'Seen the certificate and called.' };
const tomorrow = new Date(Date.now() + 86400e3).toISOString().slice(0, 10);
const plan = { method: 'delivery', date: tomorrow, place: 'Kumasi', cost_ghs: 50 };

before(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'nb-'));
  db = openDb(':memory:');
  server = createApp({
    db, uploadDir: path.join(dir, 'u'), documentDir: path.join(dir, 'd'), authLimit: 1e4, writeLimit: 1e5,
    appUrl: 'https://app.test', sendMail: (m) => mail.push(m),
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://localhost:${server.address().port}/api`;
  p.guest = new Client();
  await register('admin', { role: 'donor', account_type: 'individual' });
  db.run("UPDATE users SET role = 'admin', verification = 'verified' WHERE id = ?", p.admin.me.id);
  await register('boss', { role: 'donor', account_type: 'individual' });
  await p.admin.ok('POST', '/admin/team', { email: 'boss@x.test' });
  await p.boss.ok('POST', `/admin/team/${p.admin.me.id}/clinician`, credential);
  await register('donor', { role: 'donor', account_type: 'individual' });
  await register('donor2', { role: 'donor', account_type: 'charity', org_name: 'Test Charity' });
  await register('patient', { role: 'recipient', account_type: 'survivor' });
  await register('carer', { role: 'recipient', account_type: 'caregiver' });
  for (const n of ['donor', 'donor2']) await p.admin.ok('POST', `/admin/users/${p[n].me.id}`, { decision: 'verified' });
});
after(() => { server.close(); db.close(); rmSync(dir, { recursive: true }); });

test('registration checks each step and never grants admin', async () => {
  const c = new Client();
  const good = { ...base1, email: 'reg@x.test', role: 'donor', account_type: 'individual' };
  for (const bad of [{ consent: false }, { role: 'admin' }, { account_type: 'hospital' }, { birth_date: '2020-01-01' }, { birth_date: 'x' }, { email: 'no' }, { password: 'short' }, { phone: '' }]) {
    await c.fails(400, 'POST', '/auth/register', { ...good, ...bad });
  }
  await c.fails(409, 'POST', '/auth/register', { ...good, email: 'donor@x.test' });
  await c.fails(400, 'POST', '/auth/register', { ...good, role: 'recipient', account_type: 'hospital', facility_id: 'nope' });
});

test('each role is kept out of the others', async () => {
  for (const [method, url] of [['GET', '/admin/overview'], ['GET', '/admin/users'], ['GET', '/admin/requests'], ['POST', '/admin/notify'], ['GET', '/admin/activity']]) {
    await p.guest.fails(401, method, url);
    await p.donor.fails(403, method, url);
    await p.patient.fails(403, method, url);
  }
  await p.patient.fails(403, 'POST', '/donations', item);
  await p.donor.fails(403, 'POST', '/requests', need);
  await p.patient.fails(403, 'GET', '/facility/inventory');
  await p.guest.fails(401, 'GET', '/open-requests');
});

test('donors never see a patient\'s name, reason, reference or document', async () => {
  const r = await ask({ type_id: 'crutches' });
  for (const url of ['/open-requests', `/open-requests/${r.id}`]) {
    const { text } = await p.donor.call('GET', url);
    assert.ok(text.includes('A wheelchair is needed'));
    for (const secret of ['SECRET', r.reference, p.patient.me.id, 'patient Person', 'document_id', 'recommended']) assert.ok(!text.includes(secret), secret);
  }
  await p.donor.fails(404, 'GET', `/requests/${r.id}`);
  await p.carer.fails(404, 'GET', `/requests/${r.id}`);
});

test('unreviewed requests and donations stay hidden', async () => {
  const [r] = await p.patient.ok('POST', '/requests', { ...need, type_id: 'afo' });
  await p.donor.fails(404, 'GET', `/open-requests/${r.id}`);
  const e = await give({ type_id: 'afo' }, false);
  assert.ok(!(await p.patient.ok('GET', '/available')).some((x) => x.id === e.id));
  await p.donor2.fails(404, 'GET', `/donations/${e.id}`);
});

test('a donation cannot be approved before its donor is verified', async () => {
  const c = await register('fresh', { role: 'donor', account_type: 'individual' });
  const e = await c.ok('POST', '/donations', item);
  await p.admin.fails(409, 'POST', `/admin/equipment/${e.id}`, { decision: 'approved' });
});

test('the full journey: offer, two checks, delivery, receipt', async () => {
  const r = await ask({ type_id: 'commode' });
  const e = await give({ type_id: 'commode', title: 'Commode', for_request_id: r.id });
  const [m] = e.matches;
  assert.equal(m.status, 'offered');
  assert.equal(e.stage, 3);
  await p.donor.fails(403, 'POST', `/matches/${m.id}/approve`, { note: 'looks fine' });
  await p.donor.fails(409, 'POST', `/matches/${m.id}/arrange`, plan);
  await p.donor.fails(409, 'POST', `/threads/match:${m.id}`, { body: 'hello' });
  await p.admin.fails(400, 'POST', `/matches/${m.id}/approve`, {});
  await move(p.admin, m, 'approve', { note: 'Suitable' });
  await p.donor.ok('POST', `/threads/match:${m.id}`, { body: 'hello' });
  await p.donor2.fails(404, 'GET', `/threads/match:${m.id}`);
  await p.donor2.fails(404, 'GET', `/matches/${m.id}`);
  await p.donor.fails(409, 'POST', `/matches/${m.id}/arrange`, plan);
  await move(p.admin, m, 'prepare', { checks, note: 'Safe and clean' });
  await p.donor.fails(400, 'POST', `/matches/${m.id}/arrange`, { ...plan, date: '2020-01-01' });
  await move(p.donor, m, 'arrange', plan);
  await move(p.donor, m, 'deliver');
  await p.donor.fails(403, 'POST', `/matches/${m.id}/receive`);
  assert.equal((await p.patient.ok('GET', `/requests/${r.id}`)).stage, 4);
  await move(p.patient, m, 'receive');
  const done = await p.patient.ok('GET', `/requests/${r.id}`);
  assert.deepEqual([done.status, done.stage], ['fulfilled', 5]);
  assert.equal((await p.donor.ok('GET', `/donations/${e.id}`)).stage, 6);
  await p.patient.fails(409, 'POST', `/matches/${m.id}/cancel`, { note: 'changed' });
});

test('a recipient can ask for an item; the donor decides; cancelling frees it', async () => {
  const r = await ask({ type_id: 'quad-cane' });
  const e = await give({ type_id: 'quad-cane' });
  assert.ok((await p.patient.ok('GET', `/requests/${r.id}`)).suggestions.some((s) => s.id === e.id));
  const asked = await p.patient.ok('POST', `/requests/${r.id}/ask`, { equipment_id: e.id });
  const [m] = asked.matches;
  assert.ok(!(await p.patient.ok('GET', '/available')).some((x) => x.id === e.id));
  await p.patient.fails(403, 'POST', `/matches/${m.id}/accept`);
  await move(p.donor, m, 'accept');
  await move(p.patient, m, 'cancel', { note: 'No longer needed' });
  assert.ok((await p.patient.ok('GET', '/available')).some((x) => x.id === e.id));
});

test('nothing is given away twice, and types must agree', async () => {
  const r = await ask({ type_id: 'therapy-ball', quantity: 2 });
  const e = await give({ type_id: 'therapy-ball', quantity: 5 });
  await p.donor.ok('POST', `/donations/${e.id}/offer`, { request_id: r.id });
  assert.equal((await p.donor.ok('GET', `/donations/${e.id}`)).available, 3);
  await p.donor.fails(409, 'POST', `/donations/${e.id}/offer`, { request_id: r.id });
  const other = await ask({ type_id: 'commode' });
  await p.donor.fails(400, 'POST', `/donations/${e.id}/offer`, { request_id: other.id });
  await p.donor.fails(409, 'POST', `/donations/${e.id}/withdraw`);
});

test('a hospital account sees nothing until verified, then runs its own portal', async () => {
  const c = await register('kath', { role: 'recipient', account_type: 'hospital', facility_id: 'kath', department: 'Physiotherapy', position: 'Head', official_contact: 'x@kath.test' });
  await c.fails(403, 'GET', '/facility/inventory');
  await c.fails(403, 'POST', '/requests', { items: [{ type_id: 'wheelchair', quantity: 5, urgency: 'urgent' }] });
  assert.equal((await p.guest.ok('GET', '/facilities/kath')).participating, 0);
  await p.donor.fails(400, 'POST', '/donations', { ...item, for_facility_id: 'kath' });

  await p.admin.fails(409, 'POST', `/admin/users/${c.me.id}`, { decision: 'verified' }); // no agreement yet
  await agree('kath');
  await p.admin.ok('POST', `/admin/users/${c.me.id}`, { decision: 'verified' });
  const rows = await c.ok('POST', '/requests', { items: [{ type_id: 'parallel-bars', quantity: 1, urgency: 'soon' }, { type_id: 'arm-sling', quantity: 10, urgency: 'flexible' }] });
  assert.equal(rows.length, 2);
  await p.admin.ok('POST', `/admin/requests/${rows[1].id}`, { decision: 'verified', public_summary: 'Slings for the department.' });
  const f = await p.guest.ok('GET', '/facilities/kath');
  assert.deepEqual([f.participating, f.needs.length], [1, 1]);
  const e = await give({ type_id: 'arm-sling', quantity: 10, for_facility_id: 'kath' });
  const [m] = e.matches;
  await move(p.admin, m, 'approve', { note: 'Suitable' });
  await move(p.admin, m, 'prepare', { checks, note: 'Checked' });
  await move(p.donor, m, 'arrange', plan);
  await move(c, m, 'receive');
  assert.equal((await c.ok('GET', '/facility/inventory')).find((i) => i.type_id === 'arm-sling').quantity, 10);
  // A second person claiming the same hospital still gets nothing.
  const impostor = await register('impostor', { role: 'recipient', account_type: 'hospital', facility_id: 'kath', department: 'X unit', position: 'Head', official_contact: 'x@y.test' });
  await impostor.fails(404, 'GET', `/requests/${rows[0].id}`);
  assert.equal((await impostor.ok('GET', '/requests')).length, 0);
  assert.ok(!(await impostor.call('GET', '/threads')).text.includes('match:'));
});

test('caregiver access needs a one-time code and can be removed', async () => {
  const [r] = await p.patient.ok('POST', '/requests', { ...need, type_id: 'dressing-aid' });
  const { code } = await p.patient.ok('POST', '/caregivers/invite');
  await p.carer.fails(400, 'POST', '/caregivers/join', { code: 'WRONGCOD' });
  await p.carer.ok('POST', '/caregivers/join', { code: code.toLowerCase() });
  await p.donor2.fails(403, 'POST', '/caregivers/join', { code });
  assert.equal((await p.carer.ok('GET', `/requests/${r.id}`)).reason, 'SECRET-REASON');
  const [made] = await p.carer.ok('POST', '/requests', { ...need, type_id: 'dressing-aid', patient_id: p.patient.me.id });
  assert.equal(made.requester_id, p.patient.me.id);
  await p.carer.fails(403, 'POST', '/requests', { ...need, patient_id: p.donor.me.id });
  const [link] = (await p.patient.ok('GET', '/caregivers')).caregivers;
  await p.patient.ok('DELETE', `/caregivers/${link.id}`);
  await p.carer.fails(404, 'GET', `/requests/${r.id}`);
});

test('documents open only for their owner and admins, and admin access is recorded', async () => {
  const pdf = Buffer.from('%PDF-1.4 test');
  const doc = await p.patient.ok('POST', '/documents?name=note.pdf&purpose=request', pdf, 'application/pdf');
  await p.patient.fails(400, 'POST', '/documents?name=x.pdf', Buffer.from('<script>'), 'application/pdf');
  await p.donor.fails(404, 'GET', `/documents/${doc.id}/file`);
  await p.guest.fails(401, 'GET', `/documents/${doc.id}/file`);
  assert.equal((await p.patient.call('GET', `/documents/${doc.id}/file`)).text, '%PDF-1.4 test');
  assert.equal((await p.admin.call('GET', `/documents/${doc.id}/file`)).status, 200);
  assert.ok((await p.admin.ok('GET', '/admin/activity')).some((v) => v.subject === 'document' && v.subject_id === doc.id));
  await p.donor.fails(403, 'POST', '/requests', { ...need, document_id: doc.id });
  await p.carer.fails(400, 'POST', '/requests', { ...need, document_id: doc.id });
});

test('messages and problems: support reaches the team, others are refused', async () => {
  await p.patient.ok('POST', `/threads/support:${p.patient.me.id}`, { body: 'I need help' });
  await p.donor.fails(404, 'GET', `/threads/support:${p.patient.me.id}`);
  await p.admin.ok('POST', `/threads/support:${p.patient.me.id}`, { body: 'Of course' });
  const t = await p.patient.ok('GET', `/threads/support:${p.patient.me.id}`);
  assert.deepEqual(t.messages.map((m) => [m.mine, m.team]), [[true, false], [false, true]]);
  const r = await ask({ type_id: 'hand-splint' });
  const [m] = (await give({ type_id: 'hand-splint', for_request_id: r.id })).matches;
  await p.patient.ok('POST', `/matches/${m.id}/dispute`, { text: 'It looks damaged' });
  await p.donor2.fails(404, 'POST', `/matches/${m.id}/dispute`, { text: 'It looks damaged' });
  const [d] = await p.admin.ok('GET', '/admin/disputes');
  await p.admin.ok('POST', `/admin/disputes/${d.id}`, { resolution: 'We will replace it' });
});

test('emails carry no equipment or health detail in the subject', () => {
  assert.ok(mail.length > 5);
  assert.deepEqual([...new Set(mail.map((m) => m.subject))].sort(), ['Confirm your email for NeuroBridge', 'You have an update on NeuroBridge']);
});

test('password reset works once', async () => {
  await register('forget', { role: 'donor', account_type: 'individual' });
  await p.guest.ok('POST', '/auth/forgot', { email: 'forget@x.test' });
  const token = mail.at(-1).text.match(/reset#([\w-]+)/)[1];
  await p.guest.ok('POST', '/auth/reset', { token, password: 'new-password' });
  await p.guest.fails(400, 'POST', '/auth/reset', { token, password: 'new-password' });
  assert.equal((await p.forget.ok('GET', '/auth/me')), null);
});

test('closing an account erases the person but keeps the donation record', async () => {
  const c = await register('leaver', { role: 'recipient', account_type: 'survivor' });
  const r = await ask({ type_id: 'pedal-exerciser' }, c);
  const e = await give({ type_id: 'pedal-exerciser', for_request_id: r.id });
  assert.ok((await c.ok('GET', '/me/export')).requests.length === 1);
  await c.fails(400, 'DELETE', '/me', { password: 'wrong' });
  await c.ok('DELETE', '/me', { password: 'password123' });
  await c.fails(401, 'POST', '/auth/login', { email: 'leaver@x.test', password: 'password123' });
  assert.equal((await p.donor.ok('GET', `/donations/${e.id}`)).available, 1);
  const { text } = await p.admin.call('GET', '/admin/requests');
  assert.ok(!text.includes('leaver Person'));
  await p.admin.fails(400, 'DELETE', '/me', { password: 'password123' });
});

test('suspending signs out and hides offers', async () => {
  const e = await p.donor2.ok('POST', '/donations', { ...item, type_id: 'balance-board' });
  await p.admin.ok('POST', `/admin/equipment/${e.id}`, { decision: 'approved' });
  await p.admin.ok('POST', `/admin/users/${p.donor2.me.id}`, { decision: 'suspend' });
  assert.equal(await p.donor2.ok('GET', '/auth/me'), null);
  assert.ok(!(await p.patient.ok('GET', '/available')).some((x) => x.id === e.id));
  await p.admin.fails(400, 'POST', `/admin/users/${p.admin.me.id}`, { decision: 'suspend' });
});

test('bad input is refused, never a crash', async () => {
  for (const bad of [{}, { ...item, quantity: 1.5 }, { ...item, quantity: 0 }, { ...item, type_id: "x' OR 1=1" }, { ...item, photos: ['https://evil.test/x.png'] }, { ...item, title: 5 }]) {
    await p.donor.fails(400, 'POST', '/donations', bad);
  }
  await p.patient.ok('GET', "/available?type=x'%20OR%201=1");
  await p.donor.fails(404, 'POST', '/matches/x/constructor');
});

test('demo data loads through the real rules, and real hospitals have no invented needs', async () => {
  const d = openDb(':memory:');
  loadDemo(d, 'x:x');
  assert.equal(d.get("SELECT COUNT(*) AS n FROM requests r JOIN facilities f ON f.id = r.facility_id WHERE f.sample = 0").n, 0);
  assert.equal(d.get("SELECT COUNT(*) AS n FROM matches WHERE status = 'completed'").n, 1);
  d.close();
});

test('an email address must be confirmed before anyone is verified or emailed', async () => {
  const c = await register('typo', { role: 'donor', account_type: 'individual' }, false);
  await p.admin.fails(409, 'POST', `/admin/users/${c.me.id}`, { decision: 'verified' });
  await p.admin.ok('POST', `/threads/support:${c.me.id}`, { body: 'private news' });
  assert.ok(!mail.some((m) => m.to === 'typo@x.test' && m.subject.startsWith('You have')));
  const first = confirmLink('typo@x.test');
  await c.fails(400, 'POST', '/auth/email', { email: 'right@x.test', password: 'wrong' });
  await c.fails(409, 'POST', '/auth/email', { email: 'donor@x.test', password: 'password123' });
  await c.ok('POST', '/auth/email', { email: 'right@x.test', password: 'password123' });
  await p.guest.fails(400, 'POST', '/auth/confirm', { token: first }); // the old address no longer counts
  const token = confirmLink('right@x.test');
  await p.guest.ok('POST', '/auth/confirm', { token });
  await p.guest.fails(400, 'POST', '/auth/confirm', { token });
  assert.equal((await c.ok('GET', '/auth/me')).email_verified, 1);
  await p.admin.ok('POST', `/admin/users/${c.me.id}`, { decision: 'verified' });
});

test('only a checked, current professional confirms suitability, and nobody checks themselves', async () => {
  const r = await ask({ type_id: 'crutches' });
  const [m] = (await give({ type_id: 'crutches', for_request_id: r.id })).matches;
  await p.boss.fails(403, 'POST', `/matches/${m.id}/approve`, { note: 'Looks right to me' });
  await p.boss.fails(400, 'POST', `/admin/team/${p.boss.me.id}/clinician`, credential);
  await p.admin.fails(400, 'POST', `/admin/team/${p.boss.me.id}/clinician`, { ...credential, expires_date: '2020-01-01' });
  await p.admin.fails(404, 'POST', `/admin/team/${p.donor.me.id}/clinician`, credential);
  await p.donor.fails(403, 'GET', '/admin/team');
  await p.admin.fails(409, 'POST', '/admin/team', { email: 'donor@x.test' });
  db.run("UPDATE clinicians SET expires_date = '2020-01-01'");
  await p.admin.fails(403, 'POST', `/matches/${m.id}/approve`, { note: 'My registration ran out' });
  db.run("UPDATE clinicians SET expires_date = '2090-01-01'");
  await move(p.admin, m, 'approve', { note: 'Suitable' });
  await p.boss.fails(400, 'POST', `/matches/${m.id}/prepare`, { note: 'Fine', checks: checks.slice(1) });
  await move(p.boss, m, 'prepare', { note: 'All good', checks });
});

test('transport help reaches the team, who can book a checked partner', async () => {
  const t = { name: 'Kumasi Movers', phone: '0200000001', vehicle: 'Van', regions: ['Ashanti'], check_note: 'Licence and insurance seen.' };
  await p.donor.fails(403, 'POST', '/admin/transporters', t);
  await p.admin.fails(400, 'POST', '/admin/transporters', { ...t, regions: ['Mars'] });
  const { id } = await p.admin.ok('POST', '/admin/transporters', t);
  await p.admin.ok('POST', '/admin/transporters', { ...t, name: 'Far away', regions: ['Volta'] });
  const r = await ask({ type_id: 'walking-frame' });
  const [m] = (await give({ type_id: 'walking-frame', for_request_id: r.id })).matches;
  await move(p.admin, m, 'approve', { note: 'Suitable' });
  await p.patient.fails(409, 'POST', `/matches/${m.id}/transport-help`);
  await move(p.admin, m, 'prepare', { note: 'All good', checks });
  assert.equal((await p.patient.ok('POST', `/matches/${m.id}/transport-help`)).transport_help, 1);
  assert.deepEqual((await p.donor.ok('GET', `/matches/${m.id}/transporters`)).map((x) => x.name), ['Kumasi Movers']);
  await p.carer.fails(404, 'GET', `/matches/${m.id}/transporters`);
  await p.admin.fails(400, 'POST', `/matches/${m.id}/arrange`, { ...plan, transporter_id: 'nope' });
  await move(p.admin, m, 'arrange', { ...plan, transporter_id: id });
  const seen = await p.patient.ok('GET', `/matches/${m.id}`);
  assert.deepEqual([seen.transport_help, seen.delivery.transporter, seen.delivery.transporter_phone], [0, 'Kumasi Movers', '0200000001']);
});

test('hospital facts are confirmed with a date, and ending an agreement ends access', async () => {
  const f = (await p.admin.ok('GET', '/admin/partners')).find((x) => x.id === 'kath');
  const send = (facts) => ({ spoke_to: 'Dr Test, front desk', phone: '+233 000', email: '', website: '', facts });
  const same = f.facts.map(([, value]) => ({ value }));
  await p.admin.fails(400, 'POST', '/admin/partners/kath/facts', send([{ value: 'changed quietly' }, ...same.slice(1)]));
  await p.admin.fails(409, 'POST', '/admin/partners/kath/facts', send([]));
  await p.admin.ok('POST', '/admin/partners/kath/facts', send([{ value: 'New number', confirmed: true }, ...same.slice(1)]));
  const seen = (await p.guest.call('GET', '/facilities/kath'));
  assert.deepEqual(seen.body.facts[0].slice(1, 4), ['New number', null, 1]);
  assert.ok(!seen.text.includes('Dr Test')); // contacts and notes are not public
  await p.kath.ok('GET', '/facility/inventory');
  await agree('kath', 'declined');
  await p.kath.fails(403, 'GET', '/facility/inventory');
  assert.equal((await p.guest.ok('GET', '/facilities/kath')).participating, 0);
});

test('a hospital photo comes only from an upload, set by its own staff or the team', async () => {
  const c = p.kath;
  const png = Buffer.from('89504e470d0a1a0a00', 'hex');
  const { url } = await p.admin.ok('POST', '/uploads', png, 'image/png');
  await p.admin.fails(400, 'POST', '/admin/partners/hth/photo', { photo: 'https://evil.test/x.png' });
  await p.admin.ok('POST', '/admin/partners/hth/photo', { photo: url });
  assert.equal((await p.guest.ok('GET', '/facilities/hth')).photo, url);
  await p.donor.fails(403, 'POST', '/admin/partners/hth/photo', { photo: '' });
  await c.fails(403, 'PATCH', '/facility', { photo: url }); // agreement ended, so no access
  await p.admin.ok('POST', '/admin/partners/hth/photo', { photo: '' });
  assert.equal((await p.guest.ok('GET', '/facilities/hth')).photo, '');
});

test('a live site stays closed until the essentials are done, and an invite lets the team in', async () => {
  const live = openDb(':memory:');
  const s = createApp({ db: live, live: true, uploadDir: path.join(dir, 'u'), documentDir: path.join(dir, 'd'), appUrl: 'https://app.test', sendMail: () => {} }).listen(0);
  await new Promise((r) => s.once('listening', r));
  const post = (body) => fetch(`http://localhost:${s.address().port}/api/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.status);
  const person = { ...base1, email: 'early@x.test', role: 'donor', account_type: 'individual' };
  assert.equal(await post(person), 403);
  assert.equal(await post({ ...person, invite: '' }), 403);
  assert.equal(await post({ ...person, invite: getSetting(live, 'invite') }), 201);
  setSetting(live, 'signups', 'open');
  assert.equal(await post({ ...person, email: 'later@x.test' }), 201);
  s.close();
  live.close();
  const { error } = await p.admin.fails(409, 'POST', '/admin/signups', { open: true });
  assert.match(error, /Hosting.*Email.*Data Protection/);
  await p.donor.fails(403, 'GET', '/admin/launch');
});

test('old health information is deleted on schedule, open requests are left alone', async () => {
  const doc = async () => (await p.patient.ok('POST', '/documents?name=n.pdf&purpose=request', Buffer.from('%PDF-1.4'), 'application/pdf')).id;
  const [open] = await p.patient.ok('POST', '/requests', { ...need, type_id: 'commode', document_id: await doc() });
  const [old] = await p.patient.ok('POST', '/requests', { ...need, type_id: 'commode', document_id: await doc() });
  db.run("UPDATE documents SET created_date = '2020-01-01'");
  await p.patient.ok('POST', `/requests/${old.id}/cancel`);
  retain(db); // starts the clock
  const row = (id) => db.get('SELECT document_id, reason FROM requests WHERE id = ?', id);
  assert.ok(row(old.id).document_id);
  db.run("UPDATE requests SET closed_date = '2020-01-01' WHERE id = ?", old.id);
  assert.ok(retain(db).length >= 1);
  assert.deepEqual({ ...row(old.id) }, { document_id: null, reason: '' });
  assert.ok(row(open.id).document_id && row(open.id).reason);
});

test('email really goes out over SMTP, and a temporary refusal is tried again', async () => {
  const got = [];
  let refusals = 1;
  const smtp = createServer((c) => {
    let inData = false, data = '';
    c.write('220 test\r\n');
    c.on('data', (chunk) => {
      if (inData) {
        data += chunk;
        if (data.endsWith('\r\n.\r\n')) { got.push(data); inData = false; data = ''; c.write('250 ok\r\n'); }
        return;
      }
      for (const line of String(chunk).split('\r\n').filter(Boolean)) {
        if (/^RCPT/.test(line) && refusals-- > 0) c.write('451 try later\r\n');
        else if (/^DATA/.test(line)) { inData = true; c.write('354 go\r\n'); }
        else c.write('250 ok\r\n');
      }
    });
    c.on('error', () => {});
  }).listen(0);
  await new Promise((r) => smtp.once('listening', r));
  let sent = 0;
  const send = createMailer({ smtpUrl: `smtp://localhost:${smtp.address().port}?ignoreTLS=true`, from: 'NeuroBridge <a@x.test>', onSent: () => { sent += 1; }, retryAfter: [20] });
  const hold = setInterval(() => {}, 50);
  send({ to: 'b@x.test', subject: 'Hello', text: 'It works' });
  for (let i = 0; i < 100 && !got.length; i += 1) await new Promise((r) => setTimeout(r, 30));
  clearInterval(hold);
  smtp.close();
  assert.match(got[0], /Subject: Hello[\s\S]*It works/);
  assert.equal(sent, 1);
});
