import { Link } from 'react-router-dom';
import { BadgeCheck, Clock, MapPin } from 'lucide-react';
import { CONDITIONS, FACILITY_TYPES, HANDOVER, URGENCY, labelFor } from '@shared/options.js';
import { formatDate, midway, place, plural } from '@/lib/format';
import EquipmentPhoto from './EquipmentPhoto';
import FacilityPhoto from './FacilityPhoto';
import { Badge } from './ui/common';
import { ButtonLink } from './ui/button';

const Where = ({ children }) => <p className="flex items-center gap-1.5 text-ink-soft"><MapPin className="h-4.5 w-4.5 shrink-0" aria-hidden />{children}</p>;
export const UrgencyBadge = ({ value }) => (
  <Badge tone={value === 'urgent' ? 'amber' : value === 'soon' ? 'blue' : 'grey'}>{value === 'urgent' && <Clock className="h-4 w-4" aria-hidden />}{labelFor(URGENCY, value)}</Badge>
);

export function TypeCard({ type, category }) {
  return (
    <article className="card flex flex-col overflow-hidden">
      <EquipmentPhoto typeId={type.id} category={type.category_id} name={type.name} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-sm text-ink-soft">{category}</p>
        <h3 className="text-lg leading-snug">{type.name}</h3>
        <p className="text-ink-soft">{type.description}</p>
        {type.needed > 0 && <p className="font-semibold text-amber-ink">{type.needed} needed now</p>}
        <ButtonLink to={`/donate/${type.id}`} className="mt-auto w-full">Donate this item</ButtonLink>
      </div>
    </article>
  );
}
export function NeedCard({ r }) {
  return (
    <article className="card flex flex-col gap-3 p-5">
      <div className="flex gap-4">
        <EquipmentPhoto typeId={r.type_id} category={r.category_id} name={r.type_name} className="h-20 w-20 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h3 className="text-lg leading-snug">{r.type_name}{r.remaining > 1 && ` × ${r.remaining}`}</h3>
          <Where>{place(r)}</Where>
        </div>
      </div>
      <p>{r.public_summary}</p>
      <p className="text-ink-soft">Asked on {formatDate(r.created_date)}.</p>
      <div className="flex flex-wrap gap-2"><UrgencyBadge value={r.urgency} /><Badge tone="teal"><BadgeCheck className="h-4 w-4" aria-hidden />Verified</Badge></div>
      <ButtonLink to={`/support/${r.id}`} className="mt-auto w-full">{r.facility_id ? 'Support this facility' : 'Support this patient'}</ButtonLink>
    </article>
  );
}
export function EquipmentCard({ e, action }) {
  return (
    <article className="card flex flex-col overflow-hidden">
      <EquipmentPhoto typeId={e.type_id} category={e.category_id} name={e.title} photos={e.photos} className="aspect-[4/3] w-full" />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <p className="text-sm text-ink-soft">{e.type_name}{!e.photos.length && '. Example picture'}</p>
        <h3 className="text-lg leading-snug break-words">{e.title}</h3>
        <p className="break-words text-ink-soft">{e.description}</p>
        <Where>{place(e)}</Where>
        <p>{labelFor(CONDITIONS, e.condition)}, {e.available} available. {e.handover === 'collection' ? 'Collection only.' : e.handover === 'delivery' ? 'Can be delivered.' : 'Delivery or collection.'}</p>
        <p className="text-ink-soft">From {midway(e.donor_label)}</p>
        <div className="mt-auto pt-2">{action}</div>
      </div>
    </article>
  );
}
export const FacilityStatus = ({ f }) =>
  f.sample ? <Badge tone="amber">Sample, not real</Badge> : f.participating ? <Badge tone="teal"><BadgeCheck className="h-4 w-4" aria-hidden />NeuroBridge partner</Badge> : <Badge>Listed, not yet a partner</Badge>;
export function FacilityCard({ f, canDonate }) {
  const names = [...new Set(f.needs.map((n) => n.type_name))];
  return (
    <article className="card flex flex-col gap-3 overflow-hidden p-5">
      <FacilityPhoto f={f} className="-mx-5 -mt-5 mb-1 aspect-video" />
      <div><h3 className="text-lg leading-snug">{f.name}</h3><Where>{place(f)}</Where></div>
      <FacilityStatus f={f} />
      <p>{labelFor(FACILITY_TYPES, f.type)}. {f.summary}.</p>
      <p className="text-ink-soft">
        {f.needs.length ? <><span className="font-semibold text-ink">{plural(f.needs.length, 'open request')}:</span> {names.slice(0, 3).join(', ')}{names.length > 3 && ` and ${names.length - 3} more`}</>
          : f.participating ? 'No open requests right now.' : 'Needs will appear here once this hospital joins.'}
      </p>
      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        <ButtonLink to={`/hospitals/${f.id}`} variant="outline" size="sm" className="flex-1">View details</ButtonLink>
        {canDonate && Boolean(f.participating) && <ButtonLink to={`/hospitals/${f.id}#needs`} size="sm" className="flex-1">Donate</ButtonLink>}
      </div>
    </article>
  );
}
export const handoverLabel = (e) => labelFor(HANDOVER, e.handover);
export const TextLink = (props) => <Link className="link" {...props} />;
