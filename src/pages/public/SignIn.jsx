import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction } from '@/lib/hooks';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field } from '@/components/ui/common';

const Frame = ({ title, children }) => <div className="mx-auto flex max-w-md flex-col gap-6 py-6"><h1 className="title">{title}</h1>{children}</div>;

export function LogIn() {
  const { user, setUser } = useAuth();
  const { state } = useLocation();
  const { busy, run } = useAction();
  const [f, setF] = useState({ email: '', password: '' });
  if (user) return <Navigate to={state?.from || '/'} replace />;
  const submit = async (e) => {
    e.preventDefault();
    const u = await run('in', () => api.post('/auth/login', f));
    if (u) setUser(u);
  };
  return (
    <Frame title="Welcome back">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="Email" type="email" required autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field label="Password" type="password" required autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        <Button type="submit" size="lg" disabled={Boolean(busy)}>Log in</Button>
      </form>
      <p><Link to="/forgot" className="link">I forgot my password</Link></p>
      <p className="border-t border-line pt-6 text-lg">New to NeuroBridge? <Link to="/signup" className="link">Sign up</Link></p>
    </Frame>
  );
}
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { busy, run } = useAction();
  return (
    <Frame title="Reset your password">
      {sent ? <p className="text-lg">If <strong className="break-words">{email}</strong> has an account, a link is on its way. It works for one hour. Check your spam folder too.</p> : (
        <form className="flex flex-col gap-5" onSubmit={async (e) => { e.preventDefault(); if (await run('send', () => api.post('/auth/forgot', { email }))) setSent(true); }}>
          <Field label="Email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" size="lg" disabled={Boolean(busy)}>Email me a link</Button>
        </form>
      )}
      <p><Link to="/login" className="link">Back to log in</Link></p>
    </Frame>
  );
}
export function ConfirmEmail() {
  const token = useLocation().hash.slice(1);
  const { user, setUser } = useAuth();
  const [result, setResult] = useState(null); // 'ok' or what went wrong
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return; // the link works once
    asked.current = true;
    api.post('/auth/confirm', { token }).then(async () => { setResult('ok'); setUser(await api.get('/auth/me')); }).catch((e) => setResult(e.message));
  }, [token, setUser]);
  return (
    <Frame title={result === 'ok' ? 'Your email is confirmed' : result ? 'We could not confirm your email' : 'Confirming your email'}>
      <p className="text-lg" role="status">{result === 'ok' ? 'Thank you. Our team will now check your account.' : result ?? 'One moment.'}</p>
      {result && <ButtonLink to={user ? '/' : '/login'} size="lg">{user ? 'Go to my dashboard' : 'Log in'}</ButtonLink>}
    </Frame>
  );
}
export function ResetPassword() {
  const token = useLocation().hash.slice(1); // after the #, so it never reaches server logs
  const [password, setPassword] = useState('');
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const { busy, run } = useAction();
  const submit = async (e) => {
    e.preventDefault();
    if (await run('reset', () => api.post('/auth/reset', { token, password }), 'Password changed. Log in with it now.')) {
      setUser(null);
      navigate('/login', { replace: true });
    }
  };
  return (
    <Frame title="Choose a new password">
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label="New password" type="password" required minLength={8} autoComplete="new-password" hint="At least 8 characters." value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button type="submit" size="lg" disabled={Boolean(busy)}>Save new password</Button>
      </form>
      <p><Link to="/forgot" className="link">Ask for a new link</Link></p>
    </Frame>
  );
}
