import { useState } from 'react';
import { REGIONS } from '@shared/options.js';
import { api } from '@/api/client';
import { portalOf, useAuth } from '@/lib/AuthContext';
import { PREVIEW } from '@/lib/photos';
import { useAction } from '@/lib/hooks';
import { Button } from '@/components/ui/button';
import { Badge, Checkbox, Choices, Field, PageHead } from '@/components/ui/common';

const Box = ({ title, children }) => <section className="card flex flex-col gap-5 p-6"><h2 className="heading">{title}</h2>{children}</section>;
export default function SettingsPage() {
  const { user, setUser, textSize, setTextSize } = useAuth();
  const { busy, run } = useAction();
  const [f, setF] = useState({ full_name: user.full_name, phone: user.phone, region: user.region, town: user.town, email_updates: Boolean(user.email_updates) });
  const [mail, setMail] = useState(null);
  const blank = { current_password: '', new_password: '' };
  const [pw, setPw] = useState(blank);
  const [closing, setClosing] = useState(null);
  const bind = (s, set, k) => ({ value: s[k], onChange: (e) => set({ ...s, [k]: e.target.value }) });

  const save = async (e) => { e.preventDefault(); const u = await run('save', () => api.patch('/me', f), 'Saved'); if (u) setUser(u); };
  const change = async (e) => { e.preventDefault(); if (await run('pw', () => api.post('/auth/password', pw), 'Password changed')) setPw(blank); };
  const changeMail = async (e) => { e.preventDefault(); const u = await run('mail', () => api.post('/auth/email', mail), 'Check your new inbox for a link'); if (u) { setUser(u); setMail(null); } };
  const download = () => run('data', async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(await api.get('/me/export'), null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'my-neurobridge-data.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }, 'Your information was downloaded');
  const close = async (e) => { e.preventDefault(); if (await run('close', () => api.delete('/me', { password: closing }), 'Your account was deleted')) setUser(null); };

  return (
    <div className="page-narrow">
      <PageHead title={portalOf(user) === 'recipient' ? 'Your profile' : 'Profile and settings'} />
      <Box title="Text size">
        <Choices hideLegend legend="Text size" columns={3} value={textSize} onChange={setTextSize} options={[{ value: 'standard', label: 'Standard' }, { value: 'comfortable', label: 'Larger' }, { value: 'large', label: 'Largest' }]} />
      </Box>
      <Box title="Your details">
        <p className="flex flex-wrap items-center gap-3"><span className="break-all">{user.email}</span>{user.role !== 'admin' && <Badge tone={user.verification === 'verified' ? 'teal' : 'amber'}>{{ verified: 'Verified', pending: 'Being checked', rejected: 'Not verified' }[user.verification]}</Badge>}</p>
        {!PREVIEW && (mail === null ? <Button variant="outline" size="sm" className="self-start" onClick={() => setMail({ email: '', password: '' })}>Change email</Button> : (
          <form onSubmit={changeMail} className="flex flex-col gap-4 rounded-2xl bg-surface p-5">
            <Field label="New email" type="email" required autoComplete="email" hint="We will send a link there to confirm it." {...bind(mail, setMail, 'email')} />
            <Field label="Your password" type="password" required autoComplete="current-password" {...bind(mail, setMail, 'password')} />
            <div className="flex flex-wrap gap-3"><Button type="submit" disabled={Boolean(busy)}>Change email</Button><Button variant="outline" onClick={() => setMail(null)}>Keep this one</Button></div>
          </form>
        ))}
        <form onSubmit={save} className="flex flex-col gap-5">
          <Field label="Full name" required minLength={2} maxLength={100} autoComplete="name" {...bind(f, setF, 'full_name')} />
          <Field label="Phone number" type="tel" required minLength={7} maxLength={30} autoComplete="tel" {...bind(f, setF, 'phone')} />
          <div className="grid gap-5 sm:grid-cols-2">
            {REGIONS.includes(f.region) || !f.region ? <Field label="Region" required options={REGIONS} {...bind(f, setF, 'region')} /> : <Field label="Region" required {...bind(f, setF, 'region')} />}
            <Field label="Town" required minLength={2} maxLength={80} {...bind(f, setF, 'town')} />
          </div>
          <Checkbox label="Send me updates by email" hint="You will always see them here too." checked={f.email_updates} onChange={(e) => setF({ ...f, email_updates: e.target.checked })} />
          <Button type="submit" className="self-start" disabled={Boolean(busy)}>Save</Button>
        </form>
      </Box>
      {!PREVIEW && <><Box title="Change password">
        <form onSubmit={change} className="flex flex-col gap-5">
          <Field label="Current password" type="password" required autoComplete="current-password" {...bind(pw, setPw, 'current_password')} />
          <Field label="New password" type="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters. Your other devices will be logged out." {...bind(pw, setPw, 'new_password')} />
          <Button type="submit" variant="outline" className="self-start" disabled={Boolean(busy)}>Change password</Button>
        </form>
      </Box>
      <Box title="Your information">
        <p>Download everything we hold about you, or delete your account.</p>
        <Button variant="outline" className="self-start" onClick={download} disabled={Boolean(busy)}>Download my information</Button>
        {user.role !== 'admin' && (closing === null ? <Button variant="outline" className="self-start text-danger" onClick={() => setClosing('')}>Delete my account</Button> : (
          <form onSubmit={close} className="flex flex-col gap-4 rounded-2xl bg-danger-soft p-5">
            <p>Your details, documents and messages are erased for good. Open matches are cancelled.</p>
            <Field label="Enter your password to confirm" type="password" required autoComplete="current-password" value={closing} onChange={(e) => setClosing(e.target.value)} />
            <div className="flex flex-wrap gap-3"><Button type="submit" variant="danger" disabled={Boolean(busy)}>Delete for good</Button><Button variant="outline" onClick={() => setClosing(null)}>Keep my account</Button></div>
          </form>
        ))}
      </Box></>}
    </div>
  );
}
