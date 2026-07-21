import { type FormEvent, type KeyboardEvent, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { SubmitButton } from '@/components/ui';
import { useAppStore } from '@/stores/useAppStore';

const DIGIT_COUNT = 6;

export function VerifyScreen() {
  const navigate = useNavigate();
  const regEmail = useAppStore((s) => s.regEmail);
  const completeVerification = useAppStore((s) => s.completeVerification);

  const [digits, setDigits] = useState<string[]>(Array(DIGIT_COUNT).fill(''));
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
    completeVerification();
    navigate('/app/feed');
  }

  return (
    <AuthLayout>
      <div className="flex h-14 w-14 items-center justify-center rounded-[14px] bg-primary-tint font-display text-[22px] font-extrabold text-primary">
        ✓
      </div>
      <h1 className="mt-5 font-display text-2xl font-extrabold text-ink">Verify your email</h1>
      <p className="mt-1.5 font-sans text-sm leading-relaxed text-muted">
        We sent a 6-digit code to <b>{regEmail || 'you@diu.edu.bd'}</b>. Enter it below to activate
        your alumni account.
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
              className="h-[52px] w-11 rounded-[10px] border-[1.5px] border-line text-center font-display text-xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          ))}
        </div>

        <SubmitButton type="submit" className="mt-[26px]">
          Verify &amp; continue
        </SubmitButton>
      </form>

      <p className="mt-4 font-sans text-[13px] font-medium text-muted">
        Didn&apos;t get a code?{' '}
        <button type="button" className="cursor-pointer border-none bg-transparent p-0 font-bold text-primary hover:underline">
          Resend
        </button>
      </p>
    </AuthLayout>
  );
}
