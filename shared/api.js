// Every rule of the platform. It has no web-server code, so the browser preview runs these same rules.
import {
  CONDITIONS, DONOR_TYPES, FACILITY_TYPES, HANDOVER, RECIPIENT_TYPES, REGIONS, SAFETY_CHECKS, URGENCY,
} from './options.js';
import { addOperations } from './operations.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const no = (status, message) => { throw new HttpError(status, message); };
const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const code = (length) =>
  Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const firstName = (name) => name.trim().split(/\s+/)[0];

// ---------- input checks ----------

export function text(body, field, label, { min = 0, max = 200 } = {}) {
  const value = body?.[field] ?? '';
  if (typeof value !== 'string') no(400, `${label} is not valid.`);
  const trimmed = value.trim();
  if (min && !trimmed) no(400, `${label} is required.`);
  if (trimmed.length < min) no(400, `${label} must be at least ${min} characters.`);
  if (trimmed.length > max) no(400, `${label} must be at most ${max} characters.`);
  return trimmed;
}
const choice = (body, field, label, options) => {
  if (!options.some((o) => (o.value ?? o) === body?.[field])) no(400, `Choose ${label}.`);
  return body[field];
};
const whole = (body, field, label, min, max) => {
  const n = Number(body?.[field]);
  if (!Number.isInteger(n) || n < min || n > max) no(400, `${label} must be a whole number from ${min} to ${max}.`);
  return n;
};
const PHOTO = /^(\/uploads\/[\w-]+\.(jpg|png|webp)|blob:.+)$/;
const isoDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** Checks a registration. Returns { user, profile, facility } ready to store. */
export function registration(db, body) {
  const email = text(body, 'email', 'Email', { min: 1, max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) no(400, 'Enter a valid email address.');
  const birth_date = text(body, 'birth_date', 'Date of birth', { min: 1 });
  if (!isoDate(birth_date) || birth_date > now()) no(400, 'Enter a valid date of birth.');
  const adult = new Date();
  adult.setFullYear(adult.getFullYear() - 18);
  if (birth_date > adult.toISOString().slice(0, 10)) no(400, 'You must be 18 or older. A caregiver can register for someone younger.');
  if (body.consent !== true) no(400, 'Please agree to how we use your information.');
  const role = choice(body, 'role', 'how you would like to use NeuroBridge', ['donor', 'recipient']);
  const account_type = choice(body, 'account_type', 'an account type', role === 'donor' ? DONOR_TYPES : RECIPIENT_TYPES);
  const kind = [...DONOR_TYPES, ...RECIPIENT_TYPES].find((t) => t.value === account_type);

  let facility = null;
  let facility_id = null;
  if (kind.facility && body.facility_id) {
    facility_id = db.get('SELECT id FROM facilities WHERE id = ? AND listed = 1', String(body.facility_id))?.id;
    if (!facility_id) no(400, 'Choose your facility from the list, or add it.');
  } else if (kind.facility) {
    facility_id = uuid();
    facility = {
      id: facility_id,
      name: text(body, 'facility_name', 'Facility name', { min: 3, max: 120 }),
      type: choice(body, 'facility_type', 'the type of facility', FACILITY_TYPES),
      region: choice(body, 'facility_region', 'the facility\'s region', REGIONS),
      town: text(body, 'facility_town', 'Facility town', { min: 2, max: 80 }),
      created_date: now(),
    };
  }
  return {
    user: { email, role, account_type, facility_id },
    facility,
    profile: {
      full_name: text(body, 'full_name', 'Full name', { min: 2, max: 100 }),
      birth_date,
      country: text(body, 'country', 'Country', { min: 2, max: 60 }),
      region: text(body, 'region', 'Region', { min: 2, max: 60 }),
      town: text(body, 'town', 'Town', { min: 2, max: 80 }),
      phone: text(body, 'phone', 'Phone number', { min: 7, max: 30 }),
      org_name: kind.org ? text(body, 'org_name', 'Organisation name', { min: 2, max: 120 }) : '',
      department: kind.facility ? text(body, 'department', 'Department', { min: 2, max: 100 }) : '',
      position: kind.facility ? text(body, 'position', 'Position', { min: 2, max: 100 }) : '',
      official_contact: kind.facility ? text(body, 'official_contact', 'Official contact', { min: 5, max: 200 }) : '',
      consent_date: now(),
    },
  };
}

export const findUser = (db, id) =>
  db.get(
    `SELECT u.id, u.email, u.email_verified, u.role, u.account_type, u.verification, u.suspended, u.facility_id, u.created_date,
       p.full_name, p.birth_date, p.country, p.region, p.town, p.phone, p.org_name, p.department, p.position,
       p.official_contact, p.email_updates, f.name AS facility_name, c.expires_date AS clinician_until
     FROM users u JOIN profiles p ON p.user_id = u.id LEFT JOIN facilities f ON f.id = u.facility_id
       LEFT JOIN clinicians c ON c.user_id = u.id
     WHERE u.id = ?`, id);

// ---------- the API ----------

const LIVE = "('asked','offered','approved','prepared','arranged','delivered','completed')";
const CHAT_OPEN = ['approved', 'prepared', 'arranged', 'delivered'];
const STAGE = { asked: 3, offered: 3, approved: 3, prepared: 4, arranged: 4, delivered: 5, completed: 6 };
const REQUEST_STAGE = { asked: 1, offered: 2, approved: 2, prepared: 3, arranged: 4, delivered: 4, completed: 5 };

const EQUIPMENT = `SELECT e.*, t.name AS type_name, t.category_id, t.needs_fitting, c.name AS category_name,
    u.verification AS donor_verification, u.suspended AS donor_suspended, p.full_name AS donor_name, p.org_name AS donor_org,
    e.quantity - (SELECT COALESCE(SUM(m.quantity), 0) FROM matches m WHERE m.equipment_id = e.id AND m.status IN ${LIVE}) AS available
  FROM equipment e JOIN equipment_types t ON t.id = e.type_id JOIN categories c ON c.id = t.category_id
    JOIN users u ON u.id = e.donor_id JOIN profiles p ON p.user_id = e.donor_id`;
const REQUEST = `SELECT r.*, t.name AS type_name, t.category_id, t.needs_fitting, c.name AS category_name,
    f.name AS facility_name, f.sample AS facility_sample, p.full_name AS requester_name, u.account_type, u.suspended AS requester_suspended,
    r.quantity - (SELECT COALESCE(SUM(m.quantity), 0) FROM matches m WHERE m.request_id = r.id AND m.status IN ${LIVE}) AS remaining
  FROM requests r JOIN equipment_types t ON t.id = r.type_id JOIN categories c ON c.id = t.category_id
    JOIN users u ON u.id = r.requester_id JOIN profiles p ON p.user_id = r.requester_id
    LEFT JOIN facilities f ON f.id = r.facility_id`;

export function createApi({ db, sendMail = () => {}, appUrl = '', onPhotosRemoved = () => {}, system = () => ({}) }) {
  const routes = [];
  /** access: 'public' | 'user' | 'donor' | 'recipient' | 'facility' | 'admin' */
  const route = (method, path, access, fn) => {
    const names = [];
    const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_m, n) => (names.push(n), '([^/]+)'))}$`);
    routes.push({ method, pattern, names, access, fn });
  };

  // ----- people -----

  const admins = () => db.all("SELECT id FROM users WHERE role = 'admin' AND suspended = 0").map((u) => u.id);
  const isFacilityAccount = (u) => ['hospital', 'rehab_centre'].includes(u.account_type);
  /** A facility's data opens only once an administrator has confirmed the representative. */
  const facilityOf = (u) => (u.role === 'recipient' && u.verification === 'verified' ? u.facility_id : null);
  const caresFor = (caregiverId, patientId) =>
    Boolean(db.get('SELECT 1 AS x FROM caregiver_links WHERE caregiver_id = ? AND patient_id = ?', caregiverId, patientId));

  const manages = (u, r) =>
    r.facility_id ? facilityOf(u) === r.facility_id : r.requester_id === u.id || caresFor(u.id, r.requester_id);
  const recipientSide = (r) =>
    r.facility_id
      ? db.all("SELECT id FROM users WHERE facility_id = ? AND verification = 'verified' AND suspended = 0", r.facility_id).map((u) => u.id)
      : [r.requester_id, ...db.all('SELECT caregiver_id FROM caregiver_links WHERE patient_id = ? AND caregiver_id IS NOT NULL', r.requester_id).map((l) => l.caregiver_id)];

  function notify(userIds, kind, body, link) {
    for (const id of new Set([userIds].flat())) {
      const user = id && findUser(db, id);
      if (!user || user.suspended) continue;
      db.insert('notifications', { id: uuid(), user_id: id, kind, text: body, link, created_date: now() });
      if (user.email_updates && user.email_verified) { // never send private news to a mistyped address
        sendMail({
          to: user.email,
          subject: 'You have an update on NeuroBridge', // email subjects can show on a locked phone
          text: `Hello ${firstName(user.full_name)},\n\n${body}\n\nOpen it: ${appUrl}${link}\n\nYou can turn these emails off in your settings.`,
        });
      }
    }
  }
  const record = (admin, subject, subject_id, decision, note = '') =>
    db.insert('verification_records', { id: uuid(), admin_id: admin.id, subject, subject_id, decision, note, created_date: now() });

  /** Sets, replaces or (with '') removes a facility's own photo. */
  function setFacilityPhoto(id, photo) {
    if (typeof photo !== 'string' || (photo && !PHOTO.test(photo))) no(400, 'Add the photo again.');
    const old = db.get('SELECT photo FROM facilities WHERE id = ?', id)?.photo;
    if (old === photo) return;
    db.run('UPDATE facilities SET photo = ? WHERE id = ?', photo, id);
    if (old) onPhotosRemoved([old]);
  }
  const { isClinician } = addOperations({ route, db, no, text, choice, isoDate, uuid, code, now, notify, record, system, setFacilityPhoto });

  // ----- what each person may see -----

  const donorLabel = (e) => (e.share_name ? e.donor_org || firstName(e.donor_name) : 'A verified donor');
  const recipientLabel = (r) =>
    r.facility_name || (r.at_home ? `A stroke survivor in ${r.town}` : `A person in ${r.town}`);

  function equipmentView(e, viewer) {
    const { donor_name, donor_org, donor_suspended, donor_verification, for_request_id, review_note, photos, ...rest } = e;
    const view = { ...rest, photos: JSON.parse(photos), donor_label: donorLabel(e) };
    if (viewer?.role === 'admin') Object.assign(view, { donor_name, donor_org, donor_verification, for_request_id, review_note });
    else if (viewer?.id === e.donor_id) Object.assign(view, { for_request_id, review_note });
    else delete view.donor_id;
    return view;
  }

  /** Donors get only what a reviewer approved. Reasons, names and documents stay with the recipient and reviewers. */
  function requestView(r, viewer) {
    const inside = viewer && (viewer.role === 'admin' || manages(viewer, r));
    const { id, reference, type_id, type_name, category_id, category_name, needs_fitting, quantity, remaining, region, town,
      urgency, public_summary, status, created_date, at_home, facility_id, facility_name, facility_sample } = r;
    const view = { id, type_id, type_name, category_id, category_name, needs_fitting, quantity, remaining, region, town,
      urgency, public_summary, status, created_date, at_home, facility_id, facility_name, facility_sample, label: recipientLabel(r) };
    if (inside) {
      Object.assign(view, {
        reference, reason: r.reason, patient_name: r.patient_name, recommended: r.recommended, document_id: r.document_id,
        review_note: r.review_note, requester_name: r.requester_name, requester_id: r.requester_id,
      });
    }
    return view;
  }

  const getEquipment = (id) => db.get(`${EQUIPMENT} WHERE e.id = ?`, id) ?? no(404, 'This donation no longer exists.');
  const getRequest = (id) => db.get(`${REQUEST} WHERE r.id = ?`, id) ?? no(404, 'This request no longer exists.');
  const getMatch = (id) => db.get('SELECT * FROM matches WHERE id = ?', id) ?? no(404, 'This match no longer exists.');
  const getType = (id) =>
    db.get('SELECT * FROM equipment_types WHERE id = ? AND active = 1', String(id)) ?? no(400, 'Choose the equipment from the list.');

  function matchView(m, viewer) {
    const e = getEquipment(m.equipment_id);
    const r = getRequest(m.request_id);
    const side = viewer.role === 'admin' ? 'admin' : e.donor_id === viewer.id ? 'donor' : manages(viewer, r) ? 'recipient' : null;
    if (!side) no(404, 'This match no longer exists.');
    return {
      ...m, side, equipment: equipmentView(e, viewer), request: requestView(r, viewer),
      delivery: db.get(
        `SELECT d.*, t.name AS transporter, t.phone AS transporter_phone FROM deliveries d
         LEFT JOIN transporters t ON t.id = d.transporter_id WHERE match_id = ?`, m.id) ?? null,
      dispute: db.get("SELECT * FROM disputes WHERE match_id = ? AND status = 'open'", m.id) ?? null,
      can_message: CHAT_OPEN.includes(m.status),
    };
  }

  const liveMatches = (column, id) =>
    db.all(`SELECT * FROM matches WHERE ${column} = ? AND status IN ${LIVE} ORDER BY created_date`, id);
  function withDonationStage(e, viewer) {
    const matches = liveMatches('equipment_id', e.id);
    const base = { submitted: 0, under_review: 1, approved: 2 }[e.status] ?? 0;
    // With several matches, show the one that still needs the most work.
    const stage = matches.length ? Math.min(...matches.map((m) => STAGE[m.status])) : base;
    return { ...equipmentView(e, viewer), stage, matches: matches.map((m) => matchView(m, viewer)) };
  }
  function withRequestStage(r, viewer) {
    const matches = liveMatches('request_id', r.id);
    const base = r.status === 'submitted' ? 0 : 1;
    const stage = r.status === 'fulfilled' ? 5 : matches.length ? Math.min(...matches.map((m) => REQUEST_STAGE[m.status])) : base;
    return { ...requestView(r, viewer), stage, matches: matches.map((m) => matchView(m, viewer)) };
  }

  /** Builds a filtered list. `where` is [[sql, ...params]]. */
  const select = (base, where, order) => {
    const clause = where.length ? ` WHERE ${where.map(([sql]) => `(${sql})`).join(' AND ')}` : '';
    return db.all(`${base}${clause} ORDER BY ${order} LIMIT 300`, ...where.flatMap(([, ...p]) => p));
  };
  const filters = (query, map) =>
    Object.entries(map).filter(([k]) => query[k]).map(([k, column]) => [`${column} = ?`, String(query[k])]);

  // ----- matching -----

  const OPEN_EQUIPMENT = "e.status = 'approved' AND u.suspended = 0 AND available > 0";
  const OPEN_REQUEST = "r.status = 'verified' AND u.suspended = 0 AND remaining > 0";
  const NOT_PAIRED = (side) =>
    `NOT EXISTS (SELECT 1 FROM matches m WHERE m.equipment_id = ${side === 'e' ? '?' : 'e.id'} AND m.request_id = ${side === 'e' ? 'r.id' : '?'})`;

  /** Same equipment, nearest first: same town, then same region, then the rest of the country. */
  const requestsFor = (e) =>
    db.all(
      `${REQUEST} WHERE ${OPEN_REQUEST} AND r.type_id = ? AND ${NOT_PAIRED('e')}
       ORDER BY r.facility_id IS NOT ? OR ? IS NULL, lower(r.town) <> lower(?), r.region <> ?,
         CASE r.urgency WHEN 'urgent' THEN 0 WHEN 'soon' THEN 1 ELSE 2 END, r.created_date LIMIT 5`,
      e.type_id, e.id, e.for_facility_id, e.for_facility_id, e.town, e.region);
  const equipmentFor = (r) =>
    db.all(
      `${EQUIPMENT} WHERE ${OPEN_EQUIPMENT} AND e.type_id = ? AND ${NOT_PAIRED('r')}
       ORDER BY lower(e.town) <> lower(?), e.region <> ?, e.created_date LIMIT 5`,
      r.type_id, r.id, r.town, r.region);

  function createMatch(e, r, status) {
    if (e.type_id !== r.type_id) no(400, 'This equipment is a different type from the one requested.');
    if (e.status !== 'approved' || e.donor_suspended) no(409, 'This equipment has not been approved yet.');
    if (r.status !== 'verified' || r.requester_suspended) no(409, 'This request is not open.');
    if (e.available < 1) no(409, 'This equipment has already been matched.');
    if (r.remaining < 1) no(409, 'This request has already been matched.');
    if (db.get(`SELECT 1 AS x FROM matches WHERE equipment_id = ? AND request_id = ? AND status IN ${LIVE}`, e.id, r.id)) {
      no(409, 'These are already matched.');
    }
    const date = now();
    return db.insert('matches', {
      id: uuid(), equipment_id: e.id, request_id: r.id, quantity: Math.min(e.available, r.remaining),
      status, created_date: date, updated_date: date,
    });
  }
  const offered = (m, e, r) => {
    notify(recipientSide(r), 'match', `A donor has offered a ${e.type_name.toLowerCase()} for your request ${r.reference}. We are checking that it is suitable.`, `/requests/${r.id}`);
    notify(admins(), 'match', `Suitability check needed: ${e.type_name} for ${r.reference}.`, '/admin/matches');
  };

  // ----- catalogue and directory (public) -----

  route('GET', '/catalogue', 'public', () => ({
    categories: db.all('SELECT * FROM categories ORDER BY position'),
    types: db.all(
      `SELECT t.*, (SELECT COALESCE(SUM(remaining), 0) FROM (${REQUEST} WHERE ${OPEN_REQUEST}) q WHERE q.type_id = t.id) AS needed
       FROM equipment_types t WHERE active = 1 ORDER BY position`),
  }));

  const facilityView = (f) => {
    const needs = f.participating
      ? select(REQUEST, [[OPEN_REQUEST], ['r.facility_id = ?', f.id]], 'r.created_date').map((r) => requestView(r))
      : [];
    return { ...f, facts: JSON.parse(f.facts), needs };
  };
  route('GET', '/facilities', 'public', () =>
    db.all('SELECT * FROM facilities WHERE listed = 1 ORDER BY participating DESC, name').map(facilityView));
  route('GET', '/facilities/:id', 'public', ({ params }) => {
    const f = db.get('SELECT * FROM facilities WHERE id = ? AND listed = 1', params.id);
    return facilityView(f ?? no(404, 'This facility is not in the directory.'));
  });

  route('GET', '/available', 'user', ({ query, me }) =>
    select(EQUIPMENT, [[OPEN_EQUIPMENT], ...filters(query, { type: 'e.type_id', category: 't.category_id', region: 'e.region' })], 'e.created_date DESC')
      .map((e) => equipmentView(e, me)));

  route('GET', '/open-requests', 'user', ({ query, me }) => {
    const where = [[OPEN_REQUEST], ...filters(query, { type: 'r.type_id', category: 't.category_id', region: 'r.region', urgency: 'r.urgency' })];
    if (query.from === 'patients') where.push(['r.facility_id IS NULL']);
    return select(REQUEST, where, "CASE r.urgency WHEN 'urgent' THEN 0 WHEN 'soon' THEN 1 ELSE 2 END, r.created_date").map((r) => requestView(r, me));
  });
  route('GET', '/open-requests/:id', 'user', ({ params, me }) => {
    const r = getRequest(params.id);
    if (r.status !== 'verified') no(404, 'This request is no longer open.');
    return requestView(r, me);
  });

  // ----- donor -----

  const equipmentInput = (body) => {
    const photos = body?.photos ?? [];
    if (!Array.isArray(photos) || photos.length > 4 || photos.some((p) => !PHOTO.test(p))) {
      no(400, 'Add up to four photos.');
    }
    return {
      type_id: getType(body?.type_id).id,
      title: text(body, 'title', 'Equipment name', { min: 3, max: 100 }),
      quantity: whole(body, 'quantity', 'Quantity', 1, 500),
      condition: choice(body, 'condition', 'the condition', CONDITIONS),
      description: text(body, 'description', 'Description', { min: 10, max: 2000 }),
      photos: JSON.stringify(photos),
      region: choice(body, 'region', 'a region', REGIONS),
      town: text(body, 'town', 'Town', { min: 2, max: 80 }),
      handover: choice(body, 'handover', 'delivery or collection', HANDOVER),
      share_name: body.share_name ? 1 : 0,
    };
  };

  route('GET', '/donations', 'donor', ({ me }) =>
    db.all(`${EQUIPMENT} WHERE e.donor_id = ? ORDER BY e.created_date DESC`, me.id).map((e) => withDonationStage(e, me)));

  route('POST', '/donations', 'donor', ({ body, me }) => {
    const input = equipmentInput(body);
    let for_request_id = null;
    let for_facility_id = null;
    if (body.for_request_id) {
      const r = getRequest(String(body.for_request_id));
      if (r.status !== 'verified') no(409, 'This request is no longer open.');
      if (r.type_id !== input.type_id) no(400, `This request is for a ${r.type_name.toLowerCase()}.`);
      for_request_id = r.id;
    }
    if (body.for_facility_id) {
      for_facility_id = db.get('SELECT id FROM facilities WHERE id = ? AND participating = 1', String(body.for_facility_id))?.id
        ?? no(400, 'This facility has not joined NeuroBridge yet.');
    }
    const e = db.insert('equipment', { id: uuid(), donor_id: me.id, ...input, for_request_id, for_facility_id, created_date: now() });
    notify(admins(), 'review', `New donation to review: ${input.title}.`, '/admin/equipment');
    return withDonationStage(getEquipment(e.id), me);
  });

  const ownDonation = ({ params, me }) => {
    const e = getEquipment(params.id);
    return e.donor_id === me.id || me.role === 'admin' ? e : no(404, 'This donation no longer exists.');
  };
  route('GET', '/donations/:id', 'user', (ctx) => {
    const e = ownDonation(ctx);
    const suggestions = e.status === 'approved' && e.available > 0 ? requestsFor(e).map((r) => requestView(r, ctx.me)) : [];
    return { ...withDonationStage(e, ctx.me), suggestions };
  });
  route('POST', '/donations/:id/withdraw', 'donor', (ctx) => {
    const e = ownDonation(ctx);
    if (liveMatches('equipment_id', e.id).length) no(409, 'Cancel its matches first.');
    if (!['submitted', 'under_review', 'approved'].includes(e.status)) no(409, 'This donation is already closed.');
    db.run("UPDATE equipment SET status = 'withdrawn' WHERE id = ?", e.id);
    return { ok: true };
  });
  route('POST', '/donations/:id/offer', 'donor', (ctx) => {
    const { m, e, r } = db.tx(() => {
      const equipment = ownDonation(ctx);
      const request = getRequest(String(ctx.body?.request_id));
      return { m: createMatch(equipment, request, 'offered'), e: equipment, r: request };
    });
    offered(m, e, r);
    return matchView(getMatch(m.id), ctx.me);
  });

  // ----- recipient and facility requests -----

  const pendingFacility = (me) => {
    if (isFacilityAccount(me) && !facilityOf(me)) no(403, 'We are still checking your facility. You can ask for equipment once that is done.');
  };

  route('GET', '/requests', 'recipient', ({ me }) => {
    const rows = facilityOf(me)
      ? db.all(`${REQUEST} WHERE r.facility_id = ? ORDER BY r.created_date DESC`, facilityOf(me))
      : db.all(
        `${REQUEST} WHERE r.facility_id IS NULL AND (r.requester_id = ? OR r.requester_id IN
           (SELECT patient_id FROM caregiver_links WHERE caregiver_id = ?)) ORDER BY r.created_date DESC`, me.id, me.id);
    return rows.map((r) => withRequestStage(r, me));
  });

  route('POST', '/requests', 'recipient', ({ body, me }) => {
    pendingFacility(me);
    const facility_id = facilityOf(me);
    const items = facility_id ? body?.items : [body];
    if (!Array.isArray(items) || items.length < 1 || items.length > 20) no(400, 'Add between 1 and 20 items.');

    let requester_id = me.id;
    if (!facility_id && body.patient_id && body.patient_id !== me.id) {
      if (!caresFor(me.id, String(body.patient_id))) no(403, 'You do not have access to this person\'s account.');
      requester_id = body.patient_id;
    }
    let document_id = null;
    if (!facility_id && body.document_id) {
      document_id = db.get('SELECT id FROM documents WHERE id = ? AND owner_id = ?', String(body.document_id), me.id)?.id
        ?? no(400, 'Attach the document again.');
    }
    const home = facility_id && db.get('SELECT region, town FROM facilities WHERE id = ?', facility_id);
    const rows = items.map((item) => ({
      id: uuid(), reference: `NB-${code(6)}`, requester_id, facility_id, document_id,
      type_id: getType(item?.type_id).id,
      quantity: whole(item, 'quantity', 'Quantity', 1, facility_id ? 200 : 10),
      region: home ? home.region : choice(body, 'region', 'a region', REGIONS),
      town: home ? home.town : text(body, 'town', 'Town', { min: 2, max: 80 }),
      patient_name: facility_id ? '' : text(body, 'patient_name', 'Name', { max: 100 }),
      reason: text(facility_id ? item : body, 'reason', 'Reason', { max: 2000 }),
      at_home: !facility_id && body.at_home ? 1 : 0,
      recommended: facility_id ? 'yes' : choice(body, 'recommended', 'whether a health professional recommended this', ['yes', 'no', 'unsure']),
      urgency: choice(item, 'urgency', 'how soon this is needed', URGENCY),
      created_date: now(),
    }));
    db.tx(() => rows.forEach((row) => db.insert('requests', row)));
    notify(admins(), 'review', `${rows.length === 1 ? 'New request' : `${rows.length} new requests`} to verify: ${rows.map((r) => r.reference).join(', ')}.`, '/admin/requests');
    return rows.map((row) => withRequestStage(getRequest(row.id), me));
  });

  const ownRequest = ({ params, me }) => {
    const r = getRequest(params.id);
    return me.role === 'admin' || manages(me, r) ? r : no(404, 'This request no longer exists.');
  };
  route('GET', '/requests/:id', 'user', (ctx) => {
    const r = ownRequest(ctx);
    const suggestions = r.status === 'verified' && r.remaining > 0 ? equipmentFor(r).map((e) => equipmentView(e, ctx.me)) : [];
    return { ...withRequestStage(r, ctx.me), suggestions };
  });
  route('POST', '/requests/:id/cancel', 'recipient', (ctx) => {
    const r = ownRequest(ctx);
    if (!['submitted', 'verified'].includes(r.status)) no(409, 'This request is already closed.');
    if (liveMatches('request_id', r.id).length) no(409, 'Cancel the match first, so the donor is told.');
    db.run("UPDATE requests SET status = 'cancelled' WHERE id = ?", r.id);
    return { ok: true };
  });
  route('POST', '/requests/:id/ask', 'recipient', (ctx) => {
    const { e, r } = db.tx(() => {
      const request = ownRequest(ctx);
      const equipment = getEquipment(String(ctx.body?.equipment_id));
      createMatch(equipment, request, 'asked');
      return { e: equipment, r: request };
    });
    notify(e.donor_id, 'match', `${recipientLabel(r)} has asked for your ${e.title}. Please say yes or no.`, `/donations/${e.id}`);
    return withRequestStage(getRequest(r.id), ctx.me);
  });

  // ----- matches: who may move one, from where, to where -----

  const MOVES = {
    accept: { by: ['donor'], from: ['asked'], to: 'offered' },
    approve: { by: ['admin'], from: ['offered'], to: 'approved' },
    prepare: { by: ['admin'], from: ['approved'], to: 'prepared' },
    arrange: { by: ['donor', 'admin'], from: ['prepared', 'arranged'], to: 'arranged' },
    deliver: { by: ['donor', 'admin'], from: ['arranged'], to: 'delivered' },
    receive: { by: ['recipient'], from: ['arranged', 'delivered'], to: 'completed' },
    cancel: { by: ['donor', 'recipient', 'admin'], from: ['asked', 'offered', 'approved', 'prepared', 'arranged'], to: 'cancelled' },
  };

  route('GET', '/matches/:id', 'user', ({ params, me }) => matchView(getMatch(params.id), me));

  route('POST', '/matches/:id/dispute', 'user', ({ params, body, me }) => {
    const m = matchView(getMatch(params.id), me);
    if (m.dispute) no(409, 'A problem is already open. We are looking into it.');
    db.insert('disputes', { id: uuid(), match_id: m.id, raised_by: me.id, text: text(body, 'text', 'What went wrong', { min: 5, max: 1000 }), created_date: now() });
    notify(admins(), 'review', `A problem was reported on ${getRequest(m.request_id).reference}.`, '/admin/disputes');
    return matchView(getMatch(m.id), me);
  });

  /** Checked transport partners who serve either end of this delivery. */
  route('GET', '/matches/:id/transporters', 'user', ({ params, me }) => {
    const m = matchView(getMatch(params.id), me);
    if (m.side === 'recipient') no(403, 'You cannot do that on this match.');
    return db.all('SELECT id, name, phone, vehicle, regions FROM transporters WHERE active = 1 ORDER BY name')
      .filter((t) => [m.equipment.region, m.request.region].some((r) => JSON.parse(t.regions).includes(r)))
      .map(({ id, name, phone, vehicle }) => ({ id, name, phone, vehicle }));
  });
  route('POST', '/matches/:id/transport-help', 'user', ({ params, me }) => {
    const m = matchView(getMatch(params.id), me);
    if (m.status !== 'prepared' || m.side === 'admin') no(409, 'Transport can be arranged once the item has passed its safety check.');
    if (!m.transport_help) {
      db.run('UPDATE matches SET transport_help = 1 WHERE id = ?', m.id);
      notify(admins(), 'delivery', `Transport help needed: ${m.request.type_name}, ${m.equipment.town} to ${m.request.town}.`, '/admin/matches');
    }
    return matchView(getMatch(m.id), me);
  });

  route('POST', '/matches/:id/:move', 'user', ({ params, body, me }) => {
    const move = Object.hasOwn(MOVES, params.move) ? MOVES[params.move] : no(404, 'Not found.');
    const { m, e, r } = db.tx(() => {
      const current = matchView(getMatch(params.id), me);
      if (!move.by.includes(current.side)) no(403, 'You cannot do that on this match.');
      if (!move.from.includes(current.status)) no(409, 'This has changed since you opened it. Please refresh.');
      const set = { status: move.to, updated_date: now() };
      if (params.move === 'approve' && !isClinician(me.id)) no(403, 'Only a registered health professional on the team can confirm suitability.');
      if (params.move === 'approve') set.suitability_note = text(body, 'note', 'Suitability note', { min: 5, max: 1000 });
      if (params.move === 'prepare') {
        const list = SAFETY_CHECKS[current.equipment.category_id];
        if (!Array.isArray(body?.checks) || !list.every((c) => body.checks.includes(c))) no(400, 'Every safety check must pass before delivery.');
        set.safety_note = `All ${list.length} checks passed. ${text(body, 'note', 'Safety check note', { min: 5, max: 1000 })}`;
      }
      if (params.move === 'cancel') set.cancel_reason = text(body, 'note', 'Reason', { min: 3, max: 500 });
      if (params.move === 'arrange') {
        const date = text(body, 'date', 'Date', { min: 1 });
        if (!isoDate(date) || date < now().slice(0, 10)) no(400, 'Choose today or a later date.');
        const cost = Number(body.cost_ghs || 0);
        if (!(cost >= 0 && cost <= 100000)) no(400, 'Enter the delivery cost in Ghana cedis.');
        const transporter_id = body.transporter_id
          ? db.get('SELECT id FROM transporters WHERE id = ? AND active = 1', String(body.transporter_id))?.id ?? no(400, 'Choose a transport partner from the list.') : null;
        set.transport_help = 0;
        db.run('DELETE FROM deliveries WHERE match_id = ?', current.id);
        db.insert('deliveries', {
          match_id: current.id, method: choice(body, 'method', 'delivery or collection', ['delivery', 'collection']), date,
          place: text(body, 'place', 'Place', { min: 3, max: 200 }), cost_ghs: Math.round(cost * 100) / 100,
          note: text(body, 'delivery_note', 'Note', { max: 500 }), transporter_id,
        });
      }
      const keys = Object.keys(set);
      db.run(`UPDATE matches SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...Object.values(set), current.id);
      const request = getRequest(current.request_id);
      const equipment = getEquipment(current.equipment_id);
      if (params.move === 'receive') {
        const done = db.get("SELECT SUM(quantity) AS n FROM matches WHERE request_id = ? AND status = 'completed'", request.id).n;
        if (done >= request.quantity) db.run("UPDATE requests SET status = 'fulfilled' WHERE id = ?", request.id);
        if (request.facility_id) {
          db.run(
            `INSERT INTO inventory VALUES (?, ?, ?, ?)
             ON CONFLICT (facility_id, type_id) DO UPDATE SET quantity = quantity + excluded.quantity, updated_date = excluded.updated_date`,
            request.facility_id, request.type_id, current.quantity, now());
        }
      }
      if (me.role === 'admin') record(me, 'match', current.id, params.move, body?.note ?? '');
      return { m: getMatch(current.id), e: equipment, r: request };
    });

    const item = e.type_name.toLowerCase();
    const donorLink = `/donations/${e.id}`;
    const recipientLink = `/requests/${r.id}`;
    const tell = {
      accept: () => offered(m, e, r),
      approve: () => {
        notify(e.donor_id, 'approval', `Your ${e.title} is a suitable match. You can now message the recipient. Next, we arrange a safety check.`, donorLink);
        notify(recipientSide(r), 'approval', `Good news. The ${item} for ${r.reference} is a suitable match.`, recipientLink);
      },
      prepare: () => {
        notify(e.donor_id, 'approval', `Your ${e.title} passed its safety check. Please arrange delivery or collection.`, donorLink);
        notify(recipientSide(r), 'delivery', `The ${item} for ${r.reference} has been checked and is ready. Delivery is next.`, recipientLink);
      },
      arrange: () => notify([...recipientSide(r), e.donor_id].filter((id) => id !== me.id), 'delivery', `Delivery details for the ${item} (${r.reference}) are ready to see.`, me.id === e.donor_id ? recipientLink : donorLink),
      deliver: () => notify(recipientSide(r), 'delivery', `The ${item} for ${r.reference} is marked as delivered. Please confirm that you have it.`, recipientLink),
      receive: () => {
        notify(e.donor_id, 'delivery', `Your ${e.title} was received. Thank you for helping someone recover.`, donorLink);
        notify(admins(), 'delivery', `${r.reference} was received.`, '/admin/matches');
      },
      cancel: () => {
        if (me.id !== e.donor_id) notify(e.donor_id, 'match', `The match for your ${e.title} was cancelled. It is available again.`, donorLink);
        notify(recipientSide(r).filter((id) => id !== me.id), 'match', `The match for ${r.reference} was cancelled. We will keep looking.`, recipientLink);
      },
    };
    if (params.move === 'arrange' && me.role === 'admin') {
      notify(recipientSide(r), 'delivery', `Delivery details for the ${item} (${r.reference}) are ready to see.`, recipientLink);
      notify(e.donor_id, 'delivery', `Delivery details for your ${e.title} are ready to see.`, donorLink);
    } else tell[params.move]();
    return matchView(m, me);
  });

  // ----- messages -----

  function openThread(thread, me) {
    const [kind, id] = String(thread).split(':');
    if (kind === 'support') {
      const user = findUser(db, id);
      if (!user || (me.id !== id && me.role !== 'admin')) no(404, 'This conversation no longer exists.');
      return { thread, title: me.role === 'admin' ? user.full_name : 'NeuroBridge team', about: me.role === 'admin' ? user.org_name || user.facility_name || user.email : 'Questions and help', open: true, others: me.role === 'admin' ? [id] : admins() };
    }
    if (kind !== 'match') no(404, 'This conversation no longer exists.');
    const m = matchView(getMatch(id), me);
    const e = getEquipment(m.equipment_id);
    const r = getRequest(m.request_id);
    return {
      thread, about: `${e.title}, ${r.town}`, open: m.can_message, match: m,
      title: m.side === 'donor' ? recipientLabel(r) : m.side === 'recipient' ? donorLabel(e) : `${donorLabel(e)} and ${recipientLabel(r)}`,
      others: [e.donor_id, ...recipientSide(r)].filter((x) => x !== me.id),
    };
  }
  const threadSummary = (t, me) => {
    const last = db.get('SELECT * FROM messages WHERE thread = ? ORDER BY created_date DESC LIMIT 1', t.thread);
    const read = db.get('SELECT read_date FROM thread_reads WHERE thread = ? AND user_id = ?', t.thread, me.id)?.read_date ?? '';
    const unread = db.get('SELECT COUNT(*) AS n FROM messages WHERE thread = ? AND sender_id <> ? AND created_date > ?', t.thread, me.id, read).n;
    return { thread: t.thread, title: t.title, about: t.about, open: t.open, last: last ? { body: last.body, created_date: last.created_date } : null, unread };
  };

  route('GET', '/threads', 'user', ({ me }) => {
    let ids;
    if (me.role === 'admin') {
      ids = db.all('SELECT thread FROM messages GROUP BY thread ORDER BY MAX(created_date) DESC LIMIT 200').map((t) => t.thread);
    } else {
      const requests = facilityOf(me)
        ? db.all('SELECT id FROM requests WHERE facility_id = ?', facilityOf(me))
        : db.all('SELECT id FROM requests WHERE facility_id IS NULL AND (requester_id = ? OR requester_id IN (SELECT patient_id FROM caregiver_links WHERE caregiver_id = ?))', me.id, me.id);
      const mine = new Set(requests.map((r) => r.id));
      ids = db.all(
        `SELECT m.id, m.request_id, e.donor_id FROM matches m JOIN equipment e ON e.id = m.equipment_id
         WHERE m.status IN ('approved','prepared','arranged','delivered','completed') ORDER BY m.updated_date DESC`)
        .filter((m) => m.donor_id === me.id || mine.has(m.request_id)).map((m) => `match:${m.id}`);
      ids.unshift(`support:${me.id}`);
    }
    return ids.map((id) => threadSummary(openThread(id, me), me));
  });
  route('GET', '/threads/:id', 'user', ({ params, me }) => {
    const t = openThread(params.id, me);
    db.run('INSERT INTO thread_reads VALUES (?, ?, ?) ON CONFLICT (thread, user_id) DO UPDATE SET read_date = excluded.read_date', t.thread, me.id, now());
    const messages = db.all(
      `SELECT * FROM (SELECT m.*, u.role FROM messages m JOIN users u ON u.id = m.sender_id WHERE thread = ? ORDER BY m.created_date DESC LIMIT 200)
       ORDER BY created_date`, t.thread);
    return {
      thread: t.thread, title: t.title, about: t.about, open: t.open,
      messages: messages.map((m) => ({ id: m.id, body: m.body, created_date: m.created_date, mine: m.sender_id === me.id, team: m.role === 'admin' })),
    };
  });
  route('POST', '/threads/:id', 'user', ({ params, body, me }) => {
    const t = openThread(params.id, me);
    if (!t.open) no(409, 'This conversation is closed.');
    db.insert('messages', { id: uuid(), thread: t.thread, sender_id: me.id, body: text(body, 'body', 'Message', { min: 1, max: 2000 }), created_date: now() });
    const link = `/messages/${t.thread}`;
    for (const id of t.others) { // one unread alert per conversation is enough
      if (!db.get("SELECT 1 AS x FROM notifications WHERE user_id = ? AND link = ? AND read = 0", id, link)) {
        notify(id, 'message', me.role === 'admin' ? 'New message from the NeuroBridge team.' : 'You have a new message.', link);
      }
    }
    return { ok: true };
  });

  route('GET', '/notifications', 'user', ({ me }) => ({
    items: db.all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_date DESC LIMIT 100', me.id),
    unread: db.get('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read = 0', me.id).n,
  }));
  route('POST', '/notifications/read', 'user', ({ me }) => {
    db.run('UPDATE notifications SET read = 1 WHERE user_id = ?', me.id);
    return { ok: true };
  });

  // ----- caregivers -----

  route('GET', '/caregivers', 'recipient', ({ me }) => ({
    caregivers: db.all('SELECT l.id, p.full_name FROM caregiver_links l JOIN profiles p ON p.user_id = l.caregiver_id WHERE l.patient_id = ?', me.id),
    patients: db.all('SELECT l.id, l.patient_id, p.full_name FROM caregiver_links l JOIN profiles p ON p.user_id = l.patient_id WHERE l.caregiver_id = ?', me.id),
    invite: db.get('SELECT code, expires_date FROM caregiver_links WHERE patient_id = ? AND caregiver_id IS NULL AND expires_date > ?', me.id, now()) ?? null,
  }));
  route('POST', '/caregivers/invite', 'recipient', ({ me }) => {
    if (isFacilityAccount(me)) no(403, 'Caregiver access is for patient accounts.');
    db.run('DELETE FROM caregiver_links WHERE patient_id = ? AND caregiver_id IS NULL', me.id);
    const invite = { code: code(8), expires_date: new Date(Date.now() + 3 * 86400e3).toISOString() };
    db.insert('caregiver_links', { id: uuid(), patient_id: me.id, ...invite, created_date: now() });
    return invite;
  });
  route('POST', '/caregivers/join', 'recipient', ({ body, me }) => {
    if (isFacilityAccount(me)) no(403, 'Caregiver access is for patient accounts.');
    const given = text(body, 'code', 'Code', { min: 1, max: 20 }).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const link = db.get('SELECT * FROM caregiver_links WHERE code = ? AND caregiver_id IS NULL AND expires_date > ?', given, now());
    if (!link || link.patient_id === me.id) no(400, 'That code is not right, or it has expired. Ask for a new one.');
    if (caresFor(me.id, link.patient_id)) no(409, 'You already have access to this person\'s account.');
    db.run('UPDATE caregiver_links SET caregiver_id = ?, code = NULL, expires_date = NULL WHERE id = ?', me.id, link.id);
    notify(link.patient_id, 'account', `${me.full_name} can now help you on NeuroBridge. If you do not know this person, remove their access.`, '/caregivers');
    return { ok: true };
  });
  route('DELETE', '/caregivers/:id', 'recipient', ({ params, me }) => {
    db.run('DELETE FROM caregiver_links WHERE id = ? AND (patient_id = ? OR caregiver_id = ?)', params.id, me.id, me.id);
    return { ok: true };
  });

  // ----- facility portal -----

  route('GET', '/facility/inventory', 'facility', ({ me }) =>
    db.all(
      `SELECT i.type_id, i.quantity, i.updated_date, t.name AS type_name, c.name AS category_name FROM inventory i
       JOIN equipment_types t ON t.id = i.type_id JOIN categories c ON c.id = t.category_id
       WHERE facility_id = ? ORDER BY t.position`, facilityOf(me)));
  route('POST', '/facility/inventory', 'facility', ({ body, me }) => {
    db.run(
      'INSERT INTO inventory VALUES (?, ?, ?, ?) ON CONFLICT (facility_id, type_id) DO UPDATE SET quantity = excluded.quantity, updated_date = excluded.updated_date',
      facilityOf(me), getType(body?.type_id).id, whole(body, 'quantity', 'Quantity', 0, 10000), now());
    return { ok: true };
  });
  route('PATCH', '/facility', 'facility', ({ body, me }) => {
    const website = text(body, 'website', 'Website', { max: 200 });
    if (website && !/^https?:\/\//.test(website)) no(400, 'The website should start with https://');
    db.run('UPDATE facilities SET phone = ?, email = ?, website = ?, summary = ? WHERE id = ?',
      text(body, 'phone', 'Phone', { max: 60 }), text(body, 'email', 'Email', { max: 200 }), website,
      text(body, 'summary', 'Rehabilitation services', { max: 200 }), facilityOf(me));
    if (body.photo !== undefined) setFacilityPhoto(facilityOf(me), body.photo);
    return facilityView(db.get('SELECT * FROM facilities WHERE id = ?', facilityOf(me)));
  });
  route('GET', '/documents', 'user', ({ me }) =>
    db.all('SELECT id, name, purpose, created_date FROM documents WHERE owner_id = ? ORDER BY created_date DESC', me.id));

  // ----- overview numbers -----

  route('GET', '/overview', 'user', ({ me }) => {
    const n = (sql, ...p) => db.get(sql, ...p).n;
    if (me.role === 'donor') {
      return {
        donations: n("SELECT COUNT(*) AS n FROM equipment WHERE donor_id = ? AND status <> 'withdrawn'", me.id),
        available: n(`SELECT COALESCE(SUM(available), 0) AS n FROM (${EQUIPMENT} WHERE e.donor_id = ? AND e.status = 'approved')`, me.id),
        completed: n("SELECT COUNT(*) AS n FROM matches m JOIN equipment e ON e.id = m.equipment_id WHERE e.donor_id = ? AND m.status = 'completed'", me.id),
        supported: n("SELECT COUNT(DISTINCT COALESCE(r.facility_id, r.requester_id || r.patient_name)) AS n FROM matches m JOIN equipment e ON e.id = m.equipment_id JOIN requests r ON r.id = m.request_id WHERE e.donor_id = ? AND m.status = 'completed'", me.id),
      };
    }
    const f = facilityOf(me);
    if (f) {
      const matches = (status) => n(`SELECT COUNT(*) AS n FROM matches m JOIN requests r ON r.id = m.request_id WHERE r.facility_id = ? AND m.status IN (${status})`, f);
      return {
        requests: n('SELECT COUNT(*) AS n FROM requests WHERE facility_id = ?', f),
        outstanding: n("SELECT COUNT(*) AS n FROM requests WHERE facility_id = ? AND status IN ('submitted','verified')", f),
        received: matches("'completed'"), pending: matches("'prepared','arranged','delivered'"),
        inventory: n('SELECT COALESCE(SUM(quantity), 0) AS n FROM inventory WHERE facility_id = ?', f),
      };
    }
    return {};
  });

  // ----- administration -----

  route('GET', '/admin/overview', 'admin', () => {
    const n = (sql) => db.get(sql).n;
    return {
      users: n("SELECT COUNT(*) AS n FROM users WHERE role <> 'admin'"),
      donors: n("SELECT COUNT(*) AS n FROM users WHERE role = 'donor'"),
      recipients: n("SELECT COUNT(*) AS n FROM users WHERE role = 'recipient'"),
      hospitals: n('SELECT COUNT(*) AS n FROM facilities WHERE participating = 1'),
      donated: n("SELECT COALESCE(SUM(quantity), 0) AS n FROM matches WHERE status = 'completed'"),
      outstanding: n(`SELECT COALESCE(SUM(remaining), 0) AS n FROM (${REQUEST} WHERE ${OPEN_REQUEST})`),
      matches: n(`SELECT COUNT(*) AS n FROM matches WHERE status IN ('approved','prepared','arranged','delivered','completed')`),
      queue: {
        accounts: n("SELECT COUNT(*) AS n FROM users WHERE verification = 'pending' AND role <> 'admin' AND suspended = 0"),
        requests: n("SELECT COUNT(*) AS n FROM requests WHERE status = 'submitted'"),
        equipment: n("SELECT COUNT(*) AS n FROM equipment WHERE status IN ('submitted','under_review')"),
        matches: n("SELECT COUNT(*) AS n FROM matches WHERE status IN ('offered','approved')"),
        disputes: n("SELECT COUNT(*) AS n FROM disputes WHERE status = 'open'"),
      },
      byRegion: db.all("SELECT region, SUM(quantity) AS items FROM equipment WHERE status IN ('approved') GROUP BY region ORDER BY items DESC, region"),
      byCategory: db.all(
        `SELECT c.name, (SELECT COALESCE(SUM(remaining), 0) FROM (${REQUEST} WHERE ${OPEN_REQUEST}) q WHERE q.category_id = c.id) AS needed,
           (SELECT COALESCE(SUM(available), 0) FROM (${EQUIPMENT} WHERE ${OPEN_EQUIPMENT}) q WHERE q.category_id = c.id) AS available
         FROM categories c ORDER BY c.position`),
    };
  });
  route('GET', '/admin/users', 'admin', () =>
    db.all(
      `SELECT u.id, u.email, u.email_verified, u.role, u.account_type, u.verification, u.suspended, u.facility_id, u.created_date, p.full_name, p.phone,
         p.region, p.town, p.org_name, p.department, p.position, p.official_contact, f.name AS facility_name
       FROM users u JOIN profiles p ON p.user_id = u.id LEFT JOIN facilities f ON f.id = u.facility_id ORDER BY u.created_date DESC LIMIT 500`)
      .map((u) => ({ ...u, documents: db.all("SELECT id, name FROM documents WHERE owner_id = ? AND purpose = 'verification'", u.id) })));

  route('POST', '/admin/users/:id', 'admin', ({ params, body, me }) => {
    const user = findUser(db, params.id) ?? no(404, 'This account no longer exists.');
    if (user.id === me.id) no(400, 'You cannot change your own access.');
    const decision = choice(body, 'decision', 'a decision', ['verified', 'rejected', 'suspend', 'restore']);
    const note = text(body, 'note', 'Note', { max: 500 });
    if (decision === 'verified') {
      if (!user.email_verified) no(409, 'They have not confirmed their email address yet.');
      if (user.facility_id && db.get('SELECT stage FROM partnerships WHERE facility_id = ?', user.facility_id)?.stage !== 'agreed') {
        no(409, `Record the agreement with ${user.facility_name} first, under Hospital agreements.`);
      }
    }
    db.tx(() => {
      if (decision === 'suspend' || decision === 'restore') {
        db.run('UPDATE users SET suspended = ? WHERE id = ?', decision === 'suspend' ? 1 : 0, user.id);
        if (decision === 'suspend') db.run('DELETE FROM sessions WHERE user_id = ?', user.id);
      } else {
        db.run('UPDATE users SET verification = ? WHERE id = ?', decision, user.id);
      }
      if (user.facility_id) {
        const active = db.get("SELECT 1 AS x FROM users WHERE facility_id = ? AND verification = 'verified' AND suspended = 0", user.facility_id) ? 1 : 0;
        db.run('UPDATE facilities SET participating = ?, listed = MAX(listed, ?) WHERE id = ?', active, active, user.facility_id);
      }
      record(me, 'account', user.id, decision, note);
    });
    if (decision === 'verified') notify(user.id, 'approval', user.facility_name ? `${user.facility_name} is verified. You can now ask for equipment.` : 'Your account is verified. Thank you.', '/');
    if (decision === 'rejected') notify(user.id, 'approval', `We could not verify your account yet.${note ? ` ${note}` : ''} Message us if you need help.`, `/messages/support:${user.id}`);
    return { ok: true };
  });

  route('GET', '/admin/requests', 'admin', ({ me }) =>
    db.all(`${REQUEST} ORDER BY r.status <> 'submitted', r.created_date DESC LIMIT 300`).map((r) => ({
      ...requestView(r, me),
      suggested_summary: `${r.type_name} needed ${r.facility_name ? `by ${r.facility_name}` : `for ${r.at_home ? 'a stroke survivor recovering at home' : 'a stroke survivor'}`} in ${r.town}.`,
      suggestions: r.status === 'verified' && r.remaining > 0 ? equipmentFor(r).length : 0,
    })));
  route('POST', '/admin/requests/:id', 'admin', ({ params, body, me }) => {
    const r = getRequest(params.id);
    if (r.status !== 'submitted') no(409, 'This request has already been reviewed.');
    const decision = choice(body, 'decision', 'a decision', ['verified', 'rejected']);
    const note = text(body, 'note', 'Reason', { min: decision === 'rejected' ? 5 : 0, max: 500 });
    const summary = decision === 'verified' ? text(body, 'public_summary', 'Text for donors', { min: 10, max: 300 }) : '';
    db.tx(() => {
      db.run('UPDATE requests SET status = ?, public_summary = ?, review_note = ? WHERE id = ?', decision, summary, note, r.id);
      record(me, 'request', r.id, decision, note);
    });
    if (decision === 'rejected') {
      notify(recipientSide(r), 'approval', `We could not accept request ${r.reference}. ${note}`, `/requests/${r.id}`);
    } else {
      const found = equipmentFor(getRequest(r.id));
      notify(recipientSide(r), 'approval', `Request ${r.reference} is verified.${found.length ? ' Equipment may already be available.' : ' We will tell you when a donor is found.'}`, `/requests/${r.id}`);
      if (found.length) notify([...new Set(found.map((e) => e.donor_id))], 'match', `Someone in ${r.town} needs a ${r.type_name.toLowerCase()} like the one you are donating.`, `/donations/${found[0].id}`);
    }
    return { ok: true };
  });

  route('GET', '/admin/equipment', 'admin', ({ me }) =>
    db.all(`${EQUIPMENT} ORDER BY e.status NOT IN ('submitted','under_review'), e.created_date DESC LIMIT 300`).map((e) => equipmentView(e, me)));
  route('POST', '/admin/equipment/:id', 'admin', ({ params, body, me }) => {
    const e = getEquipment(params.id);
    if (!['submitted', 'under_review'].includes(e.status)) no(409, 'This donation has already been reviewed.');
    const decision = choice(body, 'decision', 'a decision', ['under_review', 'approved', 'rejected']);
    const note = text(body, 'note', 'Reason', { min: decision === 'rejected' ? 5 : 0, max: 500 });
    if (decision === 'approved' && e.donor_verification !== 'verified') no(409, 'Verify the donor\'s account first.');
    db.tx(() => {
      db.run('UPDATE equipment SET status = ?, review_note = ? WHERE id = ?', decision, note, e.id);
      record(me, 'equipment', e.id, decision, note);
    });
    const link = `/donations/${e.id}`;
    if (decision === 'under_review') notify(e.donor_id, 'approval', `We are reviewing your ${e.title}.`, link);
    if (decision === 'rejected') notify(e.donor_id, 'approval', `We could not accept your ${e.title}. ${note}`, link);
    if (decision === 'approved') {
      const ready = getEquipment(e.id);
      // The donor chose a patient or facility when donating: offer it to them now, if still open.
      const best = requestsFor(ready);
      const target = e.for_request_id
        ? best.find((r) => r.id === e.for_request_id) ?? db.get(`${REQUEST} WHERE r.id = ? AND ${OPEN_REQUEST}`, e.for_request_id)
        : e.for_facility_id && best.find((r) => r.facility_id === e.for_facility_id);
      if (target) {
        const m = createMatch(ready, getRequest(target.id), 'offered');
        notify(e.donor_id, 'approval', `Your ${e.title} was approved and offered to ${recipientLabel(target)}.`, link);
        offered(m, ready, target);
      } else {
        notify(e.donor_id, 'approval', `Your ${e.title} was approved.${best.length ? ` ${best.length === 1 ? 'One request matches' : `${best.length} requests match`} it.` : ' We will tell you when someone needs it.'}`, link);
        best.forEach((r) => notify(recipientSide(r), 'match', `A ${r.type_name.toLowerCase()} may be available for request ${r.reference}.`, `/requests/${r.id}`));
      }
    }
    return { ok: true };
  });

  route('GET', '/admin/matches', 'admin', ({ me }) =>
    db.all('SELECT * FROM matches ORDER BY updated_date DESC LIMIT 200').map((m) => matchView(m, me)));
  route('GET', '/admin/disputes', 'admin', ({ me }) =>
    db.all("SELECT d.*, p.full_name AS raised_by_name FROM disputes d JOIN profiles p ON p.user_id = d.raised_by ORDER BY d.status, d.created_date DESC")
      .map((d) => ({ ...d, match: matchView(getMatch(d.match_id), me) })));
  route('POST', '/admin/disputes/:id', 'admin', ({ params, body, me }) => {
    const d = db.get("SELECT * FROM disputes WHERE id = ? AND status = 'open'", params.id) ?? no(404, 'This problem is already resolved.');
    const resolution = text(body, 'resolution', 'What was decided', { min: 5, max: 1000 });
    db.run("UPDATE disputes SET status = 'resolved', resolution = ? WHERE id = ?", resolution, d.id);
    record(me, 'dispute', d.id, 'resolved', resolution);
    notify(d.raised_by, 'account', `The problem you reported was resolved: ${resolution}`, `/messages/support:${d.raised_by}`);
    return { ok: true };
  });

  route('GET', '/admin/types', 'admin', () => db.all('SELECT * FROM equipment_types ORDER BY position'));
  route('POST', '/admin/types', 'admin', ({ body, me }) => {
    const row = {
      name: text(body, 'name', 'Name', { min: 3, max: 80 }), description: text(body, 'description', 'Description', { min: 10, max: 300 }),
      category_id: choice(body, 'category_id', 'a category', db.all('SELECT id FROM categories').map((c) => c.id)),
      needs_fitting: body.needs_fitting ? 1 : 0,
    };
    const id = `${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${code(4).toLowerCase()}`;
    db.insert('equipment_types', { id, ...row, position: db.get('SELECT MAX(position) + 1 AS n FROM equipment_types').n });
    record(me, 'catalogue', id, 'added');
    return { id };
  });
  route('POST', '/admin/types/:id', 'admin', ({ params, body, me }) => {
    if (!db.run('UPDATE equipment_types SET active = ? WHERE id = ?', body?.active ? 1 : 0, params.id).changes) no(404, 'Not found.');
    record(me, 'catalogue', params.id, body?.active ? 'shown' : 'hidden');
    return { ok: true };
  });
  route('POST', '/admin/facilities', 'admin', ({ body, me }) => {
    const source = text(body, 'source', 'Source', { min: 8, max: 300 });
    if (!/^https?:\/\//.test(source)) no(400, 'Give the web address where you confirmed this.');
    const f = db.insert('facilities', {
      id: uuid(), name: text(body, 'name', 'Name', { min: 3, max: 120 }), type: choice(body, 'type', 'a type', FACILITY_TYPES),
      region: choice(body, 'region', 'a region', REGIONS), town: text(body, 'town', 'Town', { min: 2, max: 80 }),
      summary: text(body, 'summary', 'Services', { min: 3, max: 200 }), listed: 1,
      facts: JSON.stringify([['Services', text(body, 'summary', 'Services', { min: 3, max: 200 }), source, 1]]), created_date: now(),
    });
    record(me, 'facility', f.id, 'added');
    return { id: f.id };
  });
  route('GET', '/admin/activity', 'admin', () =>
    db.all('SELECT v.*, p.full_name AS admin_name FROM verification_records v JOIN profiles p ON p.user_id = v.admin_id ORDER BY v.created_date DESC LIMIT 200'));
  route('POST', '/admin/notify', 'admin', ({ body, me }) => {
    const audience = choice(body, 'audience', 'who should get this', ['all', 'donors', 'recipients', 'facilities']);
    const message = text(body, 'text', 'Message', { min: 5, max: 500 });
    const where = { all: "role <> 'admin'", donors: "role = 'donor'", recipients: "role = 'recipient'", facilities: 'facility_id IS NOT NULL' }[audience];
    const ids = db.all(`SELECT id FROM users WHERE ${where} AND suspended = 0`).map((u) => u.id);
    notify(ids, 'account', message, '/notifications');
    record(me, 'announcement', audience, 'sent', message);
    return { sent: ids.length };
  });

  // ----- own account -----

  route('PATCH', '/me', 'user', ({ body, me }) => {
    db.run('UPDATE profiles SET full_name = ?, phone = ?, region = ?, town = ?, email_updates = ? WHERE user_id = ?',
      text(body, 'full_name', 'Full name', { min: 2, max: 100 }), text(body, 'phone', 'Phone number', { min: 7, max: 30 }),
      text(body, 'region', 'Region', { min: 2, max: 60 }), text(body, 'town', 'Town', { min: 2, max: 80 }),
      body.email_updates ? 1 : 0, me.id);
    return findUser(db, me.id);
  });
  route('GET', '/me/export', 'user', ({ me }) => ({
    exported: now(), account: me,
    donations: db.all('SELECT * FROM equipment WHERE donor_id = ?', me.id),
    requests: db.all('SELECT * FROM requests WHERE requester_id = ?', me.id),
    messages: db.all('SELECT thread, body, created_date FROM messages WHERE sender_id = ?', me.id),
    documents: db.all('SELECT name, purpose, created_date FROM documents WHERE owner_id = ?', me.id),
    notifications: db.all('SELECT text, created_date FROM notifications WHERE user_id = ?', me.id),
  }));

  /** Erases a person but keeps the anonymous record that equipment changed hands. Returns private files to delete. */
  function eraseUser(me) {
    if (me.role === 'admin') no(400, 'An administrator account cannot be deleted here.');
    const files = db.all('SELECT file FROM documents WHERE owner_id = ?', me.id).map((d) => d.file);
    const photos = db.all('SELECT photos FROM equipment WHERE donor_id = ?', me.id).flatMap((e) => JSON.parse(e.photos));
    const told = [];
    db.tx(() => {
      const open = db.all(
        `SELECT m.id, m.equipment_id, m.request_id, e.donor_id, e.title FROM matches m
         JOIN equipment e ON e.id = m.equipment_id JOIN requests r ON r.id = m.request_id
         WHERE m.status NOT IN ('completed','cancelled') AND (e.donor_id = ? OR (r.requester_id = ? AND r.facility_id IS NULL))`, me.id, me.id);
      for (const m of open) {
        db.run("UPDATE matches SET status = 'cancelled', cancel_reason = 'Account closed', updated_date = ? WHERE id = ?", now(), m.id);
        const r = getRequest(m.request_id);
        if (m.donor_id === me.id) told.push([recipientSide(r), 'match', `The match for ${r.reference} was cancelled. We will keep looking.`, `/requests/${r.id}`]);
        else told.push([m.donor_id, 'match', `The match for your ${m.title} was cancelled. It is available again.`, `/donations/${m.equipment_id}`]);
      }
      db.run("UPDATE equipment SET status = CASE WHEN status IN ('rejected') THEN status ELSE 'withdrawn' END, photos = '[]', description = '', share_name = 0 WHERE donor_id = ?", me.id);
      db.run("UPDATE requests SET status = CASE WHEN status IN ('submitted','verified') THEN 'cancelled' ELSE status END, patient_name = '', reason = '', document_id = NULL, public_summary = '' WHERE requester_id = ? AND facility_id IS NULL", me.id);
      for (const table of ['sessions', 'password_resets', 'email_tokens', 'notifications', 'thread_reads']) db.run(`DELETE FROM ${table} WHERE user_id = ?`, me.id);
      db.run("UPDATE messages SET body = 'Message removed' WHERE sender_id = ?", me.id);
      db.run('DELETE FROM documents WHERE owner_id = ?', me.id);
      db.run('DELETE FROM caregiver_links WHERE patient_id = ? OR caregiver_id = ?', me.id, me.id);
      db.run(`UPDATE profiles SET full_name = 'Former member', birth_date = '', region = '', town = '', phone = '', org_name = '',
        department = '', position = '', official_contact = '', email_updates = 0 WHERE user_id = ?`, me.id);
      db.run("UPDATE users SET email = ?, password_hash = 'closed', suspended = 1, facility_id = NULL WHERE id = ?", `closed-${me.id}`, me.id);
      if (me.facility_id && !db.get("SELECT 1 AS x FROM users WHERE facility_id = ? AND verification = 'verified' AND suspended = 0", me.facility_id)) {
        db.run('UPDATE facilities SET participating = 0 WHERE id = ?', me.facility_id);
      }
    });
    told.forEach((args) => notify(...args));
    onPhotosRemoved(photos);
    return files;
  }

  // ----- dispatch -----

  function handle({ method, path, query = {}, body = {}, me = null }) {
    for (const r of routes) {
      const match = r.method === method && r.pattern.exec(path);
      if (!match) continue;
      if (r.access !== 'public') {
        if (!me) no(401, 'Please sign in first.');
        const allowed = r.access === 'user' || r.access === me.role || (r.access === 'facility' && facilityOf(me));
        if (!allowed) no(403, r.access === 'facility' ? 'We are still checking your facility account.' : 'Your account does not have access to this.');
      }
      const params = Object.fromEntries(r.names.map((name, i) => [name, decodeURIComponent(match[i + 1])]));
      return r.fn({ params, query, body: body ?? {}, me });
    }
    return no(404, 'Not found.');
  }
  return { handle, notify, record, eraseUser };
}
