import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { REGIONS, REQUEST_STEPS, URGENCY, labelFor } from '@shared/options.js';
import { api } from '@/api/client';
import { portalOf, useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { formatDate, lower, place } from '@/lib/format';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import MatchPanel from '@/components/MatchPanel';
import Steps from '@/components/Steps';
import { EquipmentCard, TextLink } from '@/components/cards';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Choices, Empty, Loaded, Notice, PageHead } from '@/components/ui/common';
import { Dialog, confirm } from '@/components/ui/dialog';
import { isActive } from './RecipientHome';

const StatusBadge = ({ r }) =>
  r.status === 'rejected' ? <Badge tone="red">Not accepted</Badge> : r.status === 'cancelled' ? <Badge>Cancelled</Badge> : <Badge tone={r.stage > 0 ? 'teal' : 'blue'}>{r.status === 'submitted' ? 'Being checked' : REQUEST_STEPS[r.stage]}</Badge>;

export function Requests() {
  const facility = portalOf(useAuth().user) === 'facility';
  const state = useLoad(() => api.get('/requests'), []);
  return (
    <div className="page">
      <PageHead title={facility ? 'Our requests' : 'My requests'} action={<ButtonLink to="/request">Request equipment</ButtonLink>} />
      <Loaded state={state} label="Loading requests">
        {(list) => list.length === 0 ? <Empty title="No requests yet" action={<ButtonLink to="/request">Request equipment</ButtonLink>} /> : (
          <ul className="card divide-y divide-line overflow-hidden">
            {list.map((r) => (
              <li key={r.id}><Link to={`/requests/${r.id}`} className="flex flex-wrap items-center gap-4 p-4 hover:bg-surface sm:p-5">
                <EquipmentPhoto typeId={r.type_id} category={r.category_id} name={r.type_name} className="h-20 w-20 shrink-0 rounded-xl" />
                <span className="min-w-0 flex-1 basis-40"><span className="block text-lg leading-snug font-semibold">{r.type_name}{r.quantity > 1 && ` × ${r.quantity}`}</span><span className="block text-ink-soft">{r.reference}, sent {formatDate(r.created_date)}</span></span>
                <StatusBadge r={r} />
              </Link></li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}

export function Track() {
  const state = useLoad(() => api.get('/requests'), []);
  return (
    <div className="page">
      <PageHead title="Track donations">See where each item is, step by step.</PageHead>
      <Loaded state={state} label="Loading">
        {(all) => {
          const list = all.filter((r) => isActive(r) || r.status === 'fulfilled').sort((a, b) => isActive(b) - isActive(a) || b.stage - a.stage);
          return list.length === 0 ? <Empty title="Nothing to track yet" action={<ButtonLink to="/request">Request equipment</ButtonLink>} /> : list.map((r) => (
            <section key={r.id} aria-labelledby={`t-${r.id}`} className="card flex flex-col gap-6 p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-3"><h2 id={`t-${r.id}`} className="heading">{r.type_name}</h2><TextLink to={`/requests/${r.id}`}>{r.reference}</TextLink></div>
              <Steps steps={REQUEST_STEPS} current={r.stage} />
              {r.matches[0] && isActive(r) && <MatchPanel m={r.matches[0]} onChanged={state.reload} />}
            </section>
          ));
        }}
      </Loaded>
    </div>
  );
}

export function RequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const state = useLoad(() => api.get(`/requests/${id}`), [id]);
  const { busy, run } = useAction();
  const cancel = async () => {
    if (!(await confirm('Cancel this request?', 'Cancel request'))) return;
    if (await run('cancel', () => api.post(`/requests/${id}/cancel`), 'Request cancelled')) navigate('/requests');
  };
  const ask = async (e) => { if (await run(e.id, () => api.post(`/requests/${id}/ask`, { equipment_id: e.id }), 'We have asked the donor')) state.reload(); };
  return (
    <div className="page">
      <Loaded state={state} label="Loading request">
        {(r) => (
          <>
            <p><TextLink to="/requests">All requests</TextLink></p>
            <header className="flex items-center gap-5"><EquipmentPhoto typeId={r.type_id} category={r.category_id} name={r.type_name} className="h-28 w-28 shrink-0 rounded-2xl" /><div className="flex flex-col gap-2"><h1 className="title">{r.type_name}{r.quantity > 1 && ` × ${r.quantity}`}</h1><p className="text-lg text-ink-soft">{r.reference}</p><p><StatusBadge r={r} /></p></div></header>
            {r.status === 'rejected' && <Notice tone="bad" title="We could not accept this request">{r.review_note}</Notice>}
            {(isActive(r) || r.status === 'fulfilled') && (
              <div className="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
                <section aria-label="Progress" className="card p-6"><Steps large steps={REQUEST_STEPS} current={r.stage} /></section>
                <div className="flex flex-col gap-5">
                  {r.matches.map((m) => <section key={m.id} aria-label="Match" className="card p-6"><MatchPanel m={m} onChanged={state.reload} /></section>)}
                  {!r.matches.length && <Notice title={r.status === 'submitted' ? 'Our team is checking your request' : 'We are looking for a donor'}>{r.status === 'submitted' ? 'We may message you if we need to know more.' : 'We will tell you as soon as we find one.'}</Notice>}
                  <Details r={r} />
                </div>
              </div>
            )}
            {!isActive(r) && r.status !== 'fulfilled' && <Details r={r} />}
            {r.suggestions.length > 0 && <section><h2 className="heading">This may be available for you</h2><p className="mt-1 mb-4 text-ink-soft">Ask for one. The donor decides, and our team checks that it suits you.</p><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{r.suggestions.map((e) => <EquipmentCard key={e.id} e={e} action={<Button className="w-full" disabled={Boolean(busy)} onClick={() => ask(e)}>Ask for this</Button>} />)}</div></section>}
            {isActive(r) && !r.matches.length && <Button variant="outline" className="self-start" disabled={Boolean(busy)} onClick={cancel}>Cancel this request</Button>}
          </>
        )}
      </Loaded>
    </div>
  );
}
function Details({ r }) {
  const rows = [['Sent', formatDate(r.created_date)], ['Verified', r.status === 'submitted' ? 'Not yet' : r.status === 'rejected' ? 'No' : 'Yes'], ['Place', place(r)], ['How soon', labelFor(URGENCY, r.urgency)], ['Recommended by a professional', { yes: 'Yes', no: 'No', unsure: 'Not sure' }[r.recommended]], ['For', r.patient_name || r.facility_name], ['What donors see', r.public_summary]];
  return <dl className="card grid gap-x-6 gap-y-3 p-6 sm:grid-cols-[12rem_1fr]">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="sm:contents"><dt className="text-ink-soft">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>;
}

export function Available() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [f, setF] = useState({ type: '', region: '' });
  const [asking, setAsking] = useState(null);
  const [chosen, setChosen] = useState('');
  const setup = useLoad(() => Promise.all([api.get('/catalogue'), api.get('/requests')]), []);
  const state = useLoad(() => api.get(`/available?${new URLSearchParams(f)}`), [f]);
  const open = (e) => setup.data?.[1].filter((r) => r.type_id === e.type_id && r.status === 'verified' && r.remaining > 0) ?? [];
  const start = (e) => { setAsking(e); setChosen(open(e)[0]?.id ?? ''); };
  const send = async () => { if (await run('ask', () => api.post(`/requests/${chosen}/ask`, { equipment_id: asking.id }), 'We have asked the donor')) navigate(`/requests/${chosen}`); };
  const waiting = asking && setup.data[1].some((r) => r.type_id === asking.type_id && r.status === 'submitted');
  return (
    <div className="page">
      <PageHead title="Available equipment">These items have been donated and approved. Everything is free.</PageHead>
      <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-2">
        <select aria-label="Kind of equipment" className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="">Any equipment</option>{setup.data?.[0].types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select aria-label="Region" className="input" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })}><option value="">Any region</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select>
      </div>
      <Loaded state={state} label="Loading equipment">
        {(list) => list.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{list.map((e) => <EquipmentCard key={e.id} e={e} action={<Button className="w-full" disabled={!setup.data} onClick={() => start(e)}>I need this</Button>} />)}</div>
          : <Empty title="Nothing here right now" action={<ButtonLink to="/request">Request equipment</ButtonLink>}>Tell us what you need and we will look for a donor.</Empty>}
      </Loaded>
      {asking && (
        <Dialog title={asking.title} onClose={() => setAsking(null)}>
          {open(asking).length ? (
            <div className="flex flex-col gap-5"><Choices legend="Which request is this for?" value={chosen} onChange={setChosen} options={open(asking).map((r) => ({ value: r.id, label: r.type_name, hint: `${r.reference}, ${r.patient_name || r.town}` }))} /><Button size="lg" disabled={!chosen || Boolean(busy)} onClick={send}>Ask the donor</Button></div>
          ) : waiting ? <p className="text-lg">You have already requested a {lower(asking.type_name)}. Once our team has checked your request, you can ask for this item.</p> : (
            <div className="flex flex-col gap-5"><p className="text-lg">First, tell us about your need. Our team checks the request, then you can ask for this item.</p><ButtonLink size="lg" to={portalOf(user) === 'facility' ? '/request' : `/request?type=${asking.type_id}`}>Request: {lower(asking.type_name)}</ButtonLink></div>
          )}
        </Dialog>
      )}
    </div>
  );
}
