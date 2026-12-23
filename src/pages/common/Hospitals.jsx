import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, CircleHelp, ExternalLink, Globe, Mail, Phone } from 'lucide-react';
import { FACILITY_TYPES, URGENCY, labelFor } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useLoad } from '@/lib/hooks';
import { formatDate, place, plural } from '@/lib/format';
import FacilityPhoto, { PlaceCredit } from '@/components/FacilityPhoto';
import GhanaMap from '@/components/GhanaMap';
import { FacilityCard, FacilityStatus, NeedCard, TextLink, UrgencyBadge } from '@/components/cards';
import { Button, ButtonLink } from '@/components/ui/button';
import { Empty, Loaded, Notice, PageHead } from '@/components/ui/common';

const uniq = (list) => [...new Set(list)].sort();
export function Hospitals() {
  const { user } = useAuth();
  const state = useLoad(() => Promise.all([api.get('/facilities'), api.get('/catalogue')]), []);
  const blank = { q: '', region: '', town: '', category: '', urgency: '', type: '' };
  const [f, setF] = useState(blank);
  const pick = (key, label, options) => (
    <select aria-label={label} className="input" value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
  );
  return (
    <div className="page">
      <PageHead title="Hospitals and rehabilitation centres">Find facilities in Ghana that report stroke or physiotherapy services.</PageHead>
      <Loaded state={state} label="Loading the directory">
        {([all, { categories }]) => {
          const list = all.filter((x) =>
            (!f.q || `${x.name} ${x.town} ${x.summary}`.toLowerCase().includes(f.q.trim().toLowerCase())) && (!f.region || x.region === f.region) && (!f.town || x.town === f.town) &&
            (!f.type || x.type === f.type) && (!f.category || x.needs.some((n) => n.category_id === f.category)) && (!f.urgency || x.needs.some((n) => n.urgency === f.urgency)))
            .sort((a, b) => a.sample - b.sample);
          const active = Object.values(f).some(Boolean);
          return (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                <input type="search" aria-label="Search facilities" placeholder="Search by name" className="input max-md:col-span-2" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
                {pick('region', 'Any region', uniq(all.map((x) => x.region)))}
                {pick('town', 'Any town', uniq(all.map((x) => x.town)))}
                {pick('type', 'Any type', FACILITY_TYPES)}
                {pick('category', 'Any equipment', categories.map((c) => ({ value: c.id, label: c.name })))}
                {pick('urgency', 'Any urgency', URGENCY)}
              </div>
              <div className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
                <section aria-label="Results" className="flex flex-col gap-4">
                  <p className="flex min-h-11 flex-wrap items-center gap-x-4 text-ink-soft" aria-live="polite">{plural(list.length, 'facility', 'facilities')}{active && <Button variant="quiet" size="sm" onClick={() => setF(blank)}>Clear filters</Button>}</p>
                  {list.length ? <div className="grid gap-5 md:grid-cols-2">{list.map((x) => <FacilityCard key={x.id} f={x} canDonate={user?.role === 'donor'} />)}</div>
                    : <Empty title="No facilities match">Needs are known only for facilities that have joined NeuroBridge.</Empty>}
                </section>
                <aside className="card order-first p-5 lg:sticky lg:top-24 lg:order-none">
                  <h2 className="text-lg">Choose a town</h2>
                  <GhanaMap facilities={all} town={f.town} region={f.region || all.find((x) => x.town === f.town)?.region} onTown={(town) => setF({ ...f, town, region: '' })} />
                  <p className="text-sm text-ink-soft">Pins show the town, not the exact address.</p>
                </aside>
              </div>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}

export function FacilityPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const state = useLoad(() => api.get(`/facilities/${id}`), [id]);
  return (
    <div className="page">
      <Loaded state={state} label="Loading facility">
        {(f) => (
          <>
            <p><TextLink to="/hospitals">All facilities</TextLink></p>
            <header className="flex flex-col gap-5">
              <figure><FacilityPhoto f={f} className="aspect-[4/3] rounded-3xl sm:aspect-[5/2]" /><PlaceCredit f={f} /></figure>
              <div className="min-w-0"><h1 className="title">{f.name}</h1><p className="mt-1 text-lg text-ink-soft">{labelFor(FACILITY_TYPES, f.type)} in {place(f)}</p></div>
            </header>
            <div><FacilityStatus f={f} /></div>
            {!f.participating && <Notice title="This hospital has not joined NeuroBridge yet">We list it from public sources. It has not asked us for equipment. {!user && <>Do you work here? <TextLink to="/signup?role=recipient&type=hospital">Register the hospital</TextLink></>}</Notice>}
            {(f.phone || f.email || f.website) && (
              <div className="flex flex-wrap gap-x-7 gap-y-1 [&_a]:flex [&_a]:min-h-11 [&_a]:items-center [&_a]:gap-2 [&_svg]:h-5 [&_svg]:w-5">
                {f.phone && <a className="link" href={`tel:${f.phone.replace(/\s/g, '')}`}><Phone aria-hidden />{f.phone}</a>}
                {f.email && <a className="link break-all" href={`mailto:${f.email}`}><Mail aria-hidden />{f.email}</a>}
                {f.website && <a className="link" href={f.website} target="_blank" rel="noreferrer"><Globe aria-hidden />Website</a>}
              </div>
            )}
            {Boolean(f.participating) && (
              <section id="needs" aria-labelledby="needs-h">
                <h2 id="needs-h" className="heading mb-4">Equipment needed</h2>
                {f.needs.length === 0 ? <Empty title="No open requests right now" /> : user?.role === 'donor'
                  ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{f.needs.map((r) => <NeedCard key={r.id} r={r} />)}</div>
                  : <ul className="card divide-y divide-line">{f.needs.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><span className="font-semibold">{r.type_name} × {r.remaining}</span><UrgencyBadge value={r.urgency} /></li>)}</ul>}
                {!user && f.needs.length > 0 && <ButtonLink to="/signup?role=donor" className="mt-5">Sign up to donate</ButtonLink>}
              </section>
            )}
            <section aria-labelledby="facts-h">
              <h2 id="facts-h" className="heading">What we know</h2>
              <p className="mt-1 mb-4 text-ink-soft">{f.sample ? 'This is a sample entry.' : 'From public sources, December 2026, unless marked as confirmed by the hospital. Please call before you visit.'}</p>
              <ul className="card divide-y divide-line">
                {f.facts.map(([label, value, source, ok, on]) => (
                  <li key={label} className="grid gap-x-6 gap-y-1 p-5 md:grid-cols-[13rem_1fr_auto]">
                    <span className="font-semibold">{label}</span>
                    <span>{value} {source && <a className="link inline-flex items-center gap-1" href={source} target="_blank" rel="noreferrer">Source<ExternalLink className="h-4 w-4" aria-hidden /><span className="sr-only"> for {label}</span></a>}</span>
                    <span className={`flex items-center gap-1.5 font-semibold ${ok ? 'text-teal' : 'text-amber-ink'}`}>{ok ? <BadgeCheck className="h-5 w-5" aria-hidden /> : <CircleHelp className="h-5 w-5" aria-hidden />}{on ? `Confirmed ${formatDate(on)}` : ok ? 'Sourced' : 'To confirm'}</span>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </Loaded>
    </div>
  );
}
