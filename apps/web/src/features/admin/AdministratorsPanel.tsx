import { type FormEvent, useState } from 'react';
import { Button, Card, CardTitle, Chip, Field, Input, Select, SkeletonList } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { type Invite, InviteNotice } from './InviteNotice';
import { usePublicMeta } from '@/lib/publicApi';
import {
  useAdminsQuery,
  useAssignAdminMutation,
  useCreateAdminMutation,
  useResetAdminPasswordMutation,
  useSetAdminStatusMutation,
} from './adminApi';

/**
 * Super-admin only: the pool of department admins. Invite an admin (with or
 * without a department), assign unassigned ones, send new password links,
 * suspend and reactivate. Departments then pick from this pool.
 */
export function AdministratorsPanel() {
  const { data: admins = [], isLoading } = useAdminsQuery(true);
  const { data: meta } = usePublicMeta();
  const create = useCreateAdminMutation();
  const setStatus = useSetAdminStatusMutation();
  const reset = useResetAdminPasswordMutation();
  const assign = useAssignAdminMutation();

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
        <SkeletonList count={3} />
      ) : (
        admins.map((a) => (
          <div key={a.id} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
            <div className="flex-1">
              <p className="font-display text-[13.5px] font-bold text-ink">
                {a.name}{' '}
                {a.status === 'SUSPENDED' && <Chip tone="red">Suspended</Chip>}{' '}
                {a.role === 'DEPT_ADMIN' && !a.department && <Chip tone="amber">Not assigned yet</Chip>}
              </p>
              <p className="font-sans text-xs font-medium text-muted">
                {a.email} · {a.role === 'SUPER_ADMIN' ? 'Super admin' : a.department ? `Admin of ${a.department}` : 'Department admin'}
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
                {!a.department && (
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
                {a.status === 'EMAIL_VERIFIED' && !a.department && (
                  <Button
                    className="px-3 py-1.5"
                    disabled={!reassign[a.id] || assign.isPending}
                    onClick={() => {
                      setRowError(null);
                      assign.mutate(
                        { adminId: a.id, department: reassign[a.id]! },
                        { onError: (err) => setRowError(err instanceof ApiError ? err.message : 'Something went wrong') },
                      );
                    }}
                  >
                    Assign
                  </Button>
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
        <p className="mb-1 font-display text-[13px] font-bold text-ink">Invite an admin</p>
        <p className="mb-3 font-sans text-xs font-medium text-muted">
          They get an email to set their password. Leave the department as &quot;Not assigned yet&quot; to assign one later — when you create a department or press &quot;+ Admin&quot; on one.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Full name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <Field label={`Email (@${meta?.emailDomain ?? ''})`}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Department">
            <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">Not assigned yet</option>
              {(meta?.departments ?? []).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </Select>
          </Field>
        </div>
        {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
        <Button type="submit" className="mt-3 px-5 py-2.5" disabled={create.isPending}>
          {create.isPending ? 'Inviting…' : 'Send invitation'}
        </Button>
      </form>
    </Card>
  );
}
