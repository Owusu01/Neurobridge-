import { useState } from 'react';
import { CircleCheck, CircleDashed } from 'lucide-react';
import { PARTNER_STAGES, PROFESSIONS, REGIONS, labelFor } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { formatDate, place, plural, today } from '@/lib/format';
import { TextLink } from '@/components/cards';
import FacilityPhoto from '@/components/FacilityPhoto';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Checkbox, Empty, Field, Loaded, Notice, PageHead, PlacePhotoPicker, Tabs } from '@/components/ui/common';
import { Dialog, confirm } from '@/components/ui/dialog';

/** A form in a dialog. `fields` is [[key, props]]. */
function FormDialog({ title, intro, fields, start = {}, action, onSave, onClose, children }) {
  const { busy, run } = useAction();
  const [v, setV] = useState(start);
  const submit = async (e) => { e.preventDefault(); if (await run('save', () => onSave(v), 'Saved')) onClose(true); };
  return (
    <Dialog title={title} onClose={() => onClose(false)}>
      <form className="flex flex-col gap-5" onSubmit={submit}>
        {intro && <p>{intro}</p>}
        {fields.map(([k, props]) => <Field key={k} {...props} value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />)}
        {children?.(v, setV)}
        <Button type="submit" disabled={Boolean(busy)}>{action}</Button>
      </form>
    </Dialog>
  );
}
const copy = (value) => navigator.clipboard.writeText(value).catch(() => { throw new Error('Copying is blocked here. Select the text and copy it.'); });

// ---------- hospital agreements ----------

const letter = (f, me) => `Dear ${f.contact_name || 'Sir or Madam'},

NeuroBridge: rehabilitation equipment for stroke survivors

I am writing to ask whether ${f.name} would like to take part in NeuroBridge.

NeuroBridge is a free service that connects donated rehabilitation equipment, such as wheelchairs, walking frames and splints, with stroke survivors and rehabilitation departments in Ghana. It takes no payments and gives no medical advice.

If you take part, your department could:
- list the equipment it needs, and receive donated items;
- see each item's safety check before it arrives;
- keep a simple record of what it has received.

We would ask you to:
- name one member of staff to manage the account;
- confirm the details we list about your services;
- sign a short agreement, which either side can end at any time.

We already list ${f.name} in our directory using public information, marked as "not yet a partner". Please tell us if anything there is wrong, or if you would prefer not to be listed.

May I call or visit to explain more?

Yours faithfully,
${me.full_name}
NeuroBridge
${me.phone}`;

export function Partners() {
  const { user: me } = useAuth();
  const state = useLoad(() => api.get('/admin/partners'), []);
  const { run } = useAction();
  const [tab, setTab] = useState('all');
  const [open, setOpen] = useState(null); // { kind, f }
  const close = (saved) => { setOpen(null); if (saved) state.reload(); };
  const f = open?.f;
  const groups = { all: () => true, todo: (x) => ['none', 'contacted', 'talking'].includes(x.stage), agreed: (x) => x.stage === 'agreed' };
  return (
    <div className="page">
      <PageHead title="Hospital agreements" action={<ButtonLink to="/hospitals" variant="outline">See the public directory</ButtonLink>}>A hospital becomes a partner only after it signs and its representative is verified.</PageHead>
      <Loaded state={state} label="Loading hospitals">
        {(all) => (
          <>
            <Tabs label="Show" value={tab} onChange={setTab} options={[['all', 'All'], ['todo', 'No agreement yet'], ['agreed', 'Agreed']].map(([value, l]) => ({ value, label: `${l} (${all.filter(groups[value]).length})` }))} />
            <ul className="grid items-start gap-5 xl:grid-cols-2">
              {all.filter(groups[tab]).map((x) => {
                const loose = x.facts.filter((q) => !q[4]).length;
                return (
                  <li key={x.id} className="card flex flex-col gap-4 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 gap-4"><FacilityPhoto f={x} small className="h-16 w-16 shrink-0 rounded-xl" /><div className="min-w-0"><h2 className="text-lg">{x.name}</h2><p className="text-ink-soft">{place(x)}</p></div></div><div className="flex flex-wrap gap-2">{Boolean(x.sample) && <Badge tone="amber">Sample</Badge>}<Badge tone={{ agreed: 'teal', declined: 'red', none: 'grey' }[x.stage] ?? 'blue'}>{labelFor(PARTNER_STAGES, x.stage)}</Badge></div></div>
                    {x.contact_name && <p>Contact: {[x.contact_name, x.contact_detail].filter(Boolean).join(', ')}</p>}
                    {x.note && <p className="break-words text-ink-soft">{x.note}{x.updated_date && ` (${formatDate(x.updated_date)})`}</p>}
                    {x.people.length > 0 && <p>Accounts: {x.people.map((p) => `${p.full_name}, ${p.position} (${{ verified: 'verified', pending: 'to check', rejected: 'not verified' }[p.verification]})`).join('; ')}</p>}
                    {!x.sample && x.facts.length > 0 && <p className={loose ? 'font-semibold text-amber-ink' : 'font-semibold text-teal'}>{loose ? `${plural(loose, 'detail')} not confirmed by the hospital` : 'All details confirmed by the hospital'}</p>}
                    <div className="mt-auto flex flex-wrap gap-2">
                      <Button size="sm" onClick={() => setOpen({ kind: 'stage', f: x })}>Update progress</Button>
                      {x.facts.length > 0 && <Button size="sm" variant="outline" onClick={() => setOpen({ kind: 'facts', f: x })}>Confirm details</Button>}
                      <Button size="sm" variant="quiet" onClick={() => setOpen({ kind: 'letter', f: x })}>Letter</Button>
                      <Button size="sm" variant="quiet" onClick={() => setOpen({ kind: 'photo', f: x })}>Photo</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Loaded>
      {open?.kind === 'stage' && (
        <FormDialog title={f.name} action="Save" start={{ stage: f.stage, contact_name: f.contact_name, contact_detail: f.contact_detail, note: f.note }} onClose={close}
          onSave={(v) => api.post(`/admin/partners/${f.id}`, v)}
          fields={[
            ['stage', { label: 'Where things stand', required: true, options: PARTNER_STAGES }],
            ['contact_name', { label: 'Who you are speaking to', maxLength: 120 }],
            ['contact_detail', { label: 'Their phone or email', maxLength: 200 }],
            ['note', { label: 'Notes', rows: 3, maxLength: 1000, hint: 'For a signed agreement: who signed, the date, and where the copy is kept.' }],
          ]}>
          {(v) => f.stage === 'agreed' && v.stage !== 'agreed' && <Notice tone="warn" title="This ends the partnership">The hospital's accounts lose access until there is a new agreement.</Notice>}
        </FormDialog>
      )}
      {open?.kind === 'facts' && <FactsForm f={f} onClose={close} />}
      {open?.kind === 'photo' && (
        <Dialog title={f.name} onClose={() => setOpen(null)}><PlacePhotoPicker photo={f.photo} onChange={async (photo) => { if (await run('photo', () => api.post(`/admin/partners/${f.id}/photo`, { photo }), photo ? 'Photo added' : 'Photo removed')) { setOpen({ kind: 'photo', f: { ...f, photo } }); state.reload(); } }} /></Dialog>
      )}
      {open?.kind === 'letter' && (
        <Dialog title="Letter to the hospital" onClose={() => setOpen(null)}>
          <div className="flex flex-col gap-5"><p>Copy it, check it and send it yourself. NeuroBridge does not send it for you.</p>
            <textarea readOnly aria-label="Letter" rows={14} className="input" value={letter(f, me)} />
            <Button onClick={() => run('copy', () => copy(letter(f, me)), 'Letter copied')}>Copy the letter</Button></div>
        </Dialog>
      )}
    </div>
  );
}
function FactsForm({ f, onClose }) {
  const start = { phone: f.phone, email: f.email, website: f.website, spoke_to: '', facts: f.facts.map(([, value]) => ({ value, confirmed: false })) };
  return (
    <FormDialog title={`Details of ${f.name}`} intro="Call the hospital and read each line to them. Tick only what they confirm." action="Save what they confirmed" start={start} onClose={onClose}
      onSave={(v) => api.post(`/admin/partners/${f.id}/facts`, v)}
      fields={[['spoke_to', { label: 'Who confirmed this?', required: true, minLength: 3, maxLength: 200, hint: 'Name and position. Not shown to the public.' }],
        ['phone', { label: 'Public phone', maxLength: 60 }], ['email', { label: 'Public email', maxLength: 200 }], ['website', { label: 'Website', type: 'url', maxLength: 200 }]]}>
      {(v, setV) => f.facts.map(([label, , , , on], i) => {
        const set = (change) => setV({ ...v, facts: v.facts.map((x, n) => (n === i ? { ...x, ...change } : x)) });
        return (
          <div key={label} className="flex flex-col gap-2 rounded-2xl bg-surface p-4">
            <Field label={label} rows={2} required maxLength={400} hint={on ? `Last confirmed ${formatDate(on)}` : undefined} value={v.facts[i].value} onChange={(e) => set({ value: e.target.value })} />
            <Checkbox label={`${label}: confirmed by the hospital`} checked={v.facts[i].confirmed} onChange={(e) => set({ confirmed: e.target.checked })} />
          </div>
        );
      })}
    </FormDialog>
  );
}

// ---------- team ----------

export function Team() {
  const { user: me } = useAuth();
  const state = useLoad(() => api.get('/admin/team'), []);
  const { busy, run } = useAction();
  const [open, setOpen] = useState(null); // 'add' or a person
  const close = (saved) => { setOpen(null); if (saved) state.reload(); };
  const change = async (key, fn, done) => { if (await run(key, fn, done)) state.reload(); };
  return (
    <div className="page">
      <PageHead title="Team" action={<Button onClick={() => setOpen('add')}>Add someone</Button>}>Only people whose professional registration was checked can confirm that equipment is suitable.</PageHead>
      <Loaded state={state} label="Loading the team">
        {({ people, invite }) => (
          <>
            {invite && <Notice title="Sign-ups are closed to the public"><p>Send this link to the people joining your team, so they can create an account first.</p><Button size="sm" variant="outline" className="mt-3" onClick={() => run('copy', () => copy(`${window.location.origin}/signup?invite=${invite}`), 'Link copied')}>Copy the invite link</Button></Notice>}
            <ul className="flex flex-col gap-4">
              {people.map((p) => {
                const current = p.expires_date >= today();
                return (
                  <li key={p.id} className="card flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0"><h2 className="text-lg">{p.full_name}{p.id === me.id && ' (you)'}</h2><p className="break-words text-ink-soft">{[p.email, p.phone].filter(Boolean).join(', ')}</p></div>
                      {p.suspended ? <Badge tone="red">Access removed</Badge> : p.profession ? <Badge tone={current ? 'teal' : 'red'}>{current ? 'Can confirm suitability' : 'Registration expired'}</Badge> : <Badge>Coordinator</Badge>}
                    </div>
                    {p.profession && <p>{labelFor(PROFESSIONS, p.profession)}. {p.council}, {p.reg_number}, valid to {formatDate(p.expires_date)}. <span className="text-ink-soft">Checked by {p.checked_by_name} on {formatDate(p.checked_date)}: {p.check_note}</span></p>}
                    {p.id !== me.id ? (
                      <div className="flex flex-wrap gap-2">
                        {!p.suspended && <Button size="sm" variant="outline" onClick={() => setOpen(p)}>{p.profession ? 'Renew registration' : 'Record a registration'}</Button>}
                        {p.profession && !p.suspended && <Button size="sm" variant="quiet" disabled={Boolean(busy)} onClick={() => change(p.id, () => api.delete(`/admin/team/${p.id}/clinician`), 'Registration removed')}>Remove registration</Button>}
                        <Button size="sm" variant="quiet" disabled={Boolean(busy)} onClick={async () => (p.suspended || await confirm(`Remove access for ${p.full_name}?`, 'Remove access', 'They are logged out straight away.')) && change(p.id, () => api.post(`/admin/users/${p.id}`, { decision: p.suspended ? 'restore' : 'suspend' }), p.suspended ? 'Access restored' : 'Access removed')}>{p.suspended ? 'Restore access' : 'Remove access'}</Button>
                      </div>
                    ) : !p.profession && <p className="text-ink-soft">If you are a registered professional, another administrator must check and record it.</p>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Loaded>
      {open === 'add' && <FormDialog title="Add someone to the team" intro="They need their own NeuroBridge account with a confirmed email. Team members can see private requests, so add only people you trust and who have signed your confidentiality agreement." action="Add to the team" onClose={close} onSave={(v) => api.post('/admin/team', v)} fields={[['email', { label: 'Their account email', type: 'email', required: true }]]} />}
      {open?.id && (
        <FormDialog title={`Registration of ${open.full_name}`} intro="Contact the council yourself. A photo of a certificate is not enough." action="Save registration" start={{ profession: open.profession ?? '', council: open.council ?? '', reg_number: open.reg_number ?? '' }} onClose={close}
          onSave={(v) => api.post(`/admin/team/${open.id}/clinician`, v)}
          fields={[
            ['profession', { label: 'Profession', required: true, options: PROFESSIONS }],
            ['council', { label: 'Professional council', required: true, minLength: 3, maxLength: 120, hint: 'For example: Allied Health Professions Council, Ghana.' }],
            ['reg_number', { label: 'Registration number (PIN)', required: true, maxLength: 60 }],
            ['expires_date', { label: 'Valid until', type: 'date', required: true, min: today() }],
            ['check_note', { label: 'How did you check it?', rows: 3, required: true, minLength: 10, maxLength: 500, hint: 'Who at the council confirmed it, and when.' }],
          ]} />
      )}
    </div>
  );
}

// ---------- transport ----------

export function Transport() {
  const state = useLoad(() => api.get('/admin/transporters'), []);
  const { busy, run } = useAction();
  const [adding, setAdding] = useState(false);
  return (
    <div className="page">
      <PageHead title="Transport partners" action={<Button onClick={() => setAdding(true)}>Add a partner</Button>}>Couriers and drivers you have checked. Donors can choose one when they set the delivery details.</PageHead>
      <Loaded state={state} label="Loading transport partners">
        {(list) => list.length ? <ul className="grid gap-4 md:grid-cols-2">{list.map((t) => (
          <li key={t.id} className="card flex flex-col gap-3 p-5"><div className="flex items-start justify-between gap-3"><h2 className="text-lg">{t.name}</h2><Badge tone={t.active ? 'teal' : 'grey'}>{t.active ? 'Active' : 'Paused'}</Badge></div>
            <p>{t.vehicle}. <a className="link" href={`tel:${t.phone.replace(/\s/g, '')}`}>{t.phone}</a></p><p>Serves {t.regions.join(', ')}</p><p className="text-ink-soft">{t.check_note}</p>
            <Button size="sm" variant="outline" className="mt-auto self-start" disabled={Boolean(busy)} onClick={async () => { if (await run(t.id, () => api.post(`/admin/transporters/${t.id}`, { active: !t.active }), t.active ? 'Paused' : 'Active again')) state.reload(); }}>{t.active ? 'Pause' : 'Use again'}</Button></li>
        ))}</ul> : <Empty title="No transport partners yet">Until you add one, donors and recipients arrange delivery themselves.</Empty>}
      </Loaded>
      {adding && (
        <FormDialog title="Add a transport partner" action="Add partner" start={{ regions: [] }} onClose={(saved) => { setAdding(false); if (saved) state.reload(); }} onSave={(v) => api.post('/admin/transporters', v)}
          fields={[
            ['name', { label: 'Name', required: true, minLength: 2, maxLength: 120 }],
            ['phone', { label: 'Phone', type: 'tel', required: true, minLength: 7, maxLength: 30 }],
            ['vehicle', { label: 'Vehicle', required: true, minLength: 2, maxLength: 120, hint: 'For example: pickup, or van with a ramp.' }],
            ['check_note', { label: 'How did you check them?', rows: 3, required: true, minLength: 10, maxLength: 500, hint: 'For example: driving licence, vehicle insurance, references.' }],
          ]}>
          {(v, setV) => <fieldset><legend className="mb-2 font-semibold">Regions they serve</legend><div className="grid gap-x-4 sm:grid-cols-2">{REGIONS.map((r) => <Checkbox key={r} label={r} checked={v.regions.includes(r)} onChange={(e) => setV({ ...v, regions: e.target.checked ? [...v.regions, r] : v.regions.filter((x) => x !== r) })} />)}</div></fieldset>}
        </FormDialog>
      )}
    </div>
  );
}

// ---------- launch ----------

export function Launch() {
  const state = useLoad(() => api.get('/admin/launch'), []);
  const { busy, run } = useAction();
  const [form, setForm] = useState(false);
  const test = async () => { const r = await run('mail', () => api.post('/admin/test-email')); if (r) { await run('mail', async () => true, `Accepted. Check the inbox of ${r.to}`); state.reload(); } };
  const toggle = async (open) => { if ((open || await confirm('Close sign-ups?', 'Close sign-ups', 'People who already have an account can still log in.')) && await run('open', () => api.post('/admin/signups', { open }), open ? 'NeuroBridge is open' : 'Sign-ups are closed')) state.reload(); };
  const Line = ({ i }) => {
    const Icon = i.done ? CircleCheck : CircleDashed;
    return (
      <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-5">
        <Icon className={`h-7 w-7 shrink-0 ${i.done ? 'text-teal' : 'text-amber-ink'}`} aria-hidden />
        <div className="min-w-0 flex-1 basis-56"><p className="text-lg font-semibold">{i.title}<span className="sr-only">: {i.done ? 'done' : 'not done'}</span></p><p className="text-ink-soft">{i.detail}</p></div>
        {i.link && <TextLink to={i.link}>Open</TextLink>}
        {i.id === 'email' && <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={test}>Send a test</Button>}
        {i.id === 'dpc' && <Button size="sm" variant="outline" onClick={() => setForm(true)}>Enter details</Button>}
      </li>
    );
  };
  return (
    <div className="page-narrow">
      <PageHead title="Launch checklist">What must be true before real patients use NeuroBridge.</PageHead>
      <Loaded state={state} label="Loading the checklist">
        {({ items, live, open, settings }) => {
          const must = items.filter((i) => i.must);
          const left = must.filter((i) => !i.done).length;
          return (
            <>
              <Notice tone={live && open ? 'good' : 'info'} title={live ? (open ? 'NeuroBridge is open' : left ? `${plural(left, 'step')} left before you can open` : 'Ready to open') : 'This is a practice copy'}>
                {live ? (open ? 'Anyone can sign up.' : 'Only people with an invite link can sign up.') : 'Anyone who can reach this copy can sign up. A live site stays closed until the steps below are done.'}
                {live && <div className="mt-4"><Button disabled={Boolean(busy) || (!open && left > 0)} variant={open ? 'outline' : 'primary'} onClick={() => toggle(!open)}>{open ? 'Close sign-ups' : 'Open to the public'}</Button></div>}
              </Notice>
              <section><h2 className="heading mb-4">Required</h2><ul className="card divide-y divide-line">{must.map((i) => <Line key={i.id} i={i} />)}</ul></section>
              <section><h2 className="heading mb-4">Also important</h2><ul className="card divide-y divide-line">{items.filter((i) => !i.must).map((i) => <Line key={i.id} i={i} />)}</ul></section>
              {form && <FormDialog title="Privacy details" intro="Shown on the public privacy page." action="Save" start={settings} onClose={(saved) => { setForm(false); if (saved) state.reload(); }} onSave={(v) => api.post('/admin/settings', v)}
                fields={[
                  ['privacy_contact', { label: 'Privacy contact', required: true, minLength: 5, maxLength: 200, hint: 'A name with an email or phone number people can use.' }],
                  ['dpc_number', { label: 'Data Protection Commission registration number', maxLength: 60, hint: 'Leave empty until you have the certificate.' }],
                  ['dpc_expires', { label: 'Registration valid until', type: 'date' }],
                ]} />}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
