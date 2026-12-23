import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, CircleCheck, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { REGIONS, URGENCY } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import EquipmentPhoto from '@/components/EquipmentPhoto';
import { Button, ButtonLink } from '@/components/ui/button';
import { Choices, DocumentPicker, Field, Loaded } from '@/components/ui/common';

export default function RequestForm() {
  const state = useLoad(() => Promise.all([api.get('/catalogue'), api.get('/caregivers')]), []);
  return <div className="page-narrow"><Loaded state={state} label="Loading the form">{([catalogue, { patients }]) => <Form {...catalogue} patients={patients} />}</Loaded></div>;
}

const YES_NO = [{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }];
function Form({ categories, types, patients }) {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const { busy, run } = useAction();
  const wanted = types.find((t) => t.id === params.get('type'));
  const [step, setStep] = useState(wanted ? 1 : 0);
  const [sent, setSent] = useState(null);
  const [category, setCategory] = useState(wanted?.category_id ?? '');
  const [doc, setDoc] = useState(null);
  const caregiver = user.account_type === 'caregiver';
  const [f, setF] = useState({
    type_id: wanted?.id ?? '', quantity: 1, patient_id: '', patient_name: '', region: REGIONS.includes(user.region) ? user.region : '', town: user.town, at_home: '', recommended: '', urgency: '', reason: '',
  });
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  const headRef = useRef(null);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } window.scrollTo(0, 0); headRef.current?.focus(); }, [step, sent]);
  const type = types.find((t) => t.id === f.type_id);
  const people = [{ value: '', label: caregiver ? 'Someone else I care for' : 'Me' }, ...patients.map((p) => ({ value: p.patient_id, label: p.full_name }))];

  const next = async (e) => {
    e.preventDefault();
    if (step < 3) { setStep(step + 1); return; }
    const rows = await run('send', () => api.post('/requests', { ...f, quantity: Number(f.quantity), at_home: f.at_home === 'yes', document_id: doc?.id }));
    if (rows) setSent(rows[0]);
  };

  if (sent) {
    return (
      <div role="status" className="card flex flex-col items-center gap-5 p-8 text-center">
        <CircleCheck className="h-16 w-16 text-teal" aria-hidden />
        <h1 ref={headRef} tabIndex={-1} className="title outline-none">We have your request</h1>
        <p className="text-lg">Your reference is</p>
        <p className="rounded-2xl bg-mist px-7 py-4 text-3xl font-bold tracking-wide">{sent.reference}</p>
        <p className="max-w-md text-lg text-ink-soft">Our team will check it. We will tell you here and by email what happens next.</p>
        <div className="flex flex-wrap justify-center gap-3"><ButtonLink size="lg" to={`/requests/${sent.id}`}>Follow my request</ButtonLink><ButtonLink size="lg" variant="outline" to="/">My dashboard</ButtonLink></div>
      </div>
    );
  }
  const titles = ['What do you need?', 'Who is it for, and where?', 'A few quick questions', 'Check and send'];
  return (
    <>
      <div>
        <p className="mb-2 text-ink-soft">Step {step + 1} of 4</p>
        <h1 ref={headRef} tabIndex={-1} className="title outline-none">{titles[step]}</h1>
      </div>
      <form onSubmit={next} className="flex flex-col gap-7">
        {step === 0 && (!category ? <ul className="flex flex-col gap-3">
          {categories.map((c) => (
            <li key={c.id}><button type="button" onClick={() => setCategory(c.id)} className="card flex w-full items-center gap-4 p-5 text-left hover:border-teal">
              <span className="flex-1"><span className="block text-xl font-semibold">{c.name}</span><span className="text-ink-soft">{types.filter((t) => t.category_id === c.id).slice(0, 3).map((t) => t.name).join(', ')}</span></span>
              <ChevronRight className="h-6 w-6 shrink-0 text-teal" aria-hidden />
            </button></li>
          ))}
        </ul> : (
          <fieldset>
            <legend className="sr-only">Equipment</legend>
            <Button variant="quiet" className="mb-4 -ml-3" onClick={() => { setCategory(''); setF({ ...f, type_id: '' }); }}><ArrowLeft />{categories.find((c) => c.id === category).name}</Button>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {types.filter((t) => t.category_id === category).map((t) => (
                <label key={t.id} className="relative cursor-pointer overflow-hidden rounded-2xl border-2 border-line bg-white hover:border-teal has-checked:border-teal has-checked:bg-teal-soft has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal">
                  <input type="radio" name="type" required value={t.id} checked={f.type_id === t.id} onChange={() => setF({ ...f, type_id: t.id })} className="peer absolute inset-0 cursor-pointer opacity-0" />
                  <EquipmentPhoto typeId={t.id} category={t.category_id} name={t.name} className="aspect-square w-full" />
                  <span className="block p-3 text-lg leading-snug font-semibold">{t.name}</span>
                  <span className="absolute top-2 right-2 hidden h-9 w-9 items-center justify-center rounded-full bg-teal text-white peer-checked:flex"><Check className="h-5 w-5" strokeWidth={3} aria-hidden /></span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        {step === 1 && <>
          {patients.length > 0 && <Choices legend="Who is it for?" options={people} value={f.patient_id} onChange={(patient_id) => setF({ ...f, patient_id })} />}
          {caregiver && !f.patient_id && <Field label="Their name" maxLength={100} hint="Private. Only our reviewers see it." {...bind('patient_name')} />}
          <Field label="Region" required options={REGIONS} {...bind('region')} />
          <Field label="Town" required minLength={2} maxLength={80} {...bind('town')} />
          <Field label="How many?" type="number" min="1" max="10" required inputMode="numeric" {...bind('quantity')} />
        </>}
        {step === 2 && <>
          <Choices legend={caregiver ? 'Is the person recovering at home?' : 'Are you recovering at home?'} columns={2} options={YES_NO} value={f.at_home} onChange={(at_home) => setF({ ...f, at_home })} />
          <Choices legend="Did a doctor or therapist recommend this?" columns={3} options={[...YES_NO, { value: 'unsure', label: 'Not sure' }]} value={f.recommended} onChange={(recommended) => setF({ ...f, recommended })} />
          <Choices legend="How soon is it needed?" options={URGENCY} value={f.urgency} onChange={(urgency) => setF({ ...f, urgency })} />
        </>}
        {step === 3 && <>
          <section className="card flex items-center gap-5 p-4"><EquipmentPhoto typeId={type.id} category={type.category_id} name={type.name} className="h-24 w-24 shrink-0 rounded-xl" /><div><p className="text-xl font-semibold">{type.name}{f.quantity > 1 && ` × ${f.quantity}`}</p><p className="text-ink-soft">{f.town}, {f.region}</p></div></section>
          <Field label="Why is it needed?" rows={4} maxLength={2000} voice hint="Private. Only our reviewers read this. Donors never do." {...bind('reason')} />
          <div>
            <p className="font-semibold">Prescription or recommendation <span className="font-normal text-ink-soft">(optional)</span></p>
            <p className="mb-3 text-ink-soft">You can send your request without one.</p>
            {doc ? <p className="card flex items-center justify-between gap-3 p-4"><span className="break-all">{doc.name}</span><Button variant="quiet" size="sm" onClick={() => setDoc(null)}><X />Remove</Button></p> : <DocumentPicker purpose="request" label="Add a document" onAdded={setDoc} />}
          </div>
        </>}
        <div className="flex gap-3">
          {step > 0 && <Button variant="outline" size="lg" onClick={() => setStep(step - 1)}><ArrowLeft />Back</Button>}
          {!(step === 0 && !category) && <Button type="submit" size="lg" className="flex-1" disabled={Boolean(busy)}>{step === 3 ? 'Send my request' : 'Continue'}</Button>}
        </div>
      </form>
    </>
  );
}
