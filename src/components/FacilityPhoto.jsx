import { useState } from 'react';
import { Building2 } from 'lucide-react';
import credits from '@/lib/place-credits.json';
import { placeUrl } from '@/lib/photos';

const creditFor = (f) => (f.photo ? null : credits.find((c) => c.id === f.id));
/** The hospital's own photo, else an openly licensed one of that same hospital, else a plain panel. Never a stand-in. */
export default function FacilityPhoto({ f, small, className = '' }) {
  const [failed, setFailed] = useState('');
  const credit = creditFor(f);
  const src = f.photo || (credit && placeUrl(f.id));
  if (!src || failed === src) {
    return <div className={`flex flex-col items-center justify-center gap-2 bg-mist text-teal ${className}`}><Building2 className={small ? 'h-8 w-8' : 'h-12 w-12'} strokeWidth={1.3} aria-hidden />{!small && <span className="text-sm text-ink-soft">{f.sample ? 'Sample facility' : 'No photo yet'}</span>}</div>;
  }
  return (
    <div className={`overflow-hidden bg-mist ${className}`}>
      <img src={src} alt={small ? '' : credit?.alt ?? f.name} loading="lazy" onError={() => setFailed(src)} className="h-full w-full object-cover" />
    </div>
  );
}
export function PlaceCredit({ f }) {
  const c = creditFor(f);
  if (!c) return null;
  return <figcaption className="mt-2 text-sm text-ink-soft">{c.alt}{c.year && `, ${c.year}`}. Photo: <a className="link" href={c.page} target="_blank" rel="noreferrer">{c.author}</a>, <a className="link" href={c.licence_url} target="_blank" rel="noreferrer">{c.licence}</a>, cropped.</figcaption>;
}
