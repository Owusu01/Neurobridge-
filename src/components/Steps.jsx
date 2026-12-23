import { Check } from 'lucide-react';

/** Progress along named steps. `current` is the last step reached. */
export default function Steps({ steps, current, large = false }) {
  return (
    <ol className={large ? 'flex flex-col' : 'flex flex-col md:flex-row'} aria-label="Progress">
      {steps.map((label, i) => {
        const done = i <= current;
        const last = i === steps.length - 1;
        return (
          <li key={label} aria-current={i === current ? 'step' : undefined}
            className={`relative flex gap-3 ${last ? '' : large ? 'pb-7' : 'pb-4 md:pb-0'} ${large ? '' : 'md:flex-1 md:flex-col md:gap-2'}`}>
            {!last && <span aria-hidden className={`absolute ${large ? 'top-10 left-[1.1875rem] h-[calc(100%-2.5rem)] w-0.5' : 'top-8 left-[0.9375rem] h-[calc(100%-2rem)] w-0.5 md:top-[0.9375rem] md:left-9 md:h-0.5 md:w-[calc(100%-2.5rem)]'} ${i < current ? 'bg-teal' : 'bg-line'}`} />}
            <span className={`flex shrink-0 items-center justify-center rounded-full ${large ? 'h-10 w-10' : 'h-8 w-8'} ${done ? 'bg-teal text-white' : 'border-2 border-line bg-white'}`}>{done && <Check className="h-5 w-5" strokeWidth={3} aria-hidden />}</span>
            <span className={`${large ? 'pt-1.5 text-lg' : 'pt-1 md:pt-0 md:pr-3'} leading-snug ${i === current ? 'font-semibold' : done ? '' : 'text-ink-soft'}`}>
              {label}<span className="sr-only">{done ? ', done' : ', not yet'}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
