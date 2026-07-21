import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Field, Input, SubmitButton } from '@/components/ui';
import { EMAIL_DOMAIN } from '@/lib/mockData';
import { useAppStore } from '@/stores/useAppStore';

export function LoginScreen() {
  const navigate = useNavigate();
  const loginAsAlumni = useAppStore((s) => s.loginAsAlumni);
  const loginAsAdmin = useAppStore((s) => s.loginAsAdmin);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // No credential check: this is the prototype's flow, where any submit
  // enters the app. Real auth lands with apps/api (architecture plan §8).
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    loginAsAlumni();
    navigate('/app/feed');
  }

  function handleAdminLogin() {
    loginAsAdmin();
    navigate('/app/admin');
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-2xl font-extrabold text-ink">Welcome back</h1>
      <p className="mt-1.5 font-sans text-sm text-muted">Log in to your alumni account</p>

      <form onSubmit={handleSubmit} className="mt-7 flex flex-col gap-3.5">
        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={`you@${EMAIL_DOMAIN}`}
          />
        </Field>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor="password" className="font-sans text-xs font-semibold text-ink">
              Password
            </label>
            <a href="#forgot" className="font-sans text-xs font-semibold text-primary">
              Forgot password?
            </a>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        <SubmitButton type="submit" className="mt-2">
          Log In
        </SubmitButton>
      </form>

      <p className="mt-[22px] font-sans text-[13px] font-medium text-muted">
        New here?{' '}
        <Link to="/register" className="font-bold text-primary">
          Create an account
        </Link>
      </p>

      <p className="mt-auto pt-6 font-sans text-xs font-medium text-faint">
        Staff / admin?{' '}
        <button
          type="button"
          onClick={handleAdminLogin}
          className="cursor-pointer border-none bg-transparent p-0 font-sans text-xs font-bold text-primary underline-offset-2 hover:underline"
        >
          Log in as Department/Super Admin
        </button>
      </p>
    </AuthLayout>
  );
}
