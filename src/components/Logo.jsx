/** The arch is a bridge, its ends are nerve cells reaching each other, and the figure it carries is a person with open arms. */
export function LogoMark({ className = 'h-10 w-10', onDark = false }) {
  const line = onDark ? '#ffffff' : '#0b2545';
  const dot = onDark ? '#35c9bd' : '#0a706b';
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <g fill="none" stroke={line} strokeWidth="3.2" strokeLinecap="round">
        <path d="M6 37C9 22 16 17 24 17s15 5 18 20" />
        <path d="M6 37h36M15 22.500V37M33 22.500V37" />
      </g>
      <circle cx="24" cy="8.500" r="4.600" fill={dot} />
      <circle cx="6" cy="37" r="3.800" fill={dot} />
      <circle cx="42" cy="37" r="3.800" fill={dot} />
    </svg>
  );
}
export default function Logo({ onDark = false }) {
  return (
    <span className={`flex items-center gap-2.5 text-xl font-bold tracking-[-0.02em] ${onDark ? 'text-white' : 'text-navy'}`}>
      <LogoMark onDark={onDark} className="h-9 w-9" /> NeuroBridge
    </span>
  );
}
