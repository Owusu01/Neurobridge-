import { useId, useRef, useState } from 'react';
import { AlertTriangle, Check, FileText, ImagePlus, Loader2, Mic, X } from 'lucide-react';
import { uploadDocument, uploadPhoto } from '@/api/client';
import { useAction } from '@/lib/hooks';
import { useToast } from './use-toast';
import { Button } from './button';

export function Spinner({ label = 'Loading' }) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 py-24 text-ink-soft">
      <span className="h-11 w-11 animate-spin rounded-full border-4 border-line border-t-teal" />{label}
    </div>
  );
}
export function LoadError({ error, onRetry }) {
  return (
    <div role="alert" className="card px-6 py-12 text-center">
      <p className="mb-5 text-lg">{error.message}</p>
      <Button variant="outline" onClick={onRetry}>Try again</Button>
    </div>
  );
}
/** Shows loading, error or the content of a useLoad() result. */
export function Loaded({ state, label, children }) {
  if (state.data) return children(state.data);
  return state.error ? <LoadError error={state.error} onRetry={state.reload} /> : <Spinner label={label} />;
}
export function Empty({ title, children, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-field/60 bg-surface px-6 py-12 text-center">
      <p className="text-lg font-semibold">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-ink-soft">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
export function PageHead({ title, children, action }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div>
        <h1 className="title">{title}</h1>
        {children && <p className="lead mt-2">{children}</p>}
      </div>
      {action}
    </header>
  );
}
export function Notice({ tone = 'info', title, children }) {
  const style = { info: 'bg-mist text-ink', warn: 'bg-amber-soft text-amber-ink', bad: 'bg-danger-soft text-danger', good: 'bg-teal-soft text-teal-dark' }[tone];
  return (
    <div className={`rounded-2xl p-5 ${style}`}>
      {title && <p className="flex items-center gap-2 text-lg font-semibold">{tone === 'warn' && <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />}{title}</p>}
      {children && <div className={title ? 'mt-1' : ''}>{children}</div>}
    </div>
  );
}
const TONES = { teal: 'bg-teal-soft text-teal-dark', amber: 'bg-amber-soft text-amber-ink', blue: 'bg-mist text-navy', grey: 'bg-surface text-ink-soft', red: 'bg-danger-soft text-danger' };
export const Badge = ({ tone = 'grey', children }) =>
  <span className={`inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg px-2.5 py-1 text-sm font-semibold ${TONES[tone]}`}>{children}</span>;

export function Stats({ items }) {
  return (
    <dl className={`grid grid-cols-2 gap-4 ${items.length === 5 ? 'md:grid-cols-3 xl:grid-cols-5' : 'lg:grid-cols-4'}`}>
      {items.map(({ label, value, icon: Icon }) => (
        <div key={label} className="card flex flex-col justify-between gap-4 p-5">
          <dt className="flex items-start justify-between gap-2 text-ink-soft">{label}{Icon && <Icon className="h-6 w-6 shrink-0 text-teal" aria-hidden />}</dt>
          <dd className="text-4xl leading-none font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Tabs({ options, value, onChange, label }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={`min-h-11 rounded-xl border px-4 font-semibold ${value === o.value ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink-soft hover:text-ink'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------- forms ----------

const Recognition = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
/** Speak instead of type. Hidden where the browser has no speech recognition. */
function MicButton({ onText }) {
  const [listening, setListening] = useState(false);
  const ref = useRef(null);
  const { toast } = useToast();
  if (!Recognition) return null;
  const toggle = () => {
    if (listening) return ref.current.stop();
    const r = (ref.current = new Recognition());
    r.lang = 'en-GH';
    r.onresult = (e) => onText(e.results[0][0].transcript);
    r.onerror = () => toast({ title: 'We could not hear you. Check that the microphone is allowed.', variant: 'destructive' });
    r.onend = () => setListening(false);
    r.start();
    setListening(true);
    return undefined;
  };
  return (
    <Button variant={listening ? 'danger' : 'outline'} size="sm" onClick={toggle} aria-pressed={listening}>
      <Mic /> {listening ? 'Listening. Tap to stop' : 'Speak instead'}
    </Button>
  );
}

export function Field({ label, hint, options, placeholder, rows, voice, className = '', ...props }) {
  const id = useId();
  const shared = { id, className: 'input', 'aria-describedby': hint ? `${id}-hint` : undefined, ...props };
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        {label}{!props.required && <span className="font-normal text-ink-soft"> (optional)</span>}
      </label>
      {hint && <p id={`${id}-hint`} className="mb-2 text-ink-soft">{hint}</p>}
      {options ? (
        <select {...shared}>
          <option value="">{placeholder || 'Choose one'}</option>
          {options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
        </select>
      ) : rows ? <textarea rows={rows} placeholder={placeholder} {...shared} /> : <input placeholder={placeholder} {...shared} />}
      {voice && <div className="mt-2 empty:hidden"><MicButton onText={(t) => props.onChange({ target: { value: `${props.value} ${t}`.trim() } })} /></div>}
    </div>
  );
}

/** Large tappable choices. Real radio buttons underneath, so arrow keys and screen readers work. */
export function Choices({ legend, hint, options, value, onChange, columns = 1, hideLegend = false }) {
  const name = useId();
  return (
    <fieldset>
      <legend className={hideLegend ? 'sr-only' : 'mb-2 font-semibold'}>{legend}</legend>
      {hint && <p className="mb-3 text-ink-soft">{hint}</p>}
      <div className={`grid gap-3 ${{ 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' }[columns]}`}>
        {options.map((o) => (
          <label key={o.value} className="relative flex min-h-14 cursor-pointer items-center gap-4 rounded-2xl border border-field/60 bg-white px-5 py-3.5 hover:border-teal has-checked:border-teal has-checked:bg-teal-soft has-checked:ring-1 has-checked:ring-teal has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-teal">
            <input type="radio" required name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="peer absolute inset-0 cursor-pointer opacity-0" />
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-field bg-white text-transparent peer-checked:border-teal peer-checked:bg-teal peer-checked:text-white"><Check className="h-4 w-4" strokeWidth={3} aria-hidden /></span>
            <span><span className="block font-semibold">{o.label}</span>{o.hint && <span className="block text-ink-soft">{o.hint}</span>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
export const Checkbox = ({ label, hint, ...props }) => (
  <label className="flex cursor-pointer items-start gap-3">
    <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-teal" {...props} />
    <span><span className="font-semibold">{label}</span>{hint && <span className="block text-ink-soft">{hint}</span>}</span>
  </label>
);

const dropStyle = 'flex min-h-28 cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-field/70 bg-surface p-5 text-center font-semibold hover:border-teal has-focus-visible:outline-3 has-focus-visible:outline-teal';
export function PhotoPicker({ photos, onChange, max = 4 }) {
  const { busy, run } = useAction();
  const add = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const url = await run('photo', () => uploadPhoto(file));
    if (url) onChange([...photos, url]);
  };
  return (
    <div>
      <p className="mb-1.5 font-semibold">Photos <span className="font-normal text-ink-soft">(optional, up to {max})</span></p>
      <p className="mb-3 text-ink-soft">Show the whole item and any worn parts. Please leave people out.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.map((url, i) => (
          <div key={url} className="relative">
            <img src={url} alt={`Your item, photo ${i + 1}`} className="h-28 w-full rounded-2xl object-cover" />
            <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => onChange(photos.filter((p) => p !== url))} className="absolute top-1 right-1 rounded-full bg-navy p-2.5 text-white"><X className="h-4 w-4" /></button>
          </div>
        ))}
        {photos.length < max && (
          <label className={dropStyle}>
            <input type="file" accept="image/*" className="sr-only" onChange={add} disabled={Boolean(busy)} />
            {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <ImagePlus className="h-6 w-6 text-teal" aria-hidden />}{busy ? 'Adding' : 'Add photo'}
          </label>
        )}
      </div>
    </div>
  );
}
/** One picture of a building. */
export function PlacePhotoPicker({ photo, onChange }) {
  const { busy, run } = useAction();
  const add = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    const url = file && await run('photo', () => uploadPhoto(file));
    if (url) onChange(url);
  };
  return (
    <div className="flex flex-col gap-3">
      <p className="font-semibold">Photo of the building <span className="font-normal text-ink-soft">(optional)</span></p>
      <p className="text-ink-soft">Use one you took, or have permission to use. Leave out faces and patients.</p>
      {photo && <img src={photo} alt="The building photo you added" className="aspect-video w-full rounded-2xl object-cover" />}
      <div className="flex flex-wrap items-center gap-3">
        <label className={dropStyle}><input type="file" accept="image/*" className="sr-only" onChange={add} disabled={Boolean(busy)} /><ImagePlus className="h-6 w-6 text-teal" aria-hidden />{busy ? 'Adding' : photo ? 'Choose another photo' : 'Add a photo'}</label>
        {photo && <Button variant="quiet" onClick={() => onChange('')}>Remove photo</Button>}
      </div>
    </div>
  );
}
export function DocumentPicker({ purpose, label, onAdded }) {
  const { busy, run } = useAction();
  const add = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const doc = await run('doc', () => uploadDocument(file, purpose));
    if (doc) onAdded(doc);
  };
  return (
    <label className={dropStyle}>
      <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={add} disabled={Boolean(busy)} />
      {busy ? <Loader2 className="h-6 w-6 animate-spin" /> : <FileText className="h-6 w-6 text-teal" aria-hidden />}{busy ? 'Adding' : label}
      <span className="font-normal text-ink-soft">PDF or photo. Private.</span>
    </label>
  );
}
