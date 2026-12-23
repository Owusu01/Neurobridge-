import { useState } from 'react';
import { api } from '@/api/client';
import { useAction, useLoad } from '@/lib/hooks';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/button';
import { Field, Loaded, PageHead } from '@/components/ui/common';
import { confirm } from '@/components/ui/dialog';

export default function Caregivers() {
  const state = useLoad(() => api.get('/caregivers'), []);
  const { busy, run } = useAction();
  const [code, setCode] = useState('');
  const act = async (fn, done) => { const ok = await run('go', fn, done); if (ok) state.reload(); return ok; };
  const remove = async (link, question) => { if (await confirm(question, 'Remove access')) act(() => api.delete(`/caregivers/${link.id}`), 'Access removed'); };
  const people = (list, question) => <ul className="divide-y divide-line">{list.map((l) => <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-lg font-semibold">{l.full_name}<Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => remove(l, question(l))}>Remove access</Button></li>)}</ul>;
  return (
    <div className="page-narrow">
      <PageHead title="Caregiver access">Let someone you trust make and follow requests for you.</PageHead>
      <Loaded state={state} label="Loading">
        {({ caregivers, patients, invite }) => (
          <>
            <section className="card flex flex-col gap-4 p-6">
              <h2 className="heading">People who help me</h2>
              {caregivers.length > 0 && people(caregivers, (l) => `Remove access for ${l.full_name}?`)}
              {invite ? <><p className="text-lg">Give this code to your caregiver:</p><p className="self-start rounded-2xl bg-mist px-7 py-4 text-3xl font-bold tracking-[0.15em]">{invite.code.slice(0, 4)} {invite.code.slice(4)}</p><p className="text-ink-soft">It works once, until {formatDate(invite.expires_date)}. They can see and manage your requests and messages about them.</p></>
                : <p className="text-lg">You get a code to give them. They need their own NeuroBridge account.</p>}
              <Button size="lg" className="self-start" variant={invite ? 'outline' : 'primary'} disabled={Boolean(busy)} onClick={() => act(() => api.post('/caregivers/invite'))}>{invite ? 'Make a new code' : 'Get a code'}</Button>
            </section>
            <section className="card flex flex-col gap-4 p-6">
              <h2 className="heading">People I help</h2>
              {patients.length > 0 && people(patients, (l) => `Stop helping ${l.full_name}?`)}
              <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api.post('/caregivers/join', { code }), 'You can now help this person')) setCode(''); }}>
                <Field label="Enter their code" required maxLength={12} autoComplete="off" autoCapitalize="characters" value={code} onChange={(e) => setCode(e.target.value)} />
                <Button type="submit" variant="outline" size="lg" className="self-start" disabled={Boolean(busy)}>Connect</Button>
              </form>
            </section>
          </>
        )}
      </Loaded>
    </div>
  );
}
