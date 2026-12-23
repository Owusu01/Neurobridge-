import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, CircleCheck, ClipboardList, Hourglass, Plus, Trash2, Truck } from 'lucide-react';
import { REQUEST_STEPS, URGENCY } from '@shared/options.js';
import { api, documentUrl } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { formatDate, midway } from '@/lib/format';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import MatchPanel from '@/components/MatchPanel';
import Steps from '@/components/Steps';
import { FacilityStatus, TextLink } from '@/components/cards';
import { Button, ButtonLink } from '@/components/ui/button';
import { DocumentPicker, Empty, Field, Loaded, Notice, PageHead, PlacePhotoPicker, Stats } from '@/components/ui/common';

const verified = (u) => u.verification === 'verified';
const inProgress = (list) => list.flatMap((r) => r.matches.filter((m) => !['asked', 'completed'].includes(m.status)).map((m) => ({ r, m })));

function Checking() {
  const { user } = useAuth();
  return (
    <div className="page-narrow">
      <PageHead title={user.facility_name}>{user.department}</PageHead>
      <Notice tone={user.verification === 'rejected' ? 'bad' : 'info'} title={user.verification === 'rejected' ? 'We could not verify your facility yet' : 'We are checking your facility'}>
        {user.verification === 'rejected' ? 'Please message our team, or add another document.' : 'We contact the hospital to confirm your role. A letter or staff ID helps us do this faster.'}
      </Notice>
      <Documents />
      <ButtonLink variant="outline" className="self-start" to={`/messages/support:${user.id}`}>Message our team</ButtonLink>
    </div>
  );
}
function Documents() {
  const state = useLoad(() => api.get('/documents'), []);
  return (
    <section className="card flex flex-col gap-4 p-6">
      <h2 className="heading">Verification documents</h2>
      <Loaded state={state}>{(docs) => docs.length > 0 && <ul className="divide-y divide-line">{docs.map((d) => <li key={d.id} className="flex flex-wrap justify-between gap-3 py-3"><a className="link break-all" href={documentUrl(d.id)} target="_blank" rel="noreferrer">{d.name}</a><span className="text-ink-soft">{formatDate(d.created_date)}</span></li>)}</ul>}</Loaded>
      <DocumentPicker purpose="verification" label="Add a letter, licence or staff ID" onAdded={state.reload} />
    </section>
  );
}

export function FacilityHome() {
  const { user } = useAuth();
  return verified(user) ? <Overview user={user} /> : <Checking />;
}
function Overview({ user }) {
  const state = useLoad(() => Promise.all([api.get('/overview'), api.get('/requests')]), []);
  return (
    <div className="page">
      <PageHead title={user.facility_name} action={<ButtonLink to="/request" size="lg"><Plus />Request equipment</ButtonLink>}>{user.department}. Welcome, {user.full_name}.</PageHead>
      <Loaded state={state} label="Loading overview">
        {([n, requests]) => {
          const active = inProgress(requests);
          const open = requests.filter((r) => ['submitted', 'verified'].includes(r.status) && r.remaining > 0);
          return (
            <>
              <Stats items={[{ label: 'Total requests', value: n.requests, icon: ClipboardList }, { label: 'Outstanding requests', value: n.outstanding, icon: Hourglass }, { label: 'Donations received', value: n.received, icon: CircleCheck }, { label: 'Items in inventory', value: n.inventory, icon: Boxes }, { label: 'Pending deliveries', value: n.pending, icon: Truck }]} />
              {active.length > 0 && <section><h2 className="heading mb-4">On the way</h2><div className="flex flex-col gap-5">{active.slice(0, 2).map(({ m }) => <div key={m.id} className="card p-6"><MatchPanel m={m} onChanged={state.reload} /></div>)}</div></section>}
              <section>
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3"><h2 className="heading">Equipment we still need</h2><TextLink to="/requests">All requests</TextLink></div>
                {open.length ? <NeedsTable rows={open} /> : <Empty title="Nothing outstanding" />}
              </section>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
const NeedsTable = ({ rows }) => (
  <div className="card overflow-x-auto">
    <table className="w-full text-left">
      <thead className="border-b border-line text-ink-soft"><tr>{['Equipment', 'Still needed', 'How soon', 'Status'].map((h, i) => <th key={h} className={`px-4 py-3 font-semibold sm:px-5 ${i === 2 ? 'max-sm:hidden' : ''}`}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">{rows.map((r) => <tr key={r.id}><td className="px-4 py-4 sm:px-5"><TextLink to={`/requests/${r.id}`}>{r.type_name}</TextLink></td><td className="px-4 py-4 sm:px-5">{r.remaining} of {r.quantity}</td><td className="px-4 py-4 max-sm:hidden sm:px-5">{URGENCY.find((u) => u.value === r.urgency).label}</td><td className="px-4 py-4 sm:px-5">{r.status === 'submitted' ? 'Being checked' : 'Open to donors'}</td></tr>)}</tbody>
    </table>
  </div>
);

let lineCount = 0;
export function FacilityRequestForm() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const state = useLoad(() => api.get('/catalogue'), []);
  const line = () => ({ key: `item-${(lineCount += 1)}`, type_id: '', quantity: 1, urgency: '', reason: '' });
  const [items, setItems] = useState(() => [line()]);
  if (!verified(user)) return <Checking />;
  const set = (key, patch) => setItems(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  const save = async (e) => {
    e.preventDefault();
    if (await run('save', () => api.post('/requests', { items: items.map((i) => ({ ...i, quantity: Number(i.quantity) })) }), 'Your list was sent for checking')) navigate('/requests');
  };
  return (
    <div className="page">
      <PageHead title="Request equipment">List everything {user.facility_name} needs. Each item is matched on its own.</PageHead>
      <Loaded state={state} label="Loading the catalogue">
        {({ types, categories }) => (
          <form onSubmit={save} className="flex flex-col gap-5">
            {items.map((it, n) => (
              <fieldset key={it.key} className="card grid gap-5 p-5 md:grid-cols-[2fr_7rem_1fr]">
                <legend className="sr-only">Item {n + 1}</legend>
                <div><label htmlFor={it.key} className="mb-1.5 block font-semibold">Equipment</label>
                  <select id={it.key} required className="input" value={it.type_id} onChange={(e) => set(it.key, { type_id: e.target.value })}><option value="">Choose one</option>{categories.map((c) => <optgroup key={c.id} label={c.name}>{types.filter((t) => t.category_id === c.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</optgroup>)}</select></div>
                <Field label="Quantity" type="number" min="1" max="200" required value={it.quantity} onChange={(e) => set(it.key, { quantity: e.target.value })} />
                <Field label="How soon" required options={URGENCY} value={it.urgency} onChange={(e) => set(it.key, { urgency: e.target.value })} />
                <Field label="Notes for reviewers" className="md:col-span-3" maxLength={2000} hint="Sizes or special needs. Please leave out patient details." value={it.reason} onChange={(e) => set(it.key, { reason: e.target.value })} />
                {items.length > 1 && <Button variant="quiet" size="sm" className="justify-self-start" onClick={() => setItems(items.filter((i) => i.key !== it.key))}><Trash2 />Remove item</Button>}
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-3">{items.length < 20 && <Button variant="outline" onClick={() => setItems([...items, line()])}><Plus />Add another item</Button>}<Button type="submit" disabled={Boolean(busy)}>Send {items.length === 1 ? 'request' : `${items.length} requests`}</Button></div>
          </form>
        )}
      </Loaded>
    </div>
  );
}

export function Incoming({ history = false }) {
  const state = useLoad(() => api.get('/requests'), []);
  return (
    <div className="page">
      <PageHead title={history ? 'Donation history' : 'Incoming donations'}>{history ? 'Everything your facility has received.' : 'Confirm each item once it arrives. We add it to your inventory.'}</PageHead>
      <Loaded state={state} label="Loading donations">
        {(all) => {
          const rows = history ? all.flatMap((r) => r.matches.filter((m) => m.status === 'completed').map((m) => ({ r, m }))) : inProgress(all);
          if (!rows.length) return <Empty title={history ? 'Nothing received yet' : 'Nothing on the way right now'} />;
          return history
            ? <ul className="card divide-y divide-line">{rows.map(({ r, m }) => <li key={m.id} className="flex flex-wrap justify-between gap-3 p-5"><span className="text-lg font-semibold">{r.type_name} × {m.quantity}</span><span className="text-ink-soft">Received {formatDate(m.updated_date)} from {midway(m.equipment.donor_label)}</span></li>)}</ul>
            : rows.map(({ r, m }) => <section key={m.id} className="card flex flex-col gap-6 p-6" aria-label={r.type_name}><h2 className="heading">{r.type_name} × {m.quantity}</h2><Steps steps={REQUEST_STEPS} current={{ offered: 2, approved: 2, prepared: 3 }[m.status] ?? 4} /><MatchPanel m={m} onChanged={state.reload} /></section>);
        }}
      </Loaded>
    </div>
  );
}

export function Inventory() {
  const { user } = useAuth();
  const { busy, run } = useAction();
  const state = useLoad(() => Promise.all([api.get('/facility/inventory'), api.get('/catalogue')]), []);
  const [add, setAdd] = useState({ type_id: '', quantity: 1 });
  if (!verified(user)) return <Checking />;
  const save = async (type_id, quantity) => { const ok = await run(type_id, () => api.post('/facility/inventory', { type_id, quantity: Number(quantity) }), 'Inventory updated'); if (ok) state.reload(); return ok; };
  return (
    <div className="page">
      <PageHead title="Inventory">What your department has now.</PageHead>
      <Loaded state={state} label="Loading inventory">
        {([rows, { types }]) => (
          <>
            {rows.length === 0 ? <Empty title="Nothing recorded yet" /> : (
              <ul className="card divide-y divide-line">{rows.map((i) => (
                <li key={i.type_id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                  <EquipmentPhoto typeId={i.type_id} name={i.type_name} className="h-16 w-16 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1 basis-40"><p className="text-lg leading-snug font-semibold">{i.type_name}</p><p className="text-ink-soft">Updated {formatDate(i.updated_date)}</p></div>
                  <form key={i.quantity} className="flex items-center gap-2" onSubmit={(e) => { e.preventDefault(); save(i.type_id, new FormData(e.target).get('q')); }}>
                    <input name="q" type="number" min="0" max="10000" required defaultValue={i.quantity} aria-label={`Quantity of ${i.type_name}`} className="input w-24" /><Button type="submit" size="sm" variant="outline" disabled={Boolean(busy)}>Update</Button>
                  </form>
                </li>
              ))}</ul>
            )}
            <form className="card grid items-end gap-4 p-5 sm:grid-cols-[1fr_8rem_auto]" onSubmit={async (e) => { e.preventDefault(); if (await save(add.type_id, add.quantity)) setAdd({ type_id: '', quantity: 1 }); }}>
              <Field label="Add equipment" required options={types.filter((t) => !rows.some((r) => r.type_id === t.id)).map((t) => ({ value: t.id, label: t.name }))} value={add.type_id} onChange={(e) => setAdd({ ...add, type_id: e.target.value })} />
              <Field label="Quantity" type="number" min="0" max="10000" required value={add.quantity} onChange={(e) => setAdd({ ...add, quantity: e.target.value })} />
              <Button type="submit" disabled={Boolean(busy)}>Add</Button>
            </form>
          </>
        )}
      </Loaded>
    </div>
  );
}

export function FacilityProfile() {
  const { user } = useAuth();
  const state = useLoad(() => api.get(`/facilities/${user.facility_id}`), [user.facility_id]);
  if (!verified(user)) return <Checking />;
  return <div className="page-narrow"><PageHead title="Facility and documents">What donors see in the directory.</PageHead><Loaded state={state} label="Loading facility">{(f) => <ProfileForm f={f} />}</Loaded><Documents /></div>;
}
function ProfileForm({ f: initial }) {
  const { busy, run } = useAction();
  const [f, setF] = useState(initial);
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <form className="card flex flex-col gap-5 p-6" onSubmit={(e) => { e.preventDefault(); run('save', () => api.patch('/facility', { phone: f.phone, email: f.email, website: f.website, summary: f.summary, photo: f.photo }), 'Saved'); }}>
      <h2 className="heading">{f.name}</h2><div><FacilityStatus f={f} /></div>
      <PlacePhotoPicker photo={f.photo} onChange={(photo) => setF({ ...f, photo })} />
      <Field label="Rehabilitation services" maxLength={200} {...bind('summary')} />
      <Field label="Public phone" type="tel" maxLength={60} {...bind('phone')} />
      <Field label="Public email" type="email" maxLength={200} {...bind('email')} />
      <Field label="Website" type="url" maxLength={200} placeholder="https://" {...bind('website')} />
      <Button type="submit" className="self-start" disabled={Boolean(busy)}>Save</Button>
    </form>
  );
}
