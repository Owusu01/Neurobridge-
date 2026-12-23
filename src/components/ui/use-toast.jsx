import { useSyncExternalStore } from 'react';
import { X } from 'lucide-react';

let toasts = [];
let nextId = 0;
const listeners = new Set();
const set = (next) => {
  toasts = next;
  listeners.forEach((l) => l());
};
const dismiss = (id) => set(toasts.filter((t) => t.id !== id));

function toast(options) {
  const id = ++nextId;
  set([...toasts.slice(-2), { id, ...options }]);
  setTimeout(() => dismiss(id), options.variant === 'destructive' ? 8000 : 4000);
}

const api = { toast };
export const useToast = () => api;

export function Toaster() {
  const items = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => toasts
  );
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 lg:bottom-6 flex flex-col items-center gap-2">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-[16px] py-2 pr-2 pl-5 text-base font-semibold text-white ${
            t.variant === 'destructive' ? 'bg-danger' : 'bg-ink'
          }`}
        >
          <span>{t.title}</span>
          <button type="button" aria-label="Dismiss message" onClick={() => dismiss(t.id)} className="rounded-full p-2">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
