import { useEffect, useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from './button';

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const id = useId();
  useEffect(() => { ref.current.showModal(); }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      className="m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto rounded-2xl bg-white p-0 text-ink backdrop:bg-navy/60"
    >
      <div className="flex items-start justify-between gap-4 p-6 pb-0">
        <h2 id={id} className="heading">{title}</h2>
        <button type="button" aria-label="Close" onClick={onClose} className="-m-2 rounded-lg p-3 text-ink-soft hover:bg-surface"><X className="h-5 w-5" /></button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}

let open = async () => false;
/** Asks a yes or no question. Resolves to true or false. */
export const confirm = (title, action, detail = '') => open({ title, action, detail });

export function ConfirmDialog() {
  const [question, setQuestion] = useState(null);
  useEffect(() => { open = (q) => new Promise((resolve) => setQuestion({ ...q, resolve })); }, []);
  if (!question) return null;
  const answer = (value) => { question.resolve(value); setQuestion(null); };
  return (
    <Dialog title={question.title} onClose={() => answer(false)}>
      {question.detail && <p className="mb-6 text-ink-soft">{question.detail}</p>}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => answer(true)}>{question.action}</Button>
        <Button variant="outline" onClick={() => answer(false)}>Go back</Button>
      </div>
    </Dialog>
  );
}
