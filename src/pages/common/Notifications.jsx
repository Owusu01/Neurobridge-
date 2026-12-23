import { Link } from 'react-router-dom';
import { BadgeCheck, Bell, ClipboardList, HandHeart, MessageCircle, Truck } from 'lucide-react';
import { api } from '@/api/client';
import { useLoad } from '@/lib/hooks';
import { formatTime } from '@/lib/format';
import { Badge, Empty, Loaded, PageHead } from '@/components/ui/common';

const ICON = { review: ClipboardList, match: HandHeart, approval: BadgeCheck, delivery: Truck, message: MessageCircle, account: Bell };
export default function Notifications() {
  const state = useLoad(async () => {
    const list = await api.get('/notifications');
    if (list.unread) api.post('/notifications/read').catch(() => {});
    return list.items;
  }, []);
  return (
    <div className="page-narrow">
      <PageHead title="Notifications" />
      <Loaded state={state} label="Loading notifications">
        {(items) => items.length === 0 ? <Empty title="Nothing new">Updates about requests, matches and deliveries will show here.</Empty> : (
          <ul className="card divide-y divide-line overflow-hidden">
            {items.map((n) => {
              const Icon = ICON[n.kind] || Bell;
              return (
                <li key={n.id}><Link to={n.link} className={`flex gap-4 p-5 hover:bg-surface ${n.read ? '' : 'bg-mist'}`}>
                  <Icon className="mt-0.5 h-6 w-6 shrink-0 text-teal" aria-hidden />
                  <span><span className={`block break-words ${n.read ? '' : 'font-semibold'}`}>{n.text}</span><span className="mt-1 flex items-center gap-2 text-ink-soft">{formatTime(n.created_date)}{!n.read && <Badge tone="teal">New</Badge>}</span></span>
                </Link></li>
              );
            })}
          </ul>
        )}
      </Loaded>
    </div>
  );
}
