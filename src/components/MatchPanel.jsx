import { useState } from 'react';
import { CalendarDays, MapPin, MessageCircle, Phone, Truck } from 'lucide-react';
import { SAFETY_CHECKS } from '@shared/options.js';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction, useLoad } from '@/lib/hooks';
import { cedis, formatDate, midway, today } from '@/lib/format';
import { Button, ButtonLink } from './ui/button';
import { Checkbox, Choices, Field, Notice } from './ui/common';
import { Dialog, confirm } from './ui/dialog';

const MESSAGE = {
  donor: {
    asked: (m) => `${m.request.label} has asked for this. Would you like to give it?`,
    offered: () => 'Thank you. We are checking that it is suitable for the person who needs it.',
    approved: () => 'It is a suitable match. Next, we arrange a safety check with you.',
    prepared: () => 'It passed the safety check. Please set the delivery or collection details.',
    arranged: () => 'Delivery is planned. Tell us once it has been handed over.',
    delivered: () => 'Marked as delivered. We are waiting for the recipient to confirm.',
    completed: () => 'Received. Thank you for helping someone recover.',
  },
  recipient: {
    asked: () => 'We have asked the donor. We will tell you as soon as they reply.',
    offered: () => 'A donor has offered this. We are checking that it is suitable.',
    approved: () => 'It is a suitable match. A safety check is next.',
    prepared: () => 'It has been checked and is ready. The donor will arrange delivery.',
    arranged: () => 'Delivery is planned. Tell us when you have it.',
    delivered: () => 'It is marked as delivered. Do you have it?',
    completed: () => 'You have received it. We wish you a good recovery.',
  },
  admin: {
    asked: () => 'Waiting for the donor to accept.', offered: () => 'Needs a suitability check.', approved: () => 'Needs a safety check of the item.',
    prepared: () => 'Waiting for delivery details.', arranged: () => 'Delivery is planned.', delivered: () => 'Waiting for the recipient to confirm.', completed: () => 'Received.',
  },
};
const NOTE = {
  approve: ['Confirm suitability', 'What makes this suitable for this person or facility?', 'For example: height, weight limit and who assessed it.', 'Confirm it is suitable'],
  prepare: ['Record the safety check', 'Who checked it, and anything to know?', 'For example: checked by the hospital technician. Weight limit 100 kg.', 'Safety check passed'],
  cancel: ['Cancel this match', 'Why is it being cancelled?', 'The equipment and the request both become open again.', 'Cancel match'],
};

/** What is happening with one match, and the one thing this person can do next. */
export default function MatchPanel({ m, onChanged }) {
  const { user } = useAuth();
  const { busy, run } = useAction();
  const [checks, setChecks] = useState([]);
  const [form, setForm] = useState(null); // 'approve' | 'prepare' | 'cancel' | 'arrange' | 'problem'
  const [note, setNote] = useState('');
  const act = async (step, body, done) => {
    if (await run(step, () => api.post(`/matches/${m.id}/${step}`, body), done)) { setForm(null); setNote(''); onChanged(); }
  };
  const isDonor = m.side === 'donor';
  const isAdmin = m.side === 'admin';
  const canAssess = user.clinician_until >= today();
  const toCheck = form === 'prepare' ? SAFETY_CHECKS[m.equipment.category_id] : [];
  const cancellable = ['asked', 'offered', 'approved', 'prepared', 'arranged'].includes(m.status);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-lg font-semibold">{MESSAGE[m.side][m.status]?.(m)}</p>
      {isDonor && m.status !== 'asked' && <p className="text-ink-soft">For {midway(m.request.label)}. {m.request.public_summary}</p>}
      {!isDonor && <p className="text-ink-soft">{m.equipment.title}, {m.quantity > 1 ? `${m.quantity} items, ` : ''}from {isAdmin ? m.equipment.donor_name : midway(m.equipment.donor_label)}.</p>}
      {isAdmin && (m.suitability_note || m.safety_note) && <p className="text-ink-soft">{m.suitability_note && `Suitability: ${m.suitability_note}`} {m.safety_note && `Safety: ${m.safety_note}`}</p>}
      {m.dispute && <Notice tone="warn" title="A problem was reported">{m.dispute.text} Our team is looking into it.</Notice>}
      {m.delivery && ['arranged', 'delivered', 'completed'].includes(m.status) && (
        <ul className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl bg-surface p-4 [&_svg]:h-5 [&_svg]:w-5 [&_svg]:text-teal">
          <li className="flex items-center gap-2"><Truck aria-hidden />{m.delivery.method === 'delivery' ? 'Delivery' : 'Collection'}, {cedis(m.delivery.cost_ghs)}</li>
          <li className="flex items-center gap-2"><CalendarDays aria-hidden />{formatDate(m.delivery.date)}</li>
          <li className="flex items-center gap-2"><MapPin aria-hidden />{m.delivery.place}</li>
          {m.delivery.transporter && <li className="flex items-center gap-2"><Phone aria-hidden /><span>{m.delivery.transporter}, <a className="link" href={`tel:${m.delivery.transporter_phone.replace(/\s/g, '')}`}>{m.delivery.transporter_phone}</a></span></li>}
          {m.delivery.note && <li className="w-full">{m.delivery.note}</li>}
        </ul>
      )}
      {m.status === 'prepared' && Boolean(m.transport_help) && <Notice tone={isAdmin ? 'warn' : 'info'} title={isAdmin ? 'They asked for help with transport' : 'We are finding transport'}>{isAdmin ? 'Choose a transport partner in the delivery details.' : 'Our team will set the delivery details and tell you.'}</Notice>}
      {isAdmin && m.status === 'offered' && !canAssess && <p className="font-semibold text-amber-ink">A registered health professional on the team must confirm suitability.</p>}
      <div className="flex flex-wrap gap-3 empty:hidden">
        {isDonor && m.status === 'asked' && <Button disabled={Boolean(busy)} onClick={() => act('accept', {}, 'Thank you. We will check that it is suitable.')}>Yes, I will give it</Button>}
        {isAdmin && m.status === 'offered' && canAssess && <Button onClick={() => setForm('approve')}>Confirm suitability</Button>}
        {isAdmin && m.status === 'approved' && <Button onClick={() => { setChecks([]); setForm('prepare'); }}>Record safety check</Button>}
        {(isDonor || isAdmin) && m.status === 'prepared' && <Button onClick={() => setForm('arrange')}>Set delivery details</Button>}
        {!isAdmin && m.status === 'prepared' && !m.transport_help && <Button variant="outline" disabled={Boolean(busy)} onClick={() => act('transport-help', {}, 'We will help with transport')}>I need help with transport</Button>}
        {(isDonor || isAdmin) && m.status === 'arranged' && (
          <Button disabled={Boolean(busy)} onClick={async () => (await confirm('Has it been handed over?', 'Yes, it has')) && act('deliver', {}, 'Marked as delivered')}>It has been handed over</Button>
        )}
        {m.side === 'recipient' && ['arranged', 'delivered'].includes(m.status) && (
          <Button size="lg" disabled={Boolean(busy)} onClick={async () => (await confirm('Do you have the equipment?', 'Yes, I have it', 'Only say yes once it is with you.')) && act('receive', {}, 'Thank you for telling us')}>I have received it</Button>
        )}
        {m.can_message && <ButtonLink variant="outline" to={`/messages/match:${m.id}`}><MessageCircle />Messages</ButtonLink>}
        {(isDonor || isAdmin) && m.status === 'arranged' && <Button variant="quiet" onClick={() => setForm('arrange')}>Change details</Button>}
        {cancellable && <Button variant="quiet" onClick={() => setForm('cancel')}>{m.side === 'donor' && m.status === 'asked' ? 'No, I cannot' : 'Cancel match'}</Button>}
        {!isAdmin && !m.dispute && !['asked', 'offered'].includes(m.status) && <Button variant="quiet" onClick={() => setForm('problem')}>Report a problem</Button>}
      </div>

      {NOTE[form] && (
        <Dialog title={NOTE[form][0]} onClose={() => setForm(null)}>
          <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); act(form, { note, checks }, form === 'cancel' ? 'Match cancelled' : 'Saved'); }}>
            {toCheck.length > 0 && <fieldset className="flex flex-col gap-1"><legend className="mb-2 font-semibold">Tick each one you have checked</legend>{toCheck.map((c) => <Checkbox key={c} required label={c} checked={checks.includes(c)} onChange={(e) => setChecks(e.target.checked ? [...checks, c] : checks.filter((x) => x !== c))} />)}</fieldset>}
            <Field label={NOTE[form][1]} hint={NOTE[form][2]} rows={3} required minLength={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            <Button type="submit" variant={form === 'cancel' ? 'danger' : 'primary'} disabled={Boolean(busy)}>{NOTE[form][3]}</Button>
          </form>
        </Dialog>
      )}
      {form === 'problem' && (
        <Dialog title="Report a problem" onClose={() => setForm(null)}>
          <form className="flex flex-col gap-5" onSubmit={async (e) => { e.preventDefault(); await act('dispute', { text: note }, 'Thank you. Our team will look into it.'); }}>
            <Field label="What went wrong?" hint="Only the NeuroBridge team reviews this." rows={4} required voice minLength={5} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            <Button type="submit" disabled={Boolean(busy)}>Send to the team</Button>
          </form>
        </Dialog>
      )}
      {form === 'arrange' && <DeliveryForm m={m} busy={busy} onClose={() => setForm(null)} onSave={(d) => act('arrange', d, 'Delivery details saved')} />}
    </div>
  );
}

function DeliveryForm({ m, busy, onClose, onSave }) {
  const d = m.delivery;
  const partners = useLoad(() => api.get(`/matches/${m.id}/transporters`), [m.id]);
  const [f, setF] = useState({
    method: d?.method ?? (m.equipment.handover === 'either' ? '' : m.equipment.handover), date: d?.date ?? '', place: d?.place ?? '',
    cost_ghs: d?.cost_ghs || '', delivery_note: d?.note ?? '', transporter_id: d?.transporter_id ?? '',
  });
  const bind = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) });
  return (
    <Dialog title="Delivery details" onClose={onClose}>
      <form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <Choices legend="How will it be handed over?" columns={2} value={f.method} onChange={(method) => setF({ ...f, method })} options={[{ value: 'delivery', label: 'Delivery' }, { value: 'collection', label: 'Collection' }]} />
        {f.method === 'delivery' && partners.data?.length > 0 && <Field label="Transport partner" options={partners.data.map((t) => ({ value: t.id, label: `${t.name}, ${t.vehicle}` }))} hint={partners.data.find((t) => t.id === f.transporter_id) ? `Call ${partners.data.find((t) => t.id === f.transporter_id).phone} to agree the price and date.` : 'Optional. Our team has checked these partners.'} {...bind('transporter_id')} />}
        <Field label="Date" type="date" required min={today()} {...bind('date')} />
        <Field label="Place" required minLength={3} maxLength={200} hint="A landmark or public place is best. Agree the exact address in messages." {...bind('place')} />
        <Field label="Delivery cost in Ghana cedis (GH₵)" type="number" min="0" max="100000" step="0.01" inputMode="decimal" hint="Leave empty if it is free. NeuroBridge does not take payments." {...bind('cost_ghs')} />
        <Field label="Note" maxLength={500} {...bind('delivery_note')} />
        <Button type="submit" disabled={Boolean(busy)}>Save details</Button>
      </form>
    </Dialog>
  );
}
