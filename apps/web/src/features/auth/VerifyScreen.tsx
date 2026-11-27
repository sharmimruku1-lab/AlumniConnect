import { IconMailCheck } from '@tabler/icons-react';
import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { SubmitButton } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { useResendVerificationMutation, useVerifyEmailMutation } from './authApi';

const DIGIT_COUNT = 6;

export function VerifyScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email ?? '';

  const verifyMutation = useVerifyEmailMutation();
  const resendMutation = useResendVerificationMutation();

  const [digits, setDigits] = useState<string[]>(Array(DIGIT_COUNT).fill(''));
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function handleDigitChange(index: number, value: string) {
    const char = value.slice(-1).replace(/[^0-9]/g, '');
    setDigits((prev) => prev.map((d, i) => (i === index ? char : d)));
    if (char && index < DIGIT_COUNT - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const code = digits.join('');
    verifyMutation.mutate(
      { email, code },
      {
        onSuccess: () => navigate('/app/feed'),
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
      },
    );
  }

  function handleResend() {
    setError(null);
    resendMutation.mutate(email);
  }

  return (
    <AuthLayout>
      <div className="sky-tile flex h-14 w-14 items-center justify-center rounded-2xl">
        <IconMailCheck size={28} stroke={1.6} aria-hidden />
      </div>
      <h1 className="mt-5 font-display text-2xl font-extrabold text-ink">Verify your email</h1>
      <p className="mt-1.5 font-sans text-sm leading-relaxed text-muted">
        We sent a 6-digit code to <b>{email || 'you@diu.edu.bd'}</b>. Enter it below to activate your
        alumni account.
      </p>

      <form onSubmit={handleSubmit}>
        <div className="mt-6 flex gap-2.5" role="group" aria-label="Verification code">
          {digits.map((digit, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              value={digit}
              onChange={(e) => handleDigitChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              maxLength={1}
              inputMode="numeric"
              aria-label={`Digit ${i + 1}`}
              className="h-[52px] w-11 rounded-[14px] border-[1.5px] border-line text-center font-display text-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          ))}
        </div>

        {error && <p className="mt-3 font-sans text-xs font-semibold text-danger">{error}</p>}
        {resendMutation.isSuccess && (
          <p className="mt-3 font-sans text-xs font-semibold text-success">A new code was sent.</p>
        )}

        <SubmitButton type="submit" className="mt-[26px]" disabled={verifyMutation.isPending}>
          {verifyMutation.isPending ? 'Verifying…' : 'Verify & continue'}
        </SubmitButton>
      </form>

      <p className="mt-4 font-sans text-[13px] font-medium text-muted">
        Didn&apos;t get a code?{' '}
        <button
          type="button"
          onClick={handleResend}
          disabled={resendMutation.isPending}
          className="cursor-pointer border-none bg-transparent p-0 font-bold text-primary-dark hover:underline"
        >
          Resend
        </button>
      </p>
    </AuthLayout>
  );
}
