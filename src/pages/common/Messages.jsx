import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { api } from '@/api/client';
import { portalOf, useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { formatTime } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { TextLink } from '@/components/cards';
import { Badge, Empty, Field, Loaded, PageHead } from '@/components/ui/common';

export function Messages() {
  const state = useLoad(() => api.get('/threads'), []);
  return (
    <div className="page-narrow">
      <PageHead title="Messages">Talk to our team, and to the other side of an approved match.</PageHead>
      <Loaded state={state} label="Loading messages">
        {(threads) => threads.length === 0 ? <Empty title="No messages yet" /> : (
          <ul className="card divide-y divide-line overflow-hidden">
            {threads.map((t) => (
              <li key={t.thread}>
                <Link to={`/messages/${t.thread}`} className="flex min-h-20 items-center gap-4 p-5 hover:bg-surface">
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-lg font-semibold">{t.title}{t.unread > 0 && <Badge tone="teal">{t.unread} new</Badge>}{!t.open && <Badge>Closed</Badge>}</span>
                    <span className="block text-ink-soft">{t.about}</span>
                    {t.last && <span className="block truncate">{t.last.body}</span>}
                  </span>
                  <ChevronRight className="h-6 w-6 shrink-0 text-ink-soft" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </div>
  );
}

export function Conversation() {
  const { thread } = useParams();
  const { user } = useAuth();
  const state = useLoad(() => api.get(`/threads/${thread}`), [thread]);
  const { reload, data } = state;
  const { busy, run } = useAction();
  const [body, setBody] = useState('');
  const listRef = useRef(null);
  const last = data?.messages.at(-1)?.id;
  useEffect(() => { const t = setInterval(() => !document.hidden && reload(), 8000); return () => clearInterval(t); }, [reload]);
  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [last]);
  const send = async (e) => {
    e.preventDefault();
    if (await run('send', () => api.post(`/threads/${thread}`, { body }))) { setBody(''); reload(); }
  };
  return (
    <div className="page-narrow">
      <Loaded state={state} label="Loading conversation">
        {(t) => (
          <>
            <div><TextLink to="/messages">All messages</TextLink><h1 className="title mt-3">{t.title}</h1><p className="text-lg text-ink-soft">{t.about}</p></div>
            {t.messages.length === 0 ? <Empty title="No messages yet">Write the first one below.</Empty> : (
              <ol ref={listRef} tabIndex={0} aria-label="Conversation" className="flex max-h-[55dvh] flex-col gap-4 overflow-y-auto rounded-2xl p-1">
                {t.messages.map((m) => (
                  <li key={m.id} className={`max-w-[85%] ${m.mine ? 'self-end' : 'self-start'}`}>
                    <p className={`rounded-2xl px-4 py-3 text-lg break-words whitespace-pre-line ${m.mine ? 'bg-navy text-white' : 'border border-line bg-white'}`}>{m.body}</p>
                    <p className={`mt-1 px-1 text-sm text-ink-soft ${m.mine ? 'text-right' : ''}`}>{m.mine ? 'You' : m.team ? 'NeuroBridge team' : t.title}, {formatTime(m.created_date)}</p>
                  </li>
                ))}
              </ol>
            )}
            {t.open ? (
              <form onSubmit={send} className="flex flex-col gap-4">
                <Field label="Your message" rows={3} required maxLength={2000} voice={portalOf(user) === 'recipient'} value={body} onChange={(e) => setBody(e.target.value)}
                  hint={thread.startsWith('match') ? 'Never send money. Share your address only when you are ready to arrange a handover.' : undefined} />
                <Button type="submit" className="self-start" disabled={Boolean(busy) || !body.trim()}>Send</Button>
              </form>
            ) : <p className="text-ink-soft">This conversation is closed.</p>}
          </>
        )}
      </Loaded>
    </div>
  );
}
