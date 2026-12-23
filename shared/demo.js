// Fictional people, facilities and activity, for development and the preview. Built through the real API rules.
import { createApi, findUser } from './api.js';
import { SAFETY_CHECKS } from './options.js';

export const DEMO_PASSWORD = 'password123';
export function loadDemo(db, passwordHash) {
  const day = (n) => new Date(Date.now() - n * 86400e3).toISOString();
  const facility = (id, name, type, region, town, summary) =>
    db.insert('facilities', { id, name, type, region, town, summary, listed: 1, participating: 1, sample: 1, created_date: day(90),
      facts: JSON.stringify([['Sample facility', 'This facility is made up, to show how NeuroBridge works.', null, 0]]) });
  facility('sample-kumasi', 'Sample Rehabilitation Centre', 'rehab_centre', 'Ashanti', 'Kumasi', 'Physiotherapy and occupational therapy (sample)');
  facility('sample-tamale', 'Sample District Hospital', 'government', 'Northern', 'Tamale', 'Physiotherapy (sample)');

  let joined = 80;
  const person = (id, email, role, account_type, full_name, region, town, extra = {}, verification = 'verified') => {
    const { facility_id = null, ...profile } = extra;
    db.insert('users', { id, email, email_verified: 1, password_hash: passwordHash, role, account_type, verification, facility_id, created_date: day((joined -= 6)) });
    db.insert('profiles', { user_id: id, full_name, birth_date: '1975-04-12', region, town, phone: '020 000 0000', consent_date: day(joined), ...profile });
  };
  person('admin', 'admin@example.com', 'admin', 'admin', 'Efua Demo', 'Greater Accra', 'Accra');
  person('donor', 'donor@example.com', 'donor', 'individual', 'Ama Demo', 'Ashanti', 'Kumasi');
  person('charity', 'charity@example.com', 'donor', 'charity', 'Yaw Demo', 'Greater Accra', 'Accra', { org_name: 'Sample Care Foundation' });
  person('patient', 'patient@example.com', 'recipient', 'survivor', 'Kofi Demo', 'Ashanti', 'Kumasi');
  person('caregiver', 'caregiver@example.com', 'recipient', 'caregiver', 'Akosua Demo', 'Greater Accra', 'Tema');
  person('hospital', 'hospital@example.com', 'recipient', 'rehab_centre', 'Dr Esi Demo', 'Ashanti', 'Kumasi', { facility_id: 'sample-kumasi', department: 'Physiotherapy', position: 'Head of department', official_contact: 'physio@example.com' });
  person('hospital2', 'hospital2@example.com', 'recipient', 'hospital', 'Abena Demo', 'Northern', 'Tamale', { facility_id: 'sample-tamale', department: 'Physiotherapy', position: 'Physiotherapist', official_contact: 'rehab@example.com' });
  person('newdonor', 'newdonor@example.com', 'donor', 'company', 'Kwesi Demo', 'Western', 'Takoradi', { org_name: 'Sample Supplies Ltd' }, 'pending');
  db.insert('caregiver_links', { id: 'link', patient_id: 'patient', caregiver_id: 'caregiver', created_date: day(20) });

  person('colleague', 'colleague@example.com', 'admin', 'admin', 'Kojo Demo', 'Greater Accra', 'Accra');
  db.insert('clinicians', { user_id: 'admin', profession: 'physiotherapist', council: 'Sample council', reg_number: 'SAMPLE-0001', expires_date: day(-300).slice(0, 10),
    check_note: 'Fictional registration, for the demonstration.', checked_by: 'colleague', checked_date: day(30) });
  for (const facility_id of ['sample-kumasi', 'sample-tamale']) {
    db.insert('partnerships', { facility_id, stage: 'agreed', contact_name: 'Sample contact', note: 'Fictional agreement, for the demonstration.', updated_date: day(60) });
  }
  db.insert('transporters', { id: 'courier', name: 'Sample Courier', phone: '020 000 0000', vehicle: 'Van with a ramp', regions: JSON.stringify(['Ashanti', 'Greater Accra', 'Northern']),
    check_note: 'Fictional partner, for the demonstration.', created_date: day(40) });

  const api = createApi({ db });
  const as = (id, method, path, body) => api.handle({ method, path, body, me: findUser(db, id) });
  const give = (who, type_id, title, description, extra = {}) =>
    as(who, 'POST', '/donations', { type_id, title, description, quantity: 1, condition: 'good', region: 'Ashanti', town: 'Kumasi', handover: 'either', ...extra });
  const approve = (e) => as('admin', 'POST', `/admin/equipment/${e.id}`, { decision: 'approved' });
  const ask = (who, type_id, extra = {}) =>
    as(who, 'POST', '/requests', { type_id, quantity: 1, region: 'Ashanti', town: 'Kumasi', urgency: 'soon', at_home: true, recommended: 'yes', reason: 'Private sample reason, seen only by reviewers.', ...extra })[0];
  const verify = (r, public_summary) => as('admin', 'POST', `/admin/requests/${r.id}`, { decision: 'verified', public_summary });
  const move = (who, m, step, body) => as(who, 'POST', `/matches/${m.id}/${step}`, body);
  const soon = new Date(Date.now() + 3 * 86400e3).toISOString().slice(0, 10);

  // A finished donation
  const chair = ask('patient', 'shower-chair', { urgency: 'soon' });
  verify(chair, 'Shower chair needed for a stroke survivor recovering at home in Kumasi.');
  const shower = give('donor', 'shower-chair', 'Shower chair with back rest', 'Aluminium frame with rubber feet. Seat height adjusts.', { for_request_id: chair.id });
  approve(shower);
  let m = as('donor', 'GET', `/donations/${shower.id}`).matches[0];
  move('admin', m, 'approve', { note: 'Weight limit and height suit this person.' });
  move('admin', m, 'prepare', { checks: Object.values(SAFETY_CHECKS).flat(), note: 'Frame, feet and seat checked. Cleaned.' });
  move('donor', m, 'arrange', { method: 'delivery', date: soon, place: 'Kumasi', cost_ghs: 40 });
  move('donor', m, 'deliver');
  move('patient', m, 'receive');

  // One on its way
  const frame = ask('patient', 'walking-frame', { urgency: 'urgent' });
  verify(frame, 'Walking frame needed for a stroke survivor practising walking at home in Kumasi.');
  const given = give('donor', 'walking-frame', 'Folding walking frame', 'Light aluminium frame. One hand grip is slightly worn.', { for_request_id: frame.id, share_name: true });
  approve(given);
  m = as('donor', 'GET', `/donations/${given.id}`).matches[0];
  move('admin', m, 'approve', { note: 'Physiotherapist recommended a frame. Height range fits.' });
  move('admin', m, 'prepare', { checks: Object.values(SAFETY_CHECKS).flat(), note: 'Legs lock correctly. Grips and feet safe.' });
  as('donor', 'POST', `/threads/match:${m.id}`, { body: 'Hello. I can bring the frame on Friday afternoon. Would that suit you?' });
  as('patient', 'POST', `/threads/match:${m.id}`, { body: 'Yes, thank you very much. My daughter will be at home.' });

  // Waiting on people
  approve(give('charity', 'wheelchair', 'Standard folding wheelchair', 'Adult size, 46 cm seat. Brakes and footrests work well.', { quantity: 3, region: 'Greater Accra', town: 'Accra', condition: 'excellent', share_name: true }));
  approve(give('charity', 'hand-exerciser', 'Hand therapy putty and grips', 'Unopened set with three strengths of putty and two spring grips.', { quantity: 5, condition: 'new', region: 'Greater Accra', town: 'Accra', share_name: true }));
  approve(give('donor', 'quad-cane', 'Four-point walking stick', 'Height adjusts. New rubber tips fitted.'));
  give('donor', 'commode', 'Bedside commode chair', 'Steel frame with removable pan and lid. Used for three months.');

  verify(ask('caregiver', 'wheelchair', { region: 'Greater Accra', town: 'Tema', urgency: 'urgent' }), 'Wheelchair needed so a stroke survivor in Tema can get to clinic visits.');
  verify(ask('caregiver', 'raised-toilet-seat', { region: 'Greater Accra', town: 'Tema', urgency: 'flexible' }), 'Raised toilet seat needed for a stroke survivor recovering at home in Tema.');
  ask('patient', 'hand-splint', { urgency: 'flexible' });

  const list = (who, items) => as(who, 'POST', '/requests', { items });
  list('hospital', [
    { type_id: 'parallel-bars', quantity: 1, urgency: 'soon' }, { type_id: 'therapy-ball', quantity: 4, urgency: 'soon' },
    { type_id: 'resistance-bands', quantity: 20, urgency: 'flexible' },
  ]).forEach((r) => verify(r, `${r.type_name} needed for the physiotherapy department.`));
  list('hospital2', [{ type_id: 'wheelchair', quantity: 5, urgency: 'urgent' }, { type_id: 'balance-board', quantity: 2, urgency: 'flexible' }])
    .forEach((r) => verify(r, `${r.type_name} needed for patients on the rehabilitation ward.`));
  list('hospital', [{ type_id: 'pedal-exerciser', quantity: 2, urgency: 'soon' }]);
  for (const [type_id, quantity] of [['wheelchair', 4], ['walking-frame', 6], ['therapy-ball', 2]]) as('hospital', 'POST', '/facility/inventory', { type_id, quantity });
  as('patient', 'POST', '/threads/support:patient', { body: 'Hello, how long does a hand splint request usually take?' });
}
