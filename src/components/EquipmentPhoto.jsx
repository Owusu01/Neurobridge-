import { useState } from 'react';
import { Accessibility, Bath, Dumbbell, HandHeart } from 'lucide-react';
import { photoUrl } from '@/lib/photos';
import EquipmentDrawing, { hasDrawing } from './EquipmentDrawing';

const ICONS = { mobility: Accessibility, therapy: Dumbbell, daily: Bath, support: HandHeart };
const EXAMPLES = new Set(['hero-rehab', 'physio-room']);
/** The donor's own photo if there is one, else the catalogue photo or drawing for that kind of equipment. */
export default function EquipmentPhoto({ typeId, category, name, photos, className = '' }) {
  const [failed, setFailed] = useState(false);
  const own = photos?.[0];
  const Icon = ICONS[category] || Accessibility;
  if (!own && hasDrawing(typeId)) return <EquipmentDrawing id={typeId} name={name} className={className} />;
  if (failed && !own) {
    return <div className={`flex items-center justify-center bg-mist text-teal ${className}`}><Icon className="h-2/5 max-h-20 w-2/5" strokeWidth={1.3} aria-hidden /></div>;
  }
  return (
    <img src={own || photoUrl(typeId)} alt={own ? name : EXAMPLES.has(typeId) ? name : `Example of: ${name}`} loading="lazy"
      onError={() => setFailed(true)} className={`bg-mist object-cover ${className}`} />
  );
}
