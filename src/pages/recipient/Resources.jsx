import { Phone } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Notice, PageHead } from '@/components/ui/common';
import { useAuth } from '@/lib/AuthContext';

const SIGNS = [['Balance', 'Sudden loss of balance'], ['Eyes', 'Sudden trouble seeing'], ['Face', 'One side of the face droops'], ['Arms', 'One arm is weak or drops'], ['Speech', 'Speech is slurred or strange'], ['Time', 'Call 112 right away']];
const LINKS = [
  ['World Stroke Organization', 'Life after stroke, and support for survivors and caregivers', 'https://www.world-stroke.org'],
  ['World Health Organization: rehabilitation', 'What rehabilitation is and who it helps', 'https://www.who.int/news-room/fact-sheets/detail/rehabilitation'],
  ['World Health Organization: assistive technology', 'Wheelchairs, walking aids and other equipment', 'https://www.who.int/news-room/fact-sheets/detail/assistive-technology'],
];
const Tips = ({ title, items }) => <section className="card p-6"><h2 className="heading">{title}</h2><ul className="mt-4 flex list-disc flex-col gap-3 pl-6 text-lg marker:text-teal">{items.map((i) => <li key={i}>{i}</li>)}</ul></section>;
export default function Resources() {
  const { user } = useAuth();
  return (
    <div className="page-narrow">
      <PageHead title="Rehabilitation resources">Simple information for survivors and caregivers. It does not replace advice from your own health team.</PageHead>
      <section className="rounded-2xl bg-danger-soft p-6">
        <h2 className="heading text-danger">Signs of a stroke</h2>
        <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4 text-lg sm:grid-cols-3">{SIGNS.map(([k, v]) => <div key={k}><dt className="font-bold">{k}</dt><dd>{v}</dd></div>)}</dl>
        <a href="tel:112" className="mt-6 inline-flex min-h-14 items-center gap-3 rounded-xl bg-danger px-7 text-xl font-semibold text-white"><Phone aria-hidden />Call 112</a>
      </section>
      <Tips title="Questions to ask your therapist" items={['Which equipment is right for me now?', 'What size and height should it be?', 'Can you show me and my caregiver how to use it?', 'When should I stop using it, or change it?']} />
      <Tips title="Before you use donated equipment" items={['Ask a health professional to check that it fits you.', 'Look for cracks, loose screws and worn rubber tips.', 'Test the brakes before you sit in a wheelchair.', 'Have someone beside you the first time.', 'Stop if it hurts or feels unsteady.']} />
      <Tips title="For caregivers" items={['Learn safe ways to lift and move someone from a therapist.', 'Give the person time to do what they can.', 'Speak slowly, with one question at a time.', 'Rest too, and ask for help when you need it.']} />
      <section><h2 className="heading">Learn more</h2><ul className="card mt-4 divide-y divide-line">{LINKS.map(([t, d, href]) => <li key={href} className="p-5"><a className="link text-lg" href={href} target="_blank" rel="noreferrer">{t}</a><p className="text-ink-soft">{d}</p></li>)}</ul></section>
      <Notice title="Find a physiotherapy service near you">Our directory lists hospitals that report stroke or physiotherapy care.</Notice>
      <ButtonLink to="/hospitals" size="lg" variant={user ? 'outline' : 'primary'}>Open the hospital directory</ButtonLink>
    </div>
  );
}
