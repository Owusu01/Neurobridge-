import { useContext } from 'react';
import { Button } from '@/components/ui/button';
import { Choose, PEOPLE } from './people';

export const LogIn = () => {
  const choose = useContext(Choose);
  return (
    <div className="mx-auto flex max-w-md flex-col gap-6 py-6">
      <h1 className="title">Welcome back</h1>
      <p className="text-lg">This is a demo, so there is nothing to type. Choose whose account to open.</p>
      {PEOPLE.slice(1).map(([id, label]) => <Button key={id} size="lg" variant="outline" onClick={() => choose(id)}>{label}</Button>)}
    </div>
  );
};
export const ForgotPassword = LogIn;
export const ResetPassword = LogIn;
export const ConfirmEmail = () => null; // the preview sends no email
