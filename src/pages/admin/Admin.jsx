import { useState } from 'react';
import { DONOR_TYPES, FACILITY_TYPES, RECIPIENT_TYPES, REGIONS, URGENCY, CONDITIONS, labelFor } from '@shared/options.js';
import { api, documentUrl } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { formatDate, formatTime, place, plural } from '@/lib/format';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import MatchPanel from '@/components/MatchPanel';
import { TextLink, handoverLabel } from '@/components/cards';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Checkbox, Empty, Field, Loaded, PageHead, Tabs } from '@/components/ui/common';
import { Dialog, confirm } from '@/components/ui/dialog';

/** One review list: pick a tab, act on a row, refresh. */
function useReview(path) {
  const state = useLoad(() => api.get(path), [path]);
  const { busy, run } = useAction();
  const decide = async (id, body, done) => { const ok = await run(id, () => api.post(`${path}/${id}`, body), done); if (ok) state.reload(); return ok; };
  return { state, busy, decide };
}
const Rows = ({ list, empty, children }) => (list.length ? <ul className="flex flex-col gap-4">{list.map((x) => <li key={x.id} className="card flex flex-col gap-4 p-5">{children(x)}</li>)}</ul> : <Empty title={empty} />);
function Reason({ title, label, action, onClose, onSave }) {
  const [note, setNote] = useState('');
  return <Dialog title={title} onClose={onClose}><form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); onSave(note); }}><Field label={label} hint="The person will see this." rows={3} required minLength={5} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /><Button type="submit" variant="danger">{action}</Button></form></Dialog>;
}

export function Accounts() {
  const { user: me } = useAuth();
  const { state, busy, decide } = useReview('/admin/users');
  const [tab, setTab] = useState('pending');
  const [q, setQ] = useState('');
  const [rejecting, setRejecting] = useState(null);
  return (
    <div className="page">
      <PageHead title="Accounts">Confirm who people are before they give or receive.</PageHead>
      <Loaded state={state} label="Loading accounts">
        {(all) => {
          const pending = all.filter((u) => u.verification === 'pending' && !u.suspended && u.role !== 'admin');
          const list = (tab === 'pending' ? pending : all).filter((u) => `${u.full_name} ${u.email} ${u.org_name} ${u.facility_name}`.toLowerCase().includes(q.trim().toLowerCase()));
          return (
            <>
              <Tabs label="Show" value={tab} onChange={setTab} options={[{ value: 'pending', label: `To check (${pending.length})` }, { value: 'all', label: `All (${all.length})` }]} />
              <input type="search" aria-label="Search accounts" placeholder="Search by name or email" className="input max-w-md" value={q} onChange={(e) => setQ(e.target.value)} />
              <Rows list={list} empty={tab === 'pending' ? 'No accounts to check' : 'No accounts match'}>
                {(u) => (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0"><h2 className="text-lg">{u.full_name}</h2><p className="break-words text-ink-soft">{[u.org_name || u.facility_name, u.email, u.phone, place(u)].filter(Boolean).join(', ')}</p></div>
                      <div className="flex flex-wrap gap-2"><Badge tone="blue">{u.role === 'admin' ? 'Administrator' : labelFor([...DONOR_TYPES, ...RECIPIENT_TYPES], u.account_type).replace(/^An? /, '')}</Badge>{u.suspended ? <Badge tone="red">Suspended</Badge> : <Badge tone={u.verification === 'verified' ? 'teal' : u.verification === 'pending' ? 'amber' : 'red'}>{{ verified: 'Verified', pending: 'To check', rejected: 'Not verified' }[u.verification]}</Badge>}</div>
                    </div>
                    {!u.email_verified && u.role !== 'admin' && <p className="font-semibold text-amber-ink">Email not confirmed yet</p>}
                    {u.facility_name && <p>{u.position}, {u.department}. Official contact: {u.official_contact}</p>}
                    {u.documents.length > 0 && <p className="flex flex-wrap gap-4">{u.documents.map((d) => <a key={d.id} className="link break-all" href={documentUrl(d.id)} target="_blank" rel="noreferrer">{d.name}</a>)}</p>}
                    {u.id !== me.id && u.role !== 'admin' && (
                      <div className="flex flex-wrap gap-2">
                        {u.verification !== 'verified' && !u.suspended && <Button size="sm" disabled={Boolean(busy) || !u.email_verified} onClick={async () => (!u.facility_name || await confirm(`Does ${u.full_name} represent ${u.facility_name}?`, 'Yes, verify', 'Confirm through the hospital\'s own published contact, not only the one given here.')) && decide(u.id, { decision: 'verified' }, 'Account verified')}>Verify</Button>}
                        {u.verification === 'pending' && !u.suspended && <Button size="sm" variant="outline" onClick={() => setRejecting(u)}>Cannot verify</Button>}
                        <ButtonLink size="sm" variant="quiet" to={`/messages/support:${u.id}`}>Message</ButtonLink>
                        <Button size="sm" variant="quiet" disabled={Boolean(busy)} onClick={async () => (u.suspended || await confirm(`Suspend ${u.full_name}?`, 'Suspend', 'They are logged out and their items are hidden.')) && decide(u.id, { decision: u.suspended ? 'restore' : 'suspend' }, u.suspended ? 'Account restored' : 'Account suspended')}>{u.suspended ? 'Restore' : 'Suspend'}</Button>
                      </div>
                    )}
                  </>
                )}
              </Rows>
            </>
          );
        }}
      </Loaded>
      {rejecting && <Reason title={`Cannot verify ${rejecting.full_name}`} label="What is missing?" action="Save decision" onClose={() => setRejecting(null)} onSave={async (note) => (await decide(rejecting.id, { decision: 'rejected', note }, 'Decision saved')) && setRejecting(null)} />}
    </div>
  );
}

export function RequestReview() {
  const { state, busy, decide } = useReview('/admin/requests');
  const [tab, setTab] = useState('new');
  const [open, setOpen] = useState(null); // { r, reject }
  const [summary, setSummary] = useState('');
  return (
    <div className="page">
      <PageHead title="Requests">You write what donors see. Keep names and medical details out of it.</PageHead>
      <Loaded state={state} label="Loading requests">
        {(all) => {
          const fresh = all.filter((r) => r.status === 'submitted');
          return (
            <>
              <Tabs label="Show" value={tab} onChange={setTab} options={[{ value: 'new', label: `To check (${fresh.length})` }, { value: 'all', label: `All (${all.length})` }]} />
              <Rows list={tab === 'new' ? fresh : all} empty="No requests to check">
                {(r) => (
                  <>
                    <div className="flex flex-wrap gap-4"><EquipmentPhoto typeId={r.type_id} category={r.category_id} name={r.type_name} className="h-20 w-20 shrink-0 rounded-xl" /><div className="min-w-0 flex-1 basis-44"><h2 className="text-lg">{r.type_name} × {r.quantity}</h2><p className="text-ink-soft">{r.reference}, {formatDate(r.created_date)}. {r.facility_name || r.requester_name}{r.patient_name && ` for ${r.patient_name}`}, {place(r)}</p></div><Badge tone={{ submitted: 'amber', verified: 'teal', fulfilled: 'teal', rejected: 'red' }[r.status] ?? 'grey'}>{{ submitted: 'To check', verified: 'Verified', fulfilled: 'Received', rejected: 'Not accepted', cancelled: 'Cancelled' }[r.status]}</Badge></div>
                    <p>{labelFor(URGENCY, r.urgency)}. {r.at_home ? 'Recovering at home. ' : ''}Professional recommendation: {{ yes: 'yes', no: 'no', unsure: 'not sure' }[r.recommended]}.</p>
                    {r.reason && <p className="rounded-xl bg-surface p-4"><span className="font-semibold">Private reason:</span> {r.reason}</p>}
                    {r.document_id && <p><a className="link" href={documentUrl(r.document_id)} target="_blank" rel="noreferrer">Open the private document</a> <span className="text-ink-soft">(opening it is logged)</span></p>}
                    {r.public_summary && <p><span className="font-semibold">Donors see:</span> {r.public_summary}</p>}
                    {r.suggestions > 0 && <p className="font-semibold text-teal">{plural(r.suggestions, 'donated item')} may match.</p>}
                    {r.status === 'submitted' && <div className="flex flex-wrap gap-2"><Button size="sm" disabled={Boolean(busy)} onClick={() => { setSummary(r.suggested_summary); setOpen({ r }); }}>Verify</Button><Button size="sm" variant="outline" onClick={() => setOpen({ r, reject: true })}>Cannot accept</Button><ButtonLink size="sm" variant="quiet" to={`/messages/support:${r.requester_id}`}>Ask a question</ButtonLink></div>}
                  </>
                )}
              </Rows>
            </>
          );
        }}
      </Loaded>
      {open && !open.reject && <Dialog title={`Verify ${open.r.reference}`} onClose={() => setOpen(null)}><form className="flex flex-col gap-5" onSubmit={async (e) => { e.preventDefault(); if (await decide(open.r.id, { decision: 'verified', public_summary: summary }, 'Request verified')) setOpen(null); }}><Field label="Text for donors" required rows={3} minLength={10} maxLength={300} hint="No names, diagnoses or contact details." value={summary} onChange={(e) => setSummary(e.target.value)} /><Button type="submit" disabled={Boolean(busy)}>Verify and show to donors</Button></form></Dialog>}
      {open?.reject && <Reason title={`Cannot accept ${open.r.reference}`} label="Why not?" action="Save decision" onClose={() => setOpen(null)} onSave={async (note) => (await decide(open.r.id, { decision: 'rejected', note }, 'Decision saved')) && setOpen(null)} />}
    </div>
  );
}

export function EquipmentReview() {
  const { state, busy, decide } = useReview('/admin/equipment');
  const [tab, setTab] = useState('new');
  const [rejecting, setRejecting] = useState(null);
  return (
    <div className="page">
      <PageHead title="Donated equipment">Check the photos and details before anyone can ask for an item.</PageHead>
      <Loaded state={state} label="Loading equipment">
        {(all) => {
          const fresh = all.filter((e) => ['submitted', 'under_review'].includes(e.status));
          return (
            <>
              <Tabs label="Show" value={tab} onChange={setTab} options={[{ value: 'new', label: `To check (${fresh.length})` }, { value: 'all', label: `All (${all.length})` }]} />
              <Rows list={tab === 'new' ? fresh : all} empty="No equipment to check">
                {(e) => (
                  <>
                    <div className="flex flex-wrap gap-4">
                      {e.photos.length ? e.photos.map((p, i) => <a key={p} href={p} target="_blank" rel="noreferrer"><img src={p} alt={`${e.title}, photo ${i + 1}`} className="h-28 w-28 rounded-xl object-cover" /></a>) : <EquipmentPhoto typeId={e.type_id} category={e.category_id} name={e.type_name} className="h-20 w-20 rounded-xl" />}
                      <div className="min-w-0 flex-1 basis-52"><h2 className="text-lg break-words">{e.title} × {e.quantity}</h2><p className="text-ink-soft">{e.type_name}. {labelFor(CONDITIONS, e.condition)}. {place(e)}. {handoverLabel(e)}.</p><p className="break-words">{e.description}</p>{!e.photos.length && <p className="font-semibold text-amber-ink">No photo from the donor</p>}</div>
                      <Badge tone={{ approved: 'teal', rejected: 'red', withdrawn: 'grey' }[e.status] ?? 'amber'}>{{ submitted: 'To check', under_review: 'Under review', approved: 'Approved', rejected: 'Not accepted', withdrawn: 'Withdrawn' }[e.status]}</Badge>
                    </div>
                    <p>From {e.donor_org || e.donor_name}{e.donor_verification !== 'verified' && <>. <TextLink to="/admin/accounts">Verify this donor first</TextLink></>}</p>
                    <div className="flex flex-wrap gap-2">
                      {['submitted', 'under_review'].includes(e.status) && <><Button size="sm" disabled={Boolean(busy) || e.donor_verification !== 'verified'} onClick={() => decide(e.id, { decision: 'approved' }, 'Equipment approved')}>Approve</Button>{e.status === 'submitted' && <Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={() => decide(e.id, { decision: 'under_review' }, 'Marked as under review')}>Mark under review</Button>}<Button size="sm" variant="outline" onClick={() => setRejecting(e)}>Cannot accept</Button></>}
                      <ButtonLink size="sm" variant="quiet" to={`/donations/${e.id}`}>Details</ButtonLink>
                      <ButtonLink size="sm" variant="quiet" to={`/messages/support:${e.donor_id}`}>Message donor</ButtonLink>
                    </div>
                  </>
                )}
              </Rows>
            </>
          );
        }}
      </Loaded>
      {rejecting && <Reason title={`Cannot accept ${rejecting.title}`} label="Why not?" action="Save decision" onClose={() => setRejecting(null)} onSave={async (note) => (await decide(rejecting.id, { decision: 'rejected', note }, 'Decision saved')) && setRejecting(null)} />}
    </div>
  );
}

const Pair = ({ m, onChanged }) => (
  <><div className="flex flex-wrap items-baseline justify-between gap-3"><h2 className="text-lg">{m.request.type_name} × {m.quantity}, for {m.request.facility_name || m.request.requester_name}</h2><span className="text-ink-soft">{m.request.reference}, {m.equipment.town} to {m.request.town}</span></div>
    {m.status !== 'cancelled' ? <MatchPanel m={m} onChanged={onChanged} /> : <p>Cancelled: {m.cancel_reason}</p>}
    {m.status === 'offered' && <p className="text-ink-soft">Item: {m.equipment.description} {m.request.reason && <><br />Private reason: {m.request.reason}</>}{Boolean(m.request.needs_fitting) && <><br /><span className="font-semibold text-amber-ink">This kind needs a professional to confirm the fit.</span></>}</p>}</>
);
export function Matches() {
  const state = useLoad(() => api.get('/admin/matches'), []);
  const [tab, setTab] = useState('check');
  const groups = { check: ['offered', 'approved'], moving: ['asked', 'prepared', 'arranged', 'delivered'], done: ['completed', 'cancelled'] };
  return (
    <div className="page">
      <PageHead title="Matches and deliveries">Confirm suitability first. Then record the safety check.</PageHead>
      <Loaded state={state} label="Loading matches">
        {(all) => { const of = (k) => all.filter((m) => groups[k].includes(m.status)); return <><Tabs label="Show" value={tab} onChange={setTab} options={[['check', 'To check'], ['moving', 'In progress'], ['done', 'Finished']].map(([value, l]) => ({ value, label: `${l} (${of(value).length})` }))} /><Rows list={of(tab)} empty="Nothing here right now">{(m) => <Pair m={m} onChanged={state.reload} />}</Rows></>; }}
      </Loaded>
    </div>
  );
}
export function Disputes() {
  const { state, busy, decide } = useReview('/admin/disputes');
  const [open, setOpen] = useState(null);
  const [text, setText] = useState('');
  return (
    <div className="page">
      <PageHead title="Problems">Reported by donors and recipients.</PageHead>
      <Loaded state={state} label="Loading problems">
        {(list) => <Rows list={list} empty="No problems reported">{(d) => <><div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-lg">{d.match.request.type_name}, {d.match.request.reference}</h2><Badge tone={d.status === 'open' ? 'amber' : 'teal'}>{d.status === 'open' ? 'Open' : 'Resolved'}</Badge></div><p>{d.text}</p><p className="text-ink-soft">From {d.raised_by_name}, {formatTime(d.created_date)}</p>{d.resolution && <p><span className="font-semibold">Decision:</span> {d.resolution}</p>}<div className="flex flex-wrap gap-2">{d.status === 'open' && <Button size="sm" onClick={() => { setText(''); setOpen(d); }}>Resolve</Button>}<ButtonLink size="sm" variant="quiet" to={`/messages/match:${d.match_id}`}>Open messages</ButtonLink></div></>}</Rows>}
      </Loaded>
      {open && <Dialog title="Resolve this problem" onClose={() => setOpen(null)}><form className="flex flex-col gap-5" onSubmit={async (e) => { e.preventDefault(); if (await decide(open.id, { resolution: text }, 'Problem resolved')) setOpen(null); }}><Field label="What was decided?" hint="The person who reported it will see this." rows={4} required minLength={5} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /><Button type="submit" disabled={Boolean(busy)}>Mark as resolved</Button></form></Dialog>}
    </div>
  );
}

export function CatalogueAdmin() {
  const state = useLoad(() => Promise.all([api.get('/admin/types'), api.get('/catalogue')]), []);
  const { busy, run } = useAction();
  const [form, setForm] = useState(null); // { kind, values }
  const v = form?.values;
  const bind = (k) => ({ value: v[k] ?? '', onChange: (e) => setForm({ ...form, values: { ...v, [k]: e.target.value } }) });
  const save = async (e) => { e.preventDefault(); if (await run('save', () => api.post(form.kind === 'type' ? '/admin/types' : '/admin/facilities', v), 'Added')) { setForm(null); state.reload(); } };
  return (
    <div className="page">
      <PageHead title="Catalogue and directory" action={<div className="flex flex-wrap gap-3"><Button onClick={() => setForm({ kind: 'type', values: { needs_fitting: true } })}>Add equipment kind</Button><Button variant="outline" onClick={() => setForm({ kind: 'facility', values: {} })}>Add hospital</Button></div>}>Hidden kinds stay on past donations but cannot be chosen.</PageHead>
      <Loaded state={state} label="Loading the catalogue">
        {([types, { categories }]) => categories.map((c) => (
          <section key={c.id}><h2 className="heading mb-3">{c.name}</h2><ul className="card divide-y divide-line">{types.filter((t) => t.category_id === c.id).map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-4 p-4"><EquipmentPhoto typeId={t.id} category={t.category_id} name={t.name} className="h-14 w-14 shrink-0 rounded-lg" /><div className="min-w-0 flex-1 basis-52"><p className="font-semibold">{t.name}{!t.active && ' (hidden)'}</p><p className="text-ink-soft">{t.needs_fitting ? 'Needs professional fitting' : 'General use'}</p></div><Button size="sm" variant="outline" disabled={Boolean(busy)} onClick={async () => { if (await run(t.id, () => api.post(`/admin/types/${t.id}`, { active: !t.active }), t.active ? 'Hidden' : 'Shown')) state.reload(); }}>{t.active ? 'Hide' : 'Show'}</Button></li>
          ))}</ul></section>
        ))}
      </Loaded>
      {form && <Dialog title={form.kind === 'type' ? 'Add equipment kind' : 'Add a hospital'} onClose={() => setForm(null)}><form onSubmit={save} className="flex flex-col gap-5">
        <Field label="Name" required minLength={3} maxLength={80} {...bind('name')} />
        {form.kind === 'type' ? <><Field label="Category" required options={state.data[1].categories.map((c) => ({ value: c.id, label: c.name }))} {...bind('category_id')} /><Field label="Description" required rows={3} minLength={10} maxLength={300} {...bind('description')} /><Checkbox label="Needs professional fitting" checked={v.needs_fitting} onChange={(e) => setForm({ ...form, values: { ...v, needs_fitting: e.target.checked } })} /></>
          : <><Field label="Type" required options={FACILITY_TYPES} {...bind('type')} /><Field label="Region" required options={REGIONS} {...bind('region')} /><Field label="Town" required minLength={2} maxLength={80} {...bind('town')} /><Field label="Stroke or physiotherapy services" required minLength={3} maxLength={200} {...bind('summary')} /><Field label="Source web address" type="url" required hint="Where you confirmed these services. Visitors can open it." {...bind('source')} /></>}
        <Button type="submit" disabled={Boolean(busy)}>Add</Button></form></Dialog>}
    </div>
  );
}
export function ActivityLog() {
  const state = useLoad(() => api.get('/admin/activity'), []);
  return (
    <div className="page">
      <PageHead title="Activity log">Every decision by an administrator, and every private document opened.</PageHead>
      <Loaded state={state} label="Loading activity">{(list) => list.length ? <ul className="card divide-y divide-line">{list.map((a) => <li key={a.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 p-4"><span><span className="font-semibold">{a.admin_name}</span>: {a.subject} {a.decision.replace('_', ' ')}{a.note && <span className="text-ink-soft">. {a.note}</span>}</span><span className="text-ink-soft">{formatTime(a.created_date)}</span></li>)}</ul> : <Empty title="No activity yet" />}</Loaded>
    </div>
  );
}
