import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from './AuthLayout';
import { Input, Select, SubmitButton, PasswordInput } from '@/components/ui';
import { usePublicBatches, usePublicMeta } from '@/lib/publicApi';
import { ApiError } from '@/lib/apiClient';
import { useRegisterMutation } from './authApi';

export function RegisterScreen() {
  const navigate = useNavigate();
  const registerMutation = useRegisterMutation();
  const { data: meta } = usePublicMeta();

  const [name, setName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [dept, setDept] = useState('');
  const [gradYear, setGradYear] = useState('');
  const [batchId, setBatchId] = useState('');
  const { data: batches = [], isFetched: batchesLoaded } = usePublicBatches(dept || undefined);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    registerMutation.mutate(
      { name, studentId: studentId || undefined, email, department: dept, gradYear, batchId: batchId || undefined, password },
      {
        onSuccess: () => navigate('/verify', { state: { email } }),
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
      },
    );
  }

  return (
    <AuthLayout>
      <h1 className="font-display text-2xl font-extrabold text-ink">Create your account</h1>
      <p className="mt-1.5 font-sans text-sm text-muted">Join your department and batch community</p>

      <form onSubmit={handleSubmit} className="mt-[22px] flex flex-col gap-3">
        <div className="flex gap-2.5">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            aria-label="Full name"
            autoComplete="name"
          />
          <Input
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            placeholder="Student ID"
            aria-label="Student ID"
          />
        </div>

        <Input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={`you@${meta?.emailDomain ?? ''}`}
          aria-label="Email"
          autoComplete="email"
        />

        <div className="flex gap-2.5">
          <Select
            value={dept}
            onChange={(e) => {
              setDept(e.target.value);
              setBatchId(''); // batches belong to a department
            }}
            aria-label="Department"
          >
            <option value="">Department</option>
            {(meta?.departments ?? []).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </Select>
          <Select value={gradYear} onChange={(e) => setGradYear(e.target.value)} aria-label="Graduation year">
            <option value="">Graduation year</option>
            {(meta?.gradYears ?? []).map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </Select>
        </div>

        {dept && (
          <div className="animate-fade-down">
            <Select value={batchId} onChange={(e) => setBatchId(e.target.value)} aria-label="Batch">
              <option value="">{batchesLoaded && batches.length === 0 ? 'Batch (none set up yet, choose later)' : 'Batch (e.g. 51st batch)'}</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </Select>
            <p className="mt-1 px-1 font-sans text-[11.5px] font-medium text-muted">
              Not listed? Leave it empty and choose it after you sign in.
            </p>
          </div>
        )}

        <PasswordInput
                    value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Create password"
          aria-label="Create password"
          autoComplete="new-password"
        />

        {error && <p className="font-sans text-xs font-semibold text-danger">{error}</p>}

        <SubmitButton type="submit" className="mt-1.5" disabled={registerMutation.isPending}>
          {registerMutation.isPending ? 'Creating account…' : 'Create account'}
        </SubmitButton>
      </form>

      <p className="mt-[18px] font-sans text-[13px] font-medium text-muted">
        Already have an account?{' '}
        <Link to="/login" className="font-bold text-primary-dark">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
