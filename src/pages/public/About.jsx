import { api } from '@/api/client';
import { useLoad } from '@/lib/hooks';
import { Notice, PageHead } from '@/components/ui/common';
import credits from '@/lib/photo-credits.json';
import places from '@/lib/place-credits.json';

const Section = ({ title, children }) => <section className="flex flex-col gap-3 text-lg"><h2 className="heading">{title}</h2>{children}</section>;
export function About() {
  const { data } = useLoad(() => api.get('/status'), []);
  return (
    <div className="page-narrow">
      <PageHead title="Safety and privacy">How we keep people and equipment safe, in plain words.</PageHead>
      <Section title="Every donation is checked">
        <p>We review each account, request and item. A match then needs two more checks: that the item suits the person, and that the item itself is safe.</p>
        <p>Some equipment, such as splints and wheelchairs, must be fitted by a health professional. Our checks do not replace that. Only a health professional whose registration we have checked can confirm that an item is suitable.</p>
      </Section>
      <Section title="What donors can see">
        <p>The type of equipment, the town, how soon it is needed, and a short text written by our reviewers. Nothing else.</p>
        <p>Names, medical reasons, documents and phone numbers are never shown to donors.</p>
      </Section>
      <Section title="Who can see medical documents">
        <p>Only you and our reviewers. Each time a reviewer opens a document, it is written in a log. You never have to upload one.</p>
      </Section>
      <Section title="What we keep, and for how long">
        <p>We use your contact details to run your account, and what you tell us about a request to check it and find equipment. Your agreement is the reason we may use health information, and you can take it back.</p>
        <ul className="list-disc space-y-2 pl-6">
          <li>Medical documents are deleted 90 days after a request closes.</li>
          <li>The reason for a request, and the patient's name, are deleted one year after it closes.</li>
          <li>Account details are kept until you delete your account.</li>
          <li>Backups are replaced after seven days.</li>
        </ul>
        <p>We never sell information or use it for advertising. The companies that host the website and send our emails handle it for us. Their computers may be outside Ghana.</p>
        <p>Your delivery place and the item are shared with a transport partner only if one is used.</p>
      </Section>
      <Section title="Your rights">
        <p>Ghana's Data Protection Act, 2012 (Act 843) protects your information. We ask for your agreement before using health information.</p>
        <p>In your settings you can correct your details, download a copy, or delete your account. If you delete it, we keep only an anonymous record that equipment changed hands.</p>
      </Section>
      <Section title="Contact us about privacy">
        <p>{data?.privacy_contact ? `Contact ${data.privacy_contact}.` : 'Log in and message the NeuroBridge team.'} You can also complain to the Data Protection Commission of Ghana.{data?.dpc_number && ` Our registration number there is ${data.dpc_number}.`}</p>
      </Section>
      <Section title="Money">
        <p>Equipment here is free. NeuroBridge takes no payments. If delivery costs something, both sides see the amount in Ghana cedis first.</p>
      </Section>
      <Notice title="NeuroBridge is not a medical service">It does not diagnose, treat or advise. For signs of a stroke, call 112 or go to the nearest hospital now.</Notice>
    </div>
  );
}
export function Credits() {
  const Line = ({ c }) => <li className="p-4"><span className="font-semibold">{c.name}</span>: <a className="link" href={c.page} target="_blank" rel="noreferrer">{c.title}</a> by {c.author}, {c.licence_url ? <a className="link" href={c.licence_url} target="_blank" rel="noreferrer">{c.licence}</a> : c.licence}. Cropped and resized.</li>;
  return (
    <div className="page-narrow">
      <PageHead title="Photo credits">Catalogue pictures show examples of each kind of equipment, not the donated items. Kinds without a photo use our own drawings.</PageHead>
      {credits.length === 0 ? <p>No catalogue photos have been added yet.</p> : (
        <ul className="card divide-y divide-line">
          {credits.map((c) => <Line key={c.id} c={c} />)}
        </ul>
      )}
      <section><h2 className="heading mb-3">Hospitals</h2><p className="mb-4 text-ink-soft">These cropped versions may be reused under the same licence as the original.</p><ul className="card divide-y divide-line">{places.map((c) => <Line key={c.id} c={c} />)}</ul></section>
      <p>Region borders on the map: <a className="link" href="https://www.geoboundaries.org" target="_blank" rel="noreferrer">geoBoundaries</a>, <a className="link" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, simplified.</p>
    </div>
  );
}
