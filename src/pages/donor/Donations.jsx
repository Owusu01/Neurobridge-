import { Link, useNavigate, useParams } from 'react-router-dom';
import { CONDITIONS, DONATION_STEPS, labelFor } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { formatDate, place } from '@/lib/format';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import MatchPanel from '@/components/MatchPanel';
import Steps from '@/components/Steps';
import { NeedCard, TextLink, handoverLabel } from '@/components/cards';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Empty, Loaded, Notice, PageHead } from '@/components/ui/common';
import { confirm } from '@/components/ui/dialog';

const closed = (d) => ['withdrawn', 'rejected'].includes(d.status) || d.stage === 6;
const StageBadge = ({ d }) =>
  d.status === 'rejected' ? <Badge tone="red">Not accepted</Badge> : d.status === 'withdrawn' ? <Badge>Withdrawn</Badge> : <Badge tone={d.stage >= 2 ? 'teal' : 'blue'}>{DONATION_STEPS[d.stage]}</Badge>;

export function DonationRow({ d }) {
  const next = d.matches.find((m) => ['asked', 'prepared', 'arranged'].includes(m.status));
  return (
    <li>
      <Link to={`/donations/${d.id}`} className="flex flex-wrap items-center gap-4 p-4 hover:bg-surface sm:p-5">
        <EquipmentPhoto typeId={d.type_id} category={d.category_id} name={d.title} photos={d.photos} className="h-20 w-20 shrink-0 rounded-xl" />
        <span className="min-w-0 flex-1 basis-44">
          <span className="block text-lg leading-snug font-semibold break-words">{d.title}{d.quantity > 1 && ` × ${d.quantity}`}</span>
          <span className="block text-ink-soft">Submitted {formatDate(d.created_date)}</span>
          {next && <span className="block font-semibold text-amber-ink">{{ asked: 'Someone has asked for this. Please reply.', prepared: 'Please set the delivery details.', arranged: 'Tell us once it is handed over.' }[next.status]}</span>}
        </span>
        <StageBadge d={d} />
      </Link>
    </li>
  );
}
export function Donations({ history = false }) {
  const state = useLoad(() => api.get('/donations'), []);
  return (
    <div className="page">
      <PageHead title={history ? 'Donation history' : 'My donations'} action={!history && <ButtonLink to="/donate">Donate equipment</ButtonLink>}>{history ? 'Donations that are finished or closed.' : 'Follow each item from your hands to theirs.'}</PageHead>
      <Loaded state={state} label="Loading donations">
        {(all) => {
          const list = all.filter((d) => closed(d) === history);
          return list.length ? <ul className="card divide-y divide-line overflow-hidden">{list.map((d) => <DonationRow key={d.id} d={d} />)}</ul>
            : <Empty title={history ? 'No finished donations yet' : 'You have no donations in progress'} action={!history && <ButtonLink to="/donate">Donate equipment</ButtonLink>} />;
        }}
      </Loaded>
    </div>
  );
}

export function DonationPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const state = useLoad(() => api.get(`/donations/${id}`), [id]);
  const { busy, run } = useAction();
  const withdraw = async () => {
    if (!(await confirm('Withdraw this donation?', 'Withdraw it', 'It will no longer be offered to anyone.'))) return;
    if (await run('withdraw', () => api.post(`/donations/${id}/withdraw`), 'Donation withdrawn')) navigate('/donations');
  };
  return (
    <div className="page">
      <Loaded state={state} label="Loading donation">
        {(d) => (
          <>
            <p><TextLink to={user.role === 'admin' ? '/admin/equipment' : '/donations'}>{user.role === 'admin' ? 'Donated equipment' : 'My donations'}</TextLink></p>
            <header className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <EquipmentPhoto typeId={d.type_id} category={d.category_id} name={d.title} photos={d.photos} className="aspect-[4/3] w-full rounded-2xl sm:w-60" />
              <div className="flex min-w-0 flex-col gap-2"><h1 className="title break-words">{d.title}</h1><p className="text-lg text-ink-soft">{d.quantity > 1 && `${d.quantity} items. `}{labelFor(CONDITIONS, d.condition)}. {place(d)}. {handoverLabel(d)}.</p><p className="break-words">{d.description}</p><p><StageBadge d={d} /></p></div>
            </header>
            {d.status === 'rejected' && <Notice tone="bad" title="We could not accept this item">{d.review_note}</Notice>}
            {!['rejected', 'withdrawn'].includes(d.status) && <section aria-label="Donation progress" className="card p-6"><Steps steps={DONATION_STEPS} current={d.stage} /></section>}
            {d.matches.map((m) => <section key={m.id} aria-label={`Match for ${m.request.label}`} className="card p-6"><MatchPanel m={m} onChanged={state.reload} /></section>)}
            {user.role === 'donor' && d.suggestions.length > 0 && (
              <section><h2 className="heading">People who need this</h2><p className="mt-1 mb-4 text-ink-soft">Nearest first. Our team confirms suitability before anything is delivered.</p><div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{d.suggestions.map((r) => <NeedCard key={r.id} r={r} />)}</div></section>
            )}
            {d.status === 'approved' && !d.suggestions.length && !d.matches.length && <Empty title="No one needs this right now">It is listed as available. We will tell you when someone asks.</Empty>}
            {user.role === 'donor' && !d.matches.length && ['submitted', 'under_review', 'approved'].includes(d.status) && <Button variant="outline" className="self-start" disabled={Boolean(busy)} onClick={withdraw}>Withdraw this donation</Button>}
          </>
        )}
      </Loaded>
    </div>
  );
}
