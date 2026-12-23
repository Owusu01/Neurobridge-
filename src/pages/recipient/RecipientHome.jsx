import { Link } from 'react-router-dom';
import { ClipboardList, HeartHandshake, MessageCircle, PackageSearch } from 'lucide-react';
import { REQUEST_STEPS } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useLoad } from '@/lib/hooks';
import MatchPanel from '@/components/MatchPanel';
import Steps from '@/components/Steps';
import { TextLink } from '@/components/cards';
import { Empty, Loaded, PageHead } from '@/components/ui/common';

export const isActive = (r) => ['submitted', 'verified'].includes(r.status);
export default function RecipientHome() {
  const { user } = useAuth();
  const state = useLoad(() => api.get('/requests'), []);
  const big = [
    ['/request', 'Request equipment', 'Tell us what you need', ClipboardList, true], ['/available', 'See available equipment', 'Items ready to be given', PackageSearch],
    [`/messages/support:${user.id}`, 'Get help from our team', 'Send us a message', MessageCircle], ['/caregivers', 'Let someone help me', 'Add a caregiver', HeartHandshake],
  ];
  return (
    <div className="page">
      <PageHead title="Welcome to NeuroBridge">Let's make your recovery journey easier.</PageHead>
      <ul className="grid gap-4 sm:grid-cols-2">
        {big.map(([to, title, text, Icon, main]) => (
          <li key={to}><Link to={to} className={`flex h-full min-h-28 items-center gap-5 rounded-2xl p-6 ${main ? 'bg-teal text-white hover:bg-teal-dark' : 'card hover:border-teal'}`}>
            <Icon className={`h-10 w-10 shrink-0 ${main ? '' : 'text-teal'}`} aria-hidden /><span><span className="block text-xl leading-snug font-semibold">{title}</span><span className={main ? 'text-white' : 'text-ink-soft'}>{text}</span></span>
          </Link></li>
        ))}
      </ul>
      <Loaded state={state} label="Loading your requests">
        {(all) => {
          // Most advanced first: that is what someone is waiting for.
          const active = all.filter(isActive).sort((a, b) => b.stage - a.stage);
          const [r] = active;
          return (
            <section>
              <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3"><h2 className="heading">{r ? r.type_name : 'Your requests'}</h2>{all.length > 0 && <TextLink to="/requests">All my requests ({all.length})</TextLink>}</div>
              {!r ? <Empty title={all.length ? 'You have no open requests' : 'You have not asked for anything yet'} /> : (
                <div className="card grid gap-8 p-6 lg:grid-cols-2">
                  <Steps large steps={REQUEST_STEPS} current={r.stage} />
                  <div>{r.matches[0] ? <MatchPanel m={r.matches[0]} onChanged={state.reload} /> : <p className="text-lg">{r.status === 'submitted' ? 'We have your request. Our team is checking it.' : 'Your request is verified. We are looking for a donor.'}</p>}<p className="mt-5"><TextLink to={`/requests/${r.id}`}>See the full request</TextLink></p></div>
                </div>
              )}
            </section>
          );
        }}
      </Loaded>
    </div>
  );
}
