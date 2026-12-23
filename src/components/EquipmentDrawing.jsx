/**
 * Line drawings for equipment we have no openly licensed photo of.
 * Navy is the frame, teal is the part a person holds or sits on.
 */
const N = { stroke: '#0b2545' };
const T = { stroke: '#0a706b' };
const DRAWINGS = {
  'transfer-board': <><path {...N} d="M22 84h42v22M22 84v22M22 70h42v14M96 88h42v18M96 88v18M138 52v36" /><path d="M42 66c22-10 54-10 76 6l-4 9c-20-13-48-13-68-5z" fill="#fff" {...T} /><path {...T} d="M54 69l9-3M96 68l9 4" /></>,
  'parallel-bars': <><path {...T} strokeWidth="5" d="M20 44h96M44 32h96" /><path {...N} d="M32 44v56M104 44v56M56 32v56M128 32v56M22 100h20M94 100h20M46 88h20M118 88h20M32 100l24-12M104 100l24-12" /></>,
  'resistance-bands': <><path {...T} strokeWidth="6" d="M44 38c-14 30 4 52 36 52s50-22 36-52" /><path {...N} d="M44 38l-14-14M44 38l12-18M30 24l26-4M116 38l14-14M116 38l-12-18M130 24l-26-4" /><path {...N} strokeWidth="6" d="M28 23l29-4M132 23l-29-4" /></>,
  'pedal-exerciser': <><path {...N} d="M36 98h88M48 98l32-46 32 46M60 98v6M100 98v6" /><circle cx="80" cy="54" r="13" fill="#fff" {...N} /><path {...N} d="M80 54l22-16M80 54L58 70" /><path {...T} strokeWidth="7" d="M94 36h20M46 72h20" /></>,
  'balance-board': <><path d="M58 76a22 22 0 0 0 44 0z" fill="#fff" {...N} /><path d="M24 62l112 0a4 4 0 0 1 0 12H24a4 4 0 0 1 0-12z" fill="#fff" {...T} /><path {...N} d="M30 98h100M34 88c-4-3-7-6-8-10M126 88c4-3 7-6 8-10" /></>,
  'shower-chair': <><path {...N} d="M52 66l-8 38M108 66l8 38M60 66v30M100 66v30M47 88h66M54 26v34M106 26v34" /><rect x="50" y="24" width="60" height="20" rx="6" fill="#fff" {...T} /><rect x="44" y="58" width="72" height="11" rx="5" fill="#fff" {...T} /><path {...T} d="M62 63.500h4M78 63.500h4M94 63.500h4" /></>,
  commode: <><path {...N} d="M46 22v82M114 22v82M46 48h-8v18M114 48h8v18M46 92h68" /><rect x="46" y="22" width="68" height="20" rx="5" fill="#fff" {...T} /><rect x="42" y="58" width="76" height="9" rx="4" fill="#fff" {...T} /><path d="M60 67h40l-5 19H65z" fill="#fff" {...N} /><path {...T} strokeWidth="5" d="M34 48h14M112 48h14" /></>,
  'adaptive-utensils': <><path {...N} d="M48 54V20M40 20v14c0 7 16 7 16 0V20M84 54V42" /><ellipse cx="84" cy="30" rx="9" ry="13" fill="#fff" {...N} /><path d="M116 54V20c10 4 12 18 8 34z" fill="#fff" {...N} /><g fill="#fff" {...T}><rect x="40" y="54" width="16" height="50" rx="8" /><rect x="76" y="54" width="16" height="50" rx="8" /><rect x="112" y="54" width="16" height="50" rx="8" /></g><path {...T} d="M44 68h8M44 78h8M44 88h8M80 68h8M80 78h8M80 88h8M116 68h8M116 78h8M116 88h8" /></>,
  'dressing-aid': <><path {...N} strokeWidth="4" d="M34 92l62-54" /><path {...N} d="M96 38l4-15M96 38l15-3M100 23l8 2M111 35l-1-8" /><path {...T} strokeWidth="8" d="M27 98l12-10" /><path {...T} d="M41 86c7 2 9 8 6 14" /><rect x="78" y="88" width="26" height="14" rx="7" fill="#fff" {...T} /><path {...N} d="M104 95h16c14-4 14 6 24 0-10-6-10 4-24 0" /></>,
  'raised-toilet-seat': <><path d="M52 74h58c0 18-12 24-18 26v6H66v-6c-8-4-14-12-14-26z" fill="#fff" {...N} /><path d="M104 74V30h20v44" fill="#fff" {...N} /><path d="M44 58h66v16H50c-4 0-6-6-6-16z" fill="#fff" {...T} /><path {...T} d="M42 56h70" strokeWidth="5" /><path {...T} strokeWidth="5" d="M56 36h32" /><path {...N} d="M62 36v20M84 36v20" /></>,
  afo: <><path d="M66 18h26c2 24 0 40 0 54 0 8 6 11 16 13l18 5c7 2 8 12 0 12H70c-8 0-10-6-8-14 5-22 6-40 4-70z" fill="#fff" {...N} /><path {...T} strokeWidth="7" d="M66 32h27M72 72l22-8" /><path {...T} d="M68 24v0M62 94c10 4 50 2 66 2" /></>,
};
export const hasDrawing = (id) => id in DRAWINGS;
export default function EquipmentDrawing({ id, name, className }) {
  return (
    <svg viewBox="0 0 160 120" role="img" aria-label={`Drawing of: ${name}`} preserveAspectRatio="xMidYMid meet"
      className={`bg-mist ${className}`} fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {DRAWINGS[id]}
    </svg>
  );
}
