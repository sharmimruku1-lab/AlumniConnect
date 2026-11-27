import { type FormEvent, useState } from 'react';
import { Button, Card, CardTitle, EmptyState, Field, Input, Select } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { type Invite, InviteNotice } from './InviteNotice';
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
  const [rowError, setRowError] = useState<string | null>(null);
  const [reassign, setReassign] = useState<Record<string, string>>({});
  const [invite, setInvite] = useState<Invite | null>(null);

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    create.mutate(
      { name, email, department },
      {
        onSuccess: (res) => {
          setInvite({ email: res.data.admin.email, devInviteLink: res.data.devInviteLink });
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

      {invite && <InviteNotice invite={invite} onDismiss={() => setInvite(null)} />}

      {isLoading ? (
        <EmptyState>Loading…</EmptyState>
      ) : (
        admins.map((a) => (
          <div key={a.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
            <div className="flex-1">
              <p className="font-display text-[13.5px] font-bold text-ink">
                {a.name} {a.status === 'SUSPENDED' && <span className="text-danger">· Suspended</span>}{a.role === 'DEPT_ADMIN' && !a.department && <span className="text-danger"> · No department</span>}
              </p>
              <p className="font-sans text-xs font-medium text-muted">
                {a.email} · {a.role === 'SUPER_ADMIN' ? 'Super admin' : `Department admin · ${a.department ?? 'unassigned'}`}
                {a.mustChangePassword && ' · invitation not accepted yet'}
              </p>
            </div>
            {a.role === 'DEPT_ADMIN' && (
              <>
                <Button
                  variant="secondary"
                  className="px-3 py-1.5"
                  onClick={() =>
                    reset.mutate(a.id, { onSuccess: (res) => setInvite({ email: a.email, devInviteLink: res.data.devInviteLink }) })
                  }
                >
                  Send new password link
                </Button>
                {a.status === 'SUSPENDED' && !a.department && (
                  <Select
                    value={reassign[a.id] ?? ''}
                    onChange={(e) => setReassign((r) => ({ ...r, [a.id]: e.target.value }))}
                    aria-label={`Department for ${a.name}`}
                    className="w-auto py-1.5"
                  >
                    <option value="">Assign to…</option>
                    {(meta?.departments ?? []).map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </Select>
                )}
                <Button
                  variant="secondary"
                  className={'px-3 py-1.5 ' + (a.status === 'SUSPENDED' ? '' : 'text-danger')}
                  disabled={a.status === 'SUSPENDED' && !a.department && !reassign[a.id]}
                  onClick={() => {
                    setRowError(null);
                    setStatus.mutate(
                      {
                        id: a.id,
                        status: a.status === 'SUSPENDED' ? 'EMAIL_VERIFIED' : 'SUSPENDED',
                        department: a.status === 'SUSPENDED' && !a.department ? reassign[a.id] : undefined,
                      },
                      { onError: (err) => setRowError(err instanceof ApiError ? err.message : 'Something went wrong') },
                    );
                  }}
                >
                  {a.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                </Button>
              </>
            )}
          </div>
        ))
      )}

      {rowError && <p className="mt-2 font-sans text-xs font-semibold text-danger">{rowError}</p>}

      <form onSubmit={handleCreate} className="mt-4 border-t border-line pt-4">
        <p className="mb-2.5 font-display text-[13px] font-bold text-ink">Add another admin to a department</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Full name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label={`Email (@${meta?.emailDomain ?? ''})`}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Department">
            <Select value={department} onChange={(e) => setDepartment(e.target.value)} required>
              <option value="">Choose…</option>
              {(meta?.departments ?? []).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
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
