import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Field, Input, SubmitButton } from '@/components/ui';
import { EMAIL_DOMAIN } from '@/lib/mockData';
import { ApiError } from '@/lib/apiClient';
import { useAppStore } from '@/stores/useAppStore';
import { useLoginMutation } from './authApi';

export function LoginScreen() {
  const navigate = useNavigate();
  const loginMutation = useLoginMutation();
  // The role toggle (alumni/admin view) is a client-only demo affordance —
  // Feed/Network/Admin still run on mock data, so it stays on useAppStore.
  // See useAppStore.ts and RequireAdmin.tsx.
  const loginAsAdmin = useAppStore((s) => s.loginAsAdmin);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    loginMutation.mutate(
      { email, password },
      {
        onSuccess: () => navigate('/app/feed'),
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
      },
    );
  }

  function handleAdminLogin() {
    // No real admin backend this pass — this is a demo-only client toggle,
    // not a real authentication path. See AlumniConnect_Architecture_v1.0.md
    // §14/§8.3 for the Admin module this will eventually front.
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

        {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}

        <SubmitButton type="submit" className="mt-2" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? 'Logging in…' : 'Log In'}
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
