import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Field, Input, SubmitButton, PasswordInput } from '@/components/ui';
import { usePublicMeta } from '@/lib/publicApi';
import { ApiError } from '@/lib/apiClient';
import { enterDesignPreview } from '@/preview/enterPreview';
import { useLoginMutation } from './authApi';

export function LoginScreen() {
  const navigate = useNavigate();
  const loginMutation = useLoginMutation();
  const { data: meta } = usePublicMeta();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    loginMutation.mutate(
      { email, password },
      {
        onSuccess: (res) => {
          const role = res.data.user.role;
          navigate(role === 'SUPER_ADMIN' || role === 'DEPT_ADMIN' ? '/app/admin' : '/app/feed');
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
      },
    );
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
            placeholder={`you@${meta?.emailDomain ?? ''}`}
          />
        </Field>

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <label htmlFor="password" className="font-sans text-xs font-semibold text-ink">
              Password
            </label>
            <Link to="/forgot-password" className="font-sans text-xs font-semibold text-primary-dark">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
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

      {import.meta.env.VITE_PREVIEW === 'true' && (
        <button
          type="button"
          onClick={() => {
            enterDesignPreview('member');
            navigate('/app/feed');
          }}
          className="mt-4 w-full cursor-pointer rounded-[14px] border border-primary/30 bg-primary-tint px-4 py-3 font-display text-sm font-bold text-primary-deep"
        >
          Enter the design preview
        </button>
      )}

      <p className="mt-[22px] font-sans text-[13px] font-medium text-muted">
        New here?{' '}
        <Link to="/register" className="font-bold text-primary-dark">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
