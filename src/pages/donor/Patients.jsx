import { useState } from 'react';
import { REGIONS, URGENCY } from '@shared/options.js';
import { api } from '@/api/client';
import { useLoad } from '@/lib/hooks';
import { NeedCard } from '@/components/cards';
import { Empty, Loaded, PageHead } from '@/components/ui/common';

export default function Patients() {
  const [f, setF] = useState({ category: '', region: '', urgency: '' });
  const catalogue = useLoad(() => api.get('/catalogue'), []);
  const state = useLoad(() => api.get(`/open-requests?${new URLSearchParams({ from: 'patients', ...f })}`), [f]);
  const pick = (k, label, options) => (
    <select aria-label={label} className="input" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
      <option value="">{label}</option>{options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
    </select>
  );
  return (
    <div className="page">
      <PageHead title="Patients asking for equipment">Every request here was checked by our team. We keep names and medical details private.</PageHead>
      <div className="grid gap-3 sm:grid-cols-3">
        {pick('category', 'Any equipment', (catalogue.data?.categories ?? []).map((c) => ({ value: c.id, label: c.name })))}
        {pick('region', 'Any region', REGIONS)}
        {pick('urgency', 'Any urgency', URGENCY)}
      </div>
      <Loaded state={state} label="Loading requests">
        {(list) => list.length ? <div className={`grid gap-5 md:grid-cols-2 xl:grid-cols-3 ${state.loading ? 'opacity-60' : ''}`}>{list.map((r) => <NeedCard key={r.id} r={r} />)}</div> : <Empty title="No requests match">Try a different region or kind of equipment.</Empty>}
      </Loaded>
    </div>
  );
}
