import { useState } from 'react';
import { api } from '@/api/client';
import { useAuth } from '@/lib/AuthContext';
import { useAction } from '@/lib/hooks';
import { Button, ButtonLink } from './ui/button';
import { Notice } from './ui/common';

export default function ConfirmEmailBar() {
  const { user } = useAuth();
  const { busy, run } = useAction();
  const [sent, setSent] = useState(false);
  return (
    <div className="mx-auto mb-7 max-w-6xl">
      <Notice tone="warn" title="Please confirm your email">
        <p>We sent a link to <strong className="break-all">{user.email}</strong>. Open it so we can check your account. Look in your spam folder too.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button size="sm" variant="outline" disabled={Boolean(busy) || sent} onClick={async () => { if (await run('resend', () => api.post('/auth/confirm/resend'), 'A new link is on its way')) setSent(true); }}>{sent ? 'Sent' : 'Send it again'}</Button>
          <ButtonLink size="sm" variant="outline" to="/settings">Change my email</ButtonLink>
        </div>
      </Notice>
    </div>
  );
}
