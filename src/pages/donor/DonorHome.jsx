import { CircleCheck, Gift, PackageOpen, Users } from 'lucide-react';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useLoad } from '@/lib/hooks';
import { FacilityCard, NeedCard, TextLink, TypeCard } from '@/components/cards';
import { ButtonLink } from '@/components/ui/button';
import { Empty, Loaded, Notice, PageHead, Stats } from '@/components/ui/common';
import { DonationRow } from './Donations';

const Section = ({ title, to, link, children }) => (
  <section><div className="mb-4 flex flex-wrap items-baseline justify-between gap-3"><h2 className="heading">{title}</h2><TextLink to={to}>{link}</TextLink></div>{children}</section>
);
export default function DonorHome() {
  const { user } = useAuth();
  const state = useLoad(() => Promise.all([api.get('/overview'), api.get('/catalogue'), api.get('/open-requests?from=patients'), api.get('/facilities'), api.get('/donations')]), []);
  return (
    <div className="page">
      <PageHead title={`Welcome back, ${user.full_name.split(' ')[0]}`} action={<ButtonLink to="/donate" size="lg"><Gift />Donate equipment</ButtonLink>}>
        Your contribution can help someone take another step towards independence.
      </PageHead>
      {user.verification === 'pending' && <Notice title="We are checking your account">You can already list equipment. We approve it once your account is verified.</Notice>}
      <Loaded state={state} label="Loading your overview">
        {([n, { types, categories }, patients, facilities, donations]) => {
          const partners = facilities.filter((f) => f.needs.length).slice(0, 2);
          const needed = [...types].sort((a, b) => b.needed - a.needed).slice(0, 4);
          const active = donations.filter((d) => ['submitted', 'under_review', 'approved'].includes(d.status) && d.stage < 6);
          const waiting = active.filter((d) => d.matches.some((m) => ['asked', 'prepared', 'arranged'].includes(m.status)));
          return (
            <>
              <Stats items={[{ label: 'Total donations', value: n.donations, icon: Gift }, { label: 'Available equipment', value: n.available, icon: PackageOpen }, { label: 'Donations completed', value: n.completed, icon: CircleCheck }, { label: 'Patients and facilities supported', value: n.supported, icon: Users }]} />
              {active.length > 0 && <Section title={waiting.length ? 'Waiting for you' : 'Your donations in progress'} to="/donations" link="All my donations"><ul className="card divide-y divide-line">{(waiting.length ? waiting : active).slice(0, 3).map((d) => <DonationRow key={d.id} d={d} />)}</ul></Section>}
              <Section title="Patients asking for equipment" to="/patients" link="See all requests">
                {patients.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{patients.slice(0, 3).map((r) => <NeedCard key={r.id} r={r} />)}</div> : <Empty title="No open patient requests right now" />}
              </Section>
              <Section title="Equipment needed" to="/donate" link="See the full catalogue"><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{needed.map((t) => <TypeCard key={t.id} type={t} category={categories.find((c) => c.id === t.category_id).name} />)}</div></Section>
              {partners.length > 0 && <Section title="Facilities that need donations" to="/hospitals" link="See all hospitals"><div className="grid gap-5 md:grid-cols-2">{partners.map((f) => <FacilityCard key={f.id} f={f} canDonate />)}</div></Section>}
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
