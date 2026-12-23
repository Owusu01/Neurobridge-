import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { api } from '@/api/client';
import { useAction, useLoad } from '@/lib/hooks';
import { plural } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Empty, Field, Loaded, PageHead, Stats } from '@/components/ui/common';
import { Dialog } from '@/components/ui/dialog';

const NEEDED = '#1f5fa8';
const AVAILABLE = '#12a594';
export default function AdminHome() {
  const state = useLoad(() => api.get('/admin/overview'), []);
  const { busy, run } = useAction();
  const [note, setNote] = useState(null);
  const send = async (e) => { e.preventDefault(); const r = await run('send', () => api.post('/admin/notify', note)); if (r) { await run('done', async () => true, `Sent to ${plural(r.sent, 'person', 'people')}`); setNote(null); } };
  return (
    <div className="page">
      <PageHead title="Overview" action={<Button variant="outline" onClick={() => setNote({ audience: '', text: '' })}>Send a notification</Button>} />
      <Loaded state={state} label="Loading overview">
        {(d) => (
          <>
            <section aria-labelledby="queue"><h2 id="queue" className="heading mb-4">Waiting for review</h2>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {[['accounts', 'Accounts', '/admin/accounts'], ['requests', 'Requests', '/admin/requests'], ['equipment', 'Donated equipment', '/admin/equipment'], ['matches', 'Match checks', '/admin/matches'], ['disputes', 'Problems', '/admin/disputes']].map(([k, label, to]) => (
                  <li key={k}><Link to={to} className={`flex min-h-20 items-center gap-4 rounded-2xl p-4 ${d.queue[k] ? 'bg-navy text-white hover:bg-navy-light' : 'card text-ink-soft'}`}><span className="text-3xl font-semibold">{d.queue[k]}</span><span className="flex-1 leading-snug">{label}</span><ChevronRight className="h-5 w-5" aria-hidden /></Link></li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="totals"><h2 id="totals" className="heading mb-4">Platform totals</h2>
              <Stats items={[{ label: 'Registered users', value: d.users }, { label: 'Donors', value: d.donors }, { label: 'Recipients', value: d.recipients }, { label: 'Partner facilities', value: d.hospitals }, { label: 'Items received', value: d.donated }, { label: 'Items still needed', value: d.outstanding }, { label: 'Suitable matches', value: d.matches }]} />
            </section>
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Bars title="Needed and available" caption="Items by category, open now" rows={d.byCategory.map((r) => ({ name: r.name, values: [r.needed, r.available] }))} series={[['Needed', NEEDED], ['Available', AVAILABLE]]} />
              <Bars title="Donations by region" caption="Approved items offered, by donor region" rows={d.byRegion.map((r) => ({ name: r.region, values: [r.items] }))} series={[['Items', AVAILABLE]]} />
            </div>
          </>
        )}
      </Loaded>
      {note && <Dialog title="Send a notification" onClose={() => setNote(null)}><form onSubmit={send} className="flex flex-col gap-5">
        <Field label="Who gets it" required options={[{ value: 'all', label: 'Everyone' }, { value: 'donors', label: 'Donors' }, { value: 'recipients', label: 'Recipients' }, { value: 'facilities', label: 'Facilities' }]} value={note.audience} onChange={(e) => setNote({ ...note, audience: e.target.value })} />
        <Field label="Message" required rows={4} minLength={5} maxLength={500} value={note.text} onChange={(e) => setNote({ ...note, text: e.target.value })} />
        <Button type="submit" disabled={Boolean(busy)}>Send</Button></form></Dialog>}
    </div>
  );
}

/** Horizontal bars with every value printed, so the chart is also its own table. */
function Bars({ title, caption, rows, series }) {
  const max = Math.max(1, ...rows.flatMap((r) => r.values));
  return (
    <figure className="card p-6">
      <figcaption><h2 className="heading">{title}</h2><p className="text-ink-soft">{caption}</p></figcaption>
      {series.length > 1 && <ul className="mt-3 flex gap-5">{series.map(([n, c]) => <li key={n} className="flex items-center gap-2"><span className="h-3 w-3 rounded-sm" style={{ background: c }} aria-hidden />{n}</li>)}</ul>}
      {rows.length === 0 ? <div className="mt-5"><Empty title="No data yet" /></div> : (
        <ul className="mt-5 flex flex-col gap-5">{rows.map((r) => (
          <li key={r.name}><p className="mb-1.5 font-semibold">{r.name}</p>
            <div className="flex flex-col gap-0.5">{r.values.map((v, i) => (
              <div key={series[i][0]} title={`${r.name}, ${series[i][0].toLowerCase()}: ${v}`} className="flex h-6 items-center gap-2 hover:bg-surface"><span className="h-4 rounded-r" style={{ width: `${(v / max) * 85}%`, minWidth: v ? 4 : 0, background: series[i][1] }} aria-hidden /><span className="text-sm"><span className="sr-only">{series[i][0]}: </span>{v}</span></div>
            ))}</div></li>
        ))}</ul>
      )}
    </figure>
  );
}
