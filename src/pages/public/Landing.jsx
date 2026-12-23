import { ArrowRight } from 'lucide-react';
import { api } from '@/api/client';
import { useLoad } from '@/lib/hooks';
import { plural } from '@/lib/format';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import GhanaMap from '@/components/GhanaMap';
import { ButtonLink } from '@/components/ui/button';
import { TextLink } from '@/components/cards';
import { useNavigate } from 'react-router-dom';

const WAYS = [
  ['I want to donate', 'Give a wheelchair, walking frame or other equipment you no longer need.', ['Tell us what you have', 'We check it and find who needs it', 'Hand it over and see it arrive'], '/signup?role=donor', 'Donate equipment'],
  ['I need equipment', 'For stroke survivors at home, and the people who care for them.', ['Choose what you need', 'We check your request in private', 'Follow it until it reaches you'], '/signup?role=recipient', 'Request equipment'],
  ['I represent a hospital', 'For hospitals and rehabilitation centres across Ghana.', ['Register your facility', 'List everything your unit needs', 'Track deliveries and inventory'], '/signup?role=recipient&type=hospital', 'Register a facility'],
];

export default function Landing() {
  const navigate = useNavigate();
  const catalogue = useLoad(() => api.get('/catalogue'), []);
  const facilities = useLoad(() => api.get('/facilities'), []);
  const real = facilities.data?.filter((f) => !f.sample) ?? [];
  const strip = ['wheelchair', 'walking-frame', 'hand-splint', 'therapy-ball', 'arm-sling', 'commode']
    .map((id) => catalogue.data?.types.find((t) => t.id === id)).filter(Boolean);
  return (
    <>
      <section className="overflow-hidden bg-mist">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-8 lg:grid-cols-[1fr_1.05fr] lg:py-20">
          <div>
            <h1 className="text-[2.6rem] leading-[1.04] font-bold tracking-[-0.03em] sm:text-6xl">Together, we bridge the gap to recovery.</h1>
            <p className="mt-5 max-w-xl text-xl text-ink-soft">NeuroBridge brings donated rehabilitation equipment to stroke survivors, hospitals and rehabilitation centres in Ghana.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink to="/signup" size="lg">Sign up</ButtonLink>
              <ButtonLink to="/login" size="lg" variant="outline">Log in</ButtonLink>
            </div>
          </div>
          <HeroBridge />
        </div>
      </section>

      <section aria-labelledby="ways" className="mx-auto max-w-7xl px-4 py-16 sm:px-8 lg:py-24">
        <h2 id="ways" className="title">How can we help you?</h2>
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {WAYS.map(([title, text, steps, to, action], i) => (
            <article key={title} className={`flex flex-col gap-5 rounded-3xl p-7 ${i === 1 ? 'bg-navy text-white' : 'bg-surface'}`}>
              <div><h3 className="text-2xl">{title}</h3><p className={`mt-2 text-lg ${i === 1 ? 'text-white/85' : 'text-ink-soft'}`}>{text}</p></div>
              <ol className="flex flex-col gap-3">
                {steps.map((s, n) => (
                  <li key={s} className="flex items-center gap-3 text-lg"><span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-semibold ${i === 1 ? 'bg-aqua text-navy' : 'bg-white text-teal'}`}>{n + 1}</span>{s}</li>
                ))}
              </ol>
              <ButtonLink to={to} size="lg" variant={i === 1 ? 'light' : 'navy'} className="mt-auto w-full">{action}</ButtonLink>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="kinds" className="bg-surface py-16 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <h2 id="kinds" className="title">Equipment that helps people recover</h2>
          <p className="lead mt-3">We accept {catalogue.data ? catalogue.data.types.length : 'many'} kinds of equipment, from walking frames to hand splints.</p>
          <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3">
            {strip.map((t) => (
              <li key={t.id} className="overflow-hidden rounded-2xl bg-white shadow-card">
                <EquipmentPhoto typeId={t.id} category={t.category_id} name={t.name} className="aspect-[4/3] w-full" />
                <p className="p-4 text-lg leading-snug font-semibold">{t.name}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-labelledby="map" className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-16 sm:px-8 lg:grid-cols-2 lg:py-24">
        <div>
          <h2 id="map" className="title">A directory of stroke care in Ghana</h2>
          <p className="lead mt-3">See which hospitals report stroke or physiotherapy services, with a source for each fact.</p>
          <p className="mt-4 text-ink-soft">{real.length ? `${plural(real.length, 'hospital')} listed from public sources. A hospital becomes a partner only after its own staff register.` : ''}</p>
          <ButtonLink to="/hospitals" variant="outline" className="mt-6">Open the directory <ArrowRight /></ButtonLink>
        </div>
        <GhanaMap facilities={real} town="" onTown={() => navigate('/hospitals')} />
      </section>

      <section aria-labelledby="safe" className="bg-teal-soft py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-2">
          <EquipmentPhoto typeId="physio-room" category="therapy" name="A physiotherapy room with treatment beds" className="aspect-[3/2] w-full rounded-3xl" />
          <div>
          <h2 id="safe" className="title">Checked by people, private by default</h2>
          <div className="mt-6 grid gap-6 text-lg">
            {[['Two checks before delivery', 'A reviewer confirms the item suits the person. Then the item gets a safety check.'],
              ['Patients stay private', 'Donors never see a patient\'s name, medical reason or documents.'],
              ['Always free', 'Equipment is never sold here. Report anyone who asks you for money.']].map(([t, d]) => (
              <div key={t}><h3 className="text-xl">{t}</h3><p className="mt-2">{d}</p></div>
            ))}
          </div>
          <p className="mt-6"><TextLink to="/about">Read about safety and privacy</TextLink></p>
          </div>
        </div>
      </section>
    </>
  );
}

/** The brand idea as a picture: equipment on one bank, recovery on the other, and the bridge between them. */
function HeroBridge() {
  return (
    <div className="relative mx-auto grid w-full max-w-2xl grid-cols-[1fr_1.25fr] items-end gap-6 pb-10 sm:gap-12">
      <EquipmentPhoto typeId="wheelchair" category="mobility" name="Wheelchair" className="aspect-[4/5] w-full rounded-3xl shadow-card" />
      <EquipmentPhoto typeId="hero-rehab" category="therapy" name="One person holding another's hand" className="aspect-[4/5] w-full rounded-3xl shadow-card" />
      <svg viewBox="0 0 600 150" className="absolute inset-x-0 bottom-0 w-full" aria-hidden>
        <path d="M70 122C150 20 450 20 530 122" fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" />
        <path d="M70 122C150 20 450 20 530 122M70 122H530M185 65v57M300 46v76M415 65v57" fill="none" stroke="#0b2545" strokeWidth="6" strokeLinecap="round" />
        {[[70, 122], [530, 122], [300, 46]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="14" fill="#0a706b" stroke="#fff" strokeWidth="5" />)}
      </svg>
    </div>
  );
}
