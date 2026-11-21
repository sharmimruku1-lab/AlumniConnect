import { type FormEvent, useState } from 'react';
import { Button, Card, CardTitle, EmptyState, Field, Input } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { usePublicMeta } from '@/lib/publicApi';
import {
  useAdminsQuery,
  useCreateAdminMutation,
  useResetAdminPasswordMutation,
  useSetAdminStatusMutation,
} from './adminApi';

/** Super-admin only: create department admins, reset their passwords, suspend/reactivate them. */
export function AdministratorsPanel() {
  const { data: admins = [], isLoading } = useAdminsQuery(true);
  const { data: meta } = usePublicMeta();
  const create = useCreateAdminMutation();
  const setStatus = useSetAdminStatusMutation();
  const reset = useResetAdminPasswordMutation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [department, setDepartment] = useState('');
  const [error, setError] = useState<string | null>(null);
  // The temporary password is only ever shown once, right after it's issued.
  const [issued, setIssued] = useState<{ email: string; password: string } | null>(null);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    create.mutate(
      { name, email, department },
      {
        onSuccess: (res) => {
          setIssued({ email: res.data.admin.email, password: res.data.temporaryPassword });
          setName('');
          setEmail('');
          setDepartment('');
        },
        onError: (err) => setError(err instanceof ApiError ? err.message : 'Something went wrong'),
      },
    );
  }

  return (
    <Card className="p-5">
      <div className="mb-3.5">
        <CardTitle>Administrators</CardTitle>
      </div>

      {issued && (
        <div className="mb-4 rounded-[10px] border border-success-line bg-success-tint p-3.5 font-sans text-[13px] text-ink">
          <p className="font-bold">Temporary password for {issued.email}</p>
          <p className="mt-1">
            <code className="rounded bg-surface px-2 py-1 font-mono text-sm">{issued.password}</code>
          </p>
          <p className="mt-1.5 text-xs text-muted">
            Share it securely. It is shown only once, and they must replace it at first login.
          </p>
          <button type="button" onClick={() => setIssued(null)} className="mt-1.5 cursor-pointer border-none bg-transparent p-0 text-xs font-bold text-primary">
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <EmptyState>Loading…</EmptyState>
      ) : (
        admins.map((a) => (
          <div key={a.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
            <div className="flex-1">
              <p className="font-display text-[13.5px] font-bold text-ink">
                {a.name} {a.status === 'SUSPENDED' && <span className="text-danger">· Suspended</span>}
              </p>
              <p className="font-sans text-xs font-medium text-muted">
                {a.email} · {a.role === 'SUPER_ADMIN' ? 'Super admin · all departments' : `Department admin · ${a.department}`}
                {a.mustChangePassword && ' · password not yet changed'}
              </p>
            </div>
            {a.role === 'DEPT_ADMIN' && (
              <>
                <Button
                  variant="secondary"
                  className="px-3 py-1.5"
                  onClick={() =>
                    reset.mutate(a.id, { onSuccess: (res) => setIssued({ email: a.email, password: res.data.temporaryPassword }) })
                  }
                >
                  Reset password
                </Button>
                <Button
                  variant="secondary"
                  className={'px-3 py-1.5 ' + (a.status === 'SUSPENDED' ? '' : 'text-danger')}
                  onClick={() => setStatus.mutate({ id: a.id, status: a.status === 'SUSPENDED' ? 'EMAIL_VERIFIED' : 'SUSPENDED' })}
                >
                  {a.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                </Button>
              </>
            )}
          </div>
        ))
      )}

      <form onSubmit={handleCreate} className="mt-4 border-t border-line pt-4">
        <p className="mb-2.5 font-display text-[13px] font-bold text-ink">Add a department admin</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Full name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label={`Email (@${meta?.emailDomain ?? ''})`}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Department">
            <Input value={department} onChange={(e) => setDepartment(e.target.value)} list="admin-departments" required />
            <datalist id="admin-departments">
              {(meta?.departments ?? []).map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
        </div>
        {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
        <Button type="submit" className="mt-3 px-5 py-2.5" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create admin'}
        </Button>
      </form>
    </Card>
  );
}
