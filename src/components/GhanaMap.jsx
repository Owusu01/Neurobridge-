import { TOWNS } from '@shared/options.js';
import regions from '@/lib/ghana.json';
import { plural } from '@/lib/format';

const W = 380;
const S = W / 4.65; // pixels per degree
const x = (lon) => (lon + 3.36) * S;
const y = (lat) => (11.28 - lat) * S;
const H = y(4.62);
const shapes = regions.map(({ name, rings }) => ({ name, d: rings.map((ring) => `M${ring.map(([lon, lat]) => `${x(lon).toFixed(1)},${y(lat).toFixed(1)}`).join('L')}Z`).join('') }));

/** One pin per town, because we confirm towns rather than exact positions. */
export default function GhanaMap({ facilities, town, region, onTown }) {
  const groups = Object.keys(TOWNS).map((name) => [name, facilities.filter((f) => f.town === name)]).filter(([, list]) => list.length);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto h-auto w-full max-w-64 sm:max-w-md" role="group" aria-label="Map of Ghana with facilities by town">
      {shapes.map(({ name, d }) => (
        <path key={name} d={d} fill={name === region ? '#a9dcd7' : '#e6f1f8'} stroke="#9db8cd" strokeWidth="1.2" strokeLinejoin="round"><title>{name} Region</title></path>
      ))}
      {groups.map(([name, list]) => {
        const [lat, lon] = TOWNS[name];
        const nudge = { Accra: -9, Tema: 13 }[name] ?? 0; // neighbours, or their pins would overlap
        const on = town === name;
        const label = { Accra: ['end', -20, 24], Tema: ['start', 19, 14] }[name] ?? ['middle', 0, 36];
        return (
          <g key={name} role="button" tabIndex={0} aria-pressed={on} aria-label={`${name}: ${plural(list.length, 'facility', 'facilities')}`} className="cursor-pointer"
            transform={`translate(${x(lon) + nudge} ${y(lat)})`} onClick={() => onTown(on ? '' : name)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTown(on ? '' : name); } }}>
            <circle r="22" fill="transparent" />
            <circle r={on ? 18 : 15} fill={on ? '#0a706b' : '#0b2545'} stroke="#fff" strokeWidth="2.500" />
            <text textAnchor="middle" dy="5.500" fontSize="15" fontWeight="700" fill="#fff">{list.length}</text>
            <text textAnchor={label[0]} dx={label[1]} dy={label[2]} fontSize="15" fontWeight="600" fill="#0b2545" stroke="#fff" strokeWidth="3.500" paintOrder="stroke">{name}</text>
          </g>
        );
      })}
    </svg>
  );
}
