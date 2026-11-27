import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Input, SubmitButton } from '@/components/ui';
import { useForgotPasswordMutation } from './authApi';

export function ForgotPasswordScreen() {
  const forgot = useForgotPasswordMutation();
  const [email, setEmail] = useState('');

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    forgot.mutate(email);
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-2xl font-extrabold text-ink">Reset your password</h1>
      <p className="mt-1.5 font-sans text-sm text-muted">Enter your account email and we'll send a reset link.</p>

      {forgot.isSuccess ? (
        <div className="mt-7 rounded-[14px] bg-success-tint p-4 font-sans text-sm font-medium text-success">
          If an account exists for {email}, a reset token has been sent. Once you have it,{' '}
          <Link to="/reset-password" className="font-bold underline">
            set a new password
          </Link>
          .
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-3.5">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Your email" aria-label="Email" required />
          <SubmitButton type="submit" disabled={forgot.isPending}>
            {forgot.isPending ? 'Sending…' : 'Send reset link'}
          </SubmitButton>
        </form>
      )}

      <p className="mt-[22px] font-sans text-[13px] font-medium text-muted">
        <Link to="/login" className="font-bold text-primary-dark">
          Back to log in
        </Link>
      </p>
    </AuthLayout>
  );
}
