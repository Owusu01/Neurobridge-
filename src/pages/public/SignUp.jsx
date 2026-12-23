import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';
import { DONOR_TYPES, FACILITY_TYPES, RECIPIENT_TYPES, REGIONS } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { PREVIEW } from '@/lib/photos';
import Logo from '@/components/Logo';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import { Button, ButtonLink } from '@/components/ui/button';
import { Checkbox, Choices, Field } from '@/components/ui/common';

const EMPTY = {
  full_name: '', birth_date: '', country: 'Ghana', region: '', town: '', phone: '', email: '', password: '', role: '', account_type: '',
  org_name: '', facility_id: '', facility_name: '', facility_type: '', facility_region: '', facility_town: '', department: '', position: '', official_contact: '', consent: false,
};

const SAMPLE = { full_name: 'Adwoa Sample', birth_date: '1980-05-01', region: 'Ashanti', town: 'Kumasi', phone: '020 000 0000', email: 'adwoa@example.com', password: 'not-used-here' };

export default function SignUp() {
  const [params] = useSearchParams();
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const [step, setStep] = useState(0);
  const [f, setF] = useState(() => ({
    ...EMPTY, ...(PREVIEW && SAMPLE), role: ['donor', 'recipient'].includes(params.get('role')) ? params.get('role') : '', account_type: params.get('type') === 'hospital' ? 'hospital' : '',
  }));
  const headRef = useRef(null);
  const first = useRef(true);
  const invite = params.get('invite') ?? '';
  const status = useLoad(() => api.get('/status'), []);
  useEffect(() => { // moves screen readers and keyboards to the new question
    if (first.current) { first.current = false; return; }
    window.scrollTo(0, 0);
    headRef.current.focus();
  }, [step]);

  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const kind = [...DONOR_TYPES, ...RECIPIENT_TYPES].find((t) => t.value === f.account_type);
  const steps = ['name', 'place', 'contact', 'role', 'type', ...(kind?.org ? ['org'] : []), ...(kind?.facility ? ['facility'] : []), 'consent'];
  const name = steps[step];

  const next = async (e) => {
    e.preventDefault();
    if (name === 'contact') {
      const r = await run('email', () => api.post('/auth/check-email', { email: f.email }));
      if (!r) return;
      if (r.taken) { await run('taken', () => Promise.reject(new Error('That email already has an account. Please log in instead.'))); return; }
    }
    if (step < steps.length - 1) { setStep(step + 1); return; }
    const user = await run('save', () => api.post('/auth/register', { ...f, invite, facility_id: f.facility_id === 'new' ? '' : f.facility_id }));
    if (user) { setUser(user); navigate('/', { replace: true }); }
  };

  const screens = {
    name: ['Let\'s start with you', <>
      <Field label="Full name" required minLength={2} maxLength={100} autoComplete="name" {...bind('full_name')} />
      <Field label="Date of birth" type="date" required autoComplete="bday" hint="You must be 18 or older. A caregiver can register for someone else." {...bind('birth_date')} />
    </>],
    place: ['Where do you live?', <>
      <Field label="Country" required maxLength={60} autoComplete="country-name" {...bind('country')} />
      {f.country.trim().toLowerCase() === 'ghana' ? <Field label="Region" required options={REGIONS} {...bind('region')} /> : <Field label="Region or state" required {...bind('region')} />}
      <Field label="City or town" required minLength={2} maxLength={80} autoComplete="address-level2" {...bind('town')} />
    </>],
    contact: ['How can we reach you?', <>
      <Field label="Phone number" type="tel" required minLength={7} maxLength={30} autoComplete="tel" hint="Only the NeuroBridge team can see it." {...bind('phone')} />
      <Field label="Email" type="email" required autoComplete="email" {...bind('email')} />
      {PREVIEW ? <p className="rounded-2xl bg-mist p-4">This is a preview, so there is no password. Please keep the sample details.</p>
        : <Field label="Password" type="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters." {...bind('password')} />}
    </>],
    role: ['How would you like to use NeuroBridge?', <RoleCards value={f.role} onChange={(role) => setF({ ...f, role, account_type: role === f.role ? f.account_type : '' })} />],
    type: [f.role === 'donor' ? 'Who is donating?' : 'Who needs the equipment?',
      <Choices hideLegend legend="Account type" options={f.role === 'donor' ? DONOR_TYPES : RECIPIENT_TYPES} value={f.account_type} onChange={(account_type) => setF({ ...f, account_type })} />],
    org: ['About your organisation', <Field label="Organisation name" required minLength={2} maxLength={120} autoComplete="organization" {...bind('org_name')} />],
    facility: ['About your facility', <FacilityFields f={f} setF={setF} bind={bind} />],
    consent: ['How we use your information', <>
      <ul className="flex flex-col gap-3 text-lg">
        {(f.role === 'recipient'
          ? ['We use what you tell us to check requests and find equipment.', 'Donors never see your name, reason or documents.', 'You can download or delete your information at any time.']
          : ['We use what you tell us to match and deliver donations.', 'Recipients see your name only if you choose to share it.', 'You can download or delete your information at any time.'])
          .map((t) => <li key={t} className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-teal" aria-hidden />{t}</li>)}
      </ul>
      <Checkbox required checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })}
        label={f.role === 'recipient' ? 'I agree that NeuroBridge may use my information, including health information I give, for this.' : 'I agree that NeuroBridge may use my information for this.'} />
      {!PREVIEW && <p><Link to="/about" target="_blank" className="link">Read the full privacy information</Link></p>}
    </>],
  };
  const wide = name === 'role';
  if (status.data && !status.data.open && !invite) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-6 px-4 py-12">
        <Logo />
        <h1 className="title">NeuroBridge opens soon</h1>
        <p className="text-lg">We are finishing our safety and privacy checks before anyone gives or asks for equipment.</p>
        {status.data.privacy_contact && <p className="text-lg">Questions? Contact {status.data.privacy_contact}.</p>}
        <ButtonLink to="/hospitals" size="lg">See the hospital directory</ButtonLink>
      </main>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="mx-auto flex w-full max-w-3xl items-center justify-between px-4 py-4">
        <Link to="/" aria-label="NeuroBridge home"><Logo /></Link>
        <Link to="/login" className="flex min-h-11 items-center font-semibold text-teal">Log in</Link>
      </header>
      <div className="mx-auto w-full max-w-3xl px-4">
        <div role="progressbar" aria-label="Sign up progress" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1} className="h-2 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-teal transition-[width] duration-300" style={{ width: `${((step + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <main className={`mx-auto w-full flex-1 px-4 py-10 ${wide ? 'max-w-3xl' : 'max-w-lg'}`}>
        <h1 ref={headRef} tabIndex={-1} className="title mb-7 outline-none">{screens[name][0]}</h1>
        <form onSubmit={next} className="flex flex-col gap-6">
          {screens[name][1]}
          <div className="mt-2 flex gap-3">
            {step > 0 && <Button variant="outline" size="lg" onClick={() => setStep(step - 1)}><ArrowLeft />Back</Button>}
            <Button type="submit" size="lg" className="flex-1" disabled={Boolean(busy)}>{step === steps.length - 1 ? 'Create my account' : 'Continue'}</Button>
          </div>
        </form>
      </main>
    </div>
  );
}

function RoleCards({ value, onChange }) {
  return (
    <fieldset className="grid gap-5 sm:grid-cols-2">
      <legend className="sr-only">How would you like to use NeuroBridge?</legend>
      {[['donor', 'I want to donate', 'Help stroke survivors and rehabilitation facilities get the equipment they need.', 'wheelchair', 'mobility'],
        ['recipient', 'I need rehabilitation support', 'Find equipment and ask for support for your recovery, or for someone you care for.', 'hero-rehab', 'therapy']].map(([v, title, text, photo, cat]) => (
        <label key={v} className="relative flex cursor-pointer overflow-hidden rounded-3xl border-2 border-line bg-white transition-colors hover:border-teal has-checked:border-teal has-checked:bg-teal-soft has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal sm:flex-col">
          <input type="radio" name="role" required value={v} checked={value === v} onChange={() => onChange(v)} className="peer absolute inset-0 cursor-pointer opacity-0" />
          <EquipmentPhoto typeId={photo} category={cat} name="" className="w-32 shrink-0 sm:aspect-[4/3] sm:w-full" />
          <span className="block p-5"><span className="block pr-8 text-xl leading-snug font-semibold sm:pr-0">{title}</span><span className="mt-1.5 block text-ink-soft">{text}</span></span>
          <span className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full border-2 border-field bg-white text-transparent peer-checked:border-teal peer-checked:bg-teal peer-checked:text-white"><Check className="h-5 w-5" strokeWidth={3} aria-hidden /></span>
        </label>
      ))}
    </fieldset>
  );
}

function FacilityFields({ f, setF, bind }) {
  const { data } = useLoad(() => api.get('/facilities'), []);
  const listed = (data ?? []).filter((x) => !x.sample).map((x) => ({ value: x.id, label: `${x.name}, ${x.town}` }));
  const isNew = f.facility_id === 'new';
  return (
    <>
      <Field label="Facility" required hint="We check that you represent it before opening its account." options={[...listed, { value: 'new', label: 'My facility is not listed' }]}
        value={f.facility_id || (f.facility_name ? 'new' : '')} onChange={(e) => setF({ ...f, facility_id: e.target.value })} />
      {isNew && <>
        <Field label="Facility name" required minLength={3} maxLength={120} {...bind('facility_name')} />
        <Field label="Type of facility" required options={FACILITY_TYPES} {...bind('facility_type')} />
        <Field label="Facility region" required options={REGIONS} {...bind('facility_region')} />
        <Field label="Facility town" required minLength={2} maxLength={80} {...bind('facility_town')} />
      </>}
      <Field label="Your department" required minLength={2} maxLength={100} placeholder="Physiotherapy" {...bind('department')} />
      <Field label="Your position" required minLength={2} maxLength={100} {...bind('position')} />
      <Field label="Official contact" required minLength={5} maxLength={200} hint="A work email or phone number we can use to confirm your role." {...bind('official_contact')} />
    </>
  );
}
