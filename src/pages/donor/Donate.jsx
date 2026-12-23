import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { CONDITIONS, HANDOVER, REGIONS } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { lower, midway, place } from '@/lib/format';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import { TextLink, TypeCard, UrgencyBadge } from '@/components/cards';
import { Button, ButtonLink } from '@/components/ui/button';
import { Checkbox, Choices, Empty, Field, Loaded, Notice, PageHead, PhotoPicker, Tabs } from '@/components/ui/common';

export function Catalogue() {
  const state = useLoad(() => api.get('/catalogue'), []);
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  return (
    <div className="page">
      <PageHead title="What would you like to donate?">Choose the kind of equipment. You can describe your exact item next.</PageHead>
      <Loaded state={state} label="Loading the catalogue">
        {({ categories, types }) => {
          const list = types.filter((t) => (!category || t.category_id === category) && `${t.name} ${t.description}`.toLowerCase().includes(q.trim().toLowerCase()));
          return (
            <>
              <div className="flex flex-col gap-4">
                <input type="search" aria-label="Search equipment" placeholder="Search equipment" className="input max-w-md" value={q} onChange={(e) => setQ(e.target.value)} />
                <Tabs label="Category" value={category} onChange={setCategory} options={[{ value: '', label: 'All' }, ...categories.map((c) => ({ value: c.id, label: c.name }))]} />
              </div>
              {list.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{list.map((t) => <TypeCard key={t.id} type={t} category={categories.find((c) => c.id === t.category_id).name} />)}</div>
                : <Empty title="No equipment matches">Is it something else? Message our team and we will help.</Empty>}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}

export function DonateForm() {
  const { typeId } = useParams();
  const [params] = useSearchParams();
  const requestId = params.get('request');
  const state = useLoad(async () => {
    const [{ types }, facilities, request] = await Promise.all([api.get('/catalogue'), api.get('/facilities'), requestId ? api.get(`/open-requests/${requestId}`) : null]);
    const type = types.find((t) => t.id === typeId);
    if (!type) throw new Error('This equipment is not in the catalogue.');
    return { type, request, partners: facilities.filter((f) => f.participating) };
  }, [typeId, requestId]);
  return <div className="page-narrow"><Loaded state={state} label="Loading the form">{(d) => <DonationFields {...d} />}</Loaded></div>;
}
function DonationFields({ type, request, partners }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [f, setF] = useState({
    type_id: type.id, title: type.name.replace(/ \(.*/, ''), quantity: 1, condition: '', photos: [], description: '', region: REGIONS.includes(user.region) ? user.region : '',
    town: user.town, handover: '', share_name: false, for_request_id: request?.id ?? '', for_facility_id: '',
  });
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const save = async (e) => {
    e.preventDefault();
    const d = await run('save', () => api.post('/donations', { ...f, quantity: Number(f.quantity) }), 'Thank you. Your donation was submitted.');
    if (d) navigate(`/donations/${d.id}`);
  };
  return (
    <>
      <PageHead title={`Donate: ${lower(type.name)}`} />
      {request && <Notice title={`For ${midway(request.label)}`}>{request.public_summary}</Notice>}
      <Notice tone="warn" title="Safety comes first">Every item is checked for safety and suitability before anyone uses it. {type.needs_fitting ? 'This kind must also be fitted or approved by a health professional.' : ''} Please tell us about any damage.</Notice>
      <form onSubmit={save} className="card flex flex-col gap-7 p-5 sm:p-7">
        <div className="grid gap-5 sm:grid-cols-[1fr_8rem]">
          <Field label="Equipment name" required minLength={3} maxLength={100} {...bind('title')} />
          <Field label="Quantity" type="number" required min="1" max="500" inputMode="numeric" {...bind('quantity')} />
        </div>
        <Choices legend="Condition" columns={2} options={CONDITIONS} value={f.condition} onChange={(condition) => setF({ ...f, condition })} />
        <PhotoPicker photos={f.photos} onChange={(photos) => setF((s) => ({ ...s, photos }))} />
        <Field label="Description" required rows={4} minLength={10} maxLength={2000} hint="Size, age, and anything worn, missing or repaired." {...bind('description')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Region" required options={REGIONS} {...bind('region')} />
          <Field label="Town" required minLength={2} maxLength={80} {...bind('town')} />
        </div>
        <Choices legend="Can you deliver it?" columns={3} options={HANDOVER} value={f.handover} onChange={(handover) => setF({ ...f, handover })} />
        {!request && partners.length > 0 && <Field label="Give it to a facility" placeholder="Anyone who needs it" options={partners.map((p) => ({ value: p.id, label: `${p.name}, ${p.town}${p.sample ? ' (sample)' : ''}` }))} {...bind('for_facility_id')} />}
        <Checkbox label={user.org_name ? `Show the name ${user.org_name} to recipients` : 'Show my first name to recipients'} hint="If not, they see “a verified donor”." checked={f.share_name} onChange={(e) => setF({ ...f, share_name: e.target.checked })} />
        <Button type="submit" size="lg" disabled={Boolean(busy)}>Submit donation</Button>
      </form>
    </>
  );
}

/** "Support this patient": use something already approved, or list a new item for them. */
export function SupportRequest() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const state = useLoad(async () => {
    const [r, mine] = await Promise.all([api.get(`/open-requests/${id}`), api.get('/donations')]);
    return { r, ready: mine.filter((d) => d.status === 'approved' && d.available > 0 && d.type_id === r.type_id) };
  }, [id]);
  const [chosen, setChosen] = useState('');
  useEffect(() => { if (state.data?.ready.length) setChosen(state.data.ready[0].id); }, [state.data]);
  const offer = async () => {
    if (await run('offer', () => api.post(`/donations/${chosen}/offer`, { request_id: id }), 'Thank you. We will check that it is suitable.')) navigate(`/donations/${chosen}`);
  };
  return (
    <div className="page-narrow">
      <Loaded state={state} label="Loading the request">
        {({ r, ready }) => (
          <>
            <p><TextLink to={r.facility_id ? `/hospitals/${r.facility_id}` : '/patients'}>Back</TextLink></p>
            <PageHead title={r.facility_id ? `Support ${r.label}` : 'Support this patient'} />
            <section className="card overflow-hidden sm:flex">
              <EquipmentPhoto typeId={r.type_id} category={r.category_id} name={r.type_name} className="aspect-[4/3] w-full sm:aspect-auto sm:w-56" />
              <div className="flex flex-col gap-2 p-6"><h2 className="heading">{r.type_name}{r.remaining > 1 && ` × ${r.remaining}`}</h2><p className="text-lg">{r.public_summary}</p><p className="text-ink-soft">{place(r)}</p><p><UrgencyBadge value={r.urgency} /></p></div>
            </section>
            {ready.length > 0 && (
              <section className="card flex flex-col gap-5 p-6">
                <Choices legend="Offer something you have already listed" value={chosen} onChange={setChosen} options={ready.map((d) => ({ value: d.id, label: d.title, hint: `${d.available} available in ${d.town}` }))} />
                <Button size="lg" disabled={!chosen || Boolean(busy)} onClick={offer}>Offer this item</Button>
              </section>
            )}
            <section className="flex flex-col gap-4">
              {ready.length > 0 ? <h2 className="heading">Or list a new item</h2> : <p className="text-lg">Tell us about the item you would like to give. We review it, then offer it for this request.</p>}
              <ButtonLink size="lg" variant={ready.length ? 'outline' : 'primary'} to={`/donate/${r.type_id}?request=${r.id}`}>Donate: {lower(r.type_name)}</ButtonLink>
            </section>
          </>
        )}
      </Loaded>
    </div>
  );
}
