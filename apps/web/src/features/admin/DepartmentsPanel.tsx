import { AnimatedNumber } from '@/components/AnimatedNumber';
import { type FormEvent, useState } from 'react';
import { Button, Card, CardTitle, Field, Input, SkeletonList } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { type Invite, InviteNotice } from './InviteNotice';
import { usePublicMeta } from '@/lib/publicApi';
import {
  type ApiDepartment,
  useCreateAdminMutation,
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useDepartmentsQuery,
  useRenameDepartmentMutation,
} from './adminApi';


/**
 * Super admin: the canonical department list. A department can't exist
 * without an admin, so creating one takes its first admin too. Renames
 * cascade everywhere; only departments with no members can be deleted.
 */
export function DepartmentsPanel() {
  const { data: departments = [], isLoading } = useDepartmentsQuery();
  const create = useCreateDepartmentMutation();
  const [name, setName] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const { data: meta } = usePublicMeta();
  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Something went wrong');

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    create.mutate(
      { name, admin: { name: adminName, email: adminEmail } },
      {
        onSuccess: (res) => {
          setInvite({ email: res.data.admin.email, devInviteLink: res.data.devInviteLink });
          setName('');
          setAdminName('');
          setAdminEmail('');
        },
        onError: fail,
      },
    );
  }

  const needAdmin = departments.filter((d) => d.needsAdmin).length;

  return (
    <Card className="p-5">
      <div className="mb-1">
        <CardTitle>Departments</CardTitle>
      </div>
      <p className="mb-3.5 font-sans text-xs font-medium text-muted">
        Every department needs at least one admin. They approve and manage the people in it.
      </p>

      {needAdmin > 0 && (
        <p className="mb-3 rounded-[14px] bg-accent-tint px-3.5 py-2.5 font-sans text-xs font-semibold text-danger">
          {needAdmin} department{needAdmin === 1 ? ' has' : 's have'} no active admin — applicants there can&apos;t be approved until you assign one.
        </p>
      )}

      {invite && <InviteNotice invite={invite} onDismiss={() => setInvite(null)} />}

      {isLoading ? (
        <SkeletonList count={3} />
      ) : (
        departments.map((d) => <DepartmentRow key={d.id} dept={d} onError={fail} clearError={() => setError(null)} onInvited={setInvite} />)
      )}

      <form onSubmit={handleCreate} className="mt-4 border-t border-line pt-4">
        <p className="mb-2.5 font-display text-[13px] font-bold text-ink">Add a department</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Department name">
            <Input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
          </Field>
          <Field label="First admin's name">
            <Input value={adminName} onChange={(e) => setAdminName(e.target.value)} required />
          </Field>
          <Field label={`First admin's email (@${meta?.emailDomain ?? ''})`}>
            <Input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} required />
          </Field>
        </div>
        <Button type="submit" className="mt-3 px-5 py-2.5" disabled={create.isPending}>
          {create.isPending ? 'Creating…' : 'Create department and invite admin'}
        </Button>
      </form>
      {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
    </Card>
  );
}

function DepartmentRow({
  dept,
  onError,
  clearError,
  onInvited,
}: {
  dept: ApiDepartment;
  onError: (e: unknown) => void;
  clearError: () => void;
  onInvited: (i: Invite) => void;
}) {
  const rename = useRenameDepartmentMutation();
  const remove = useDeleteDepartmentMutation();
  const addAdmin = useCreateAdminMutation();
  const { data: meta } = usePublicMeta();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(dept.name);
  const [adding, setAdding] = useState(false);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const hasMembers = dept.alumni > 0;

  function save() {
    clearError();
    rename.mutate({ id: dept.id, name: value }, { onSuccess: () => setEditing(false), onError });
  }

  function handleAddAdmin(e: FormEvent) {
    e.preventDefault();
    clearError();
    addAdmin.mutate(
      { name: adminName, email: adminEmail, department: dept.name },
      {
        onSuccess: (res) => {
          onInvited({ email: res.data.admin.email, devInviteLink: res.data.devInviteLink });
          setAdding(false);
          setAdminName('');
          setAdminEmail('');
        },
        onError,
      },
    );
  }

  return (
    <div className="border-t border-line py-3 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-3">
        <div className="flex-1">
          {editing ? (
            <Input value={value} onChange={(e) => setValue(e.target.value)} aria-label={`Rename ${dept.name}`} className="max-w-xs py-1.5" autoFocus />
          ) : (
            <p className="font-display text-[13.5px] font-bold text-ink">
              {dept.name}{' '}
              {dept.needsAdmin && (
                <span className="ml-1 rounded-full bg-accent-tint px-2 py-0.5 font-display text-[11px] font-bold text-danger">Admin required</span>
              )}
            </p>
          )}
          <p className="font-sans text-xs font-medium text-muted">
            <AnimatedNumber value={dept.alumni} /> alumni · <AnimatedNumber value={dept.pending} /> pending · <AnimatedNumber value={dept.activeAdmins} /> active admin{dept.activeAdmins === 1 ? '' : 's'}
            {dept.admins > dept.activeAdmins && ` (${dept.admins - dept.activeAdmins} suspended)`}
          </p>
        </div>
        {editing ? (
          <>
            <Button className="px-3 py-1.5" onClick={save} disabled={rename.isPending || value.trim().length < 2}>
              Save
            </Button>
            <Button variant="secondary" className="px-3 py-1.5" onClick={() => { setEditing(false); setValue(dept.name); }}>
              Cancel
            </Button>
          </>
        ) : (
          <>
            <Button variant="tint" className="px-3 py-1.5" onClick={() => setAdding((v) => !v)}>
              {adding ? 'Cancel' : '+ Admin'}
            </Button>
            <Button variant="secondary" className="px-3 py-1.5" onClick={() => setEditing(true)}>
              Rename
            </Button>
            <Button
              variant="secondary"
              className="px-3 py-1.5 text-danger"
              disabled={hasMembers || remove.isPending}
              title={hasMembers ? 'A department with members can’t be deleted' : 'Delete this department (its admins are unassigned and suspended)'}
              onClick={() => {
                if (!window.confirm(`Delete ${dept.name}? Its ${dept.admins} admin(s) will be unassigned and suspended.`)) return;
                clearError();
                remove.mutate(dept.id, { onError });
              }}
            >
              Delete
            </Button>
          </>
        )}
      </div>

      {adding && (
        <form onSubmit={handleAddAdmin} className="mt-3 grid grid-cols-1 gap-2.5 rounded-[14px] bg-primary-tint/40 p-3 sm:grid-cols-[1fr_1fr_auto]">
          <Input value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Admin's full name" aria-label="Admin name" required />
          <Input type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder={`email@${meta?.emailDomain ?? ''}`} aria-label="Admin email" required />
          <Button type="submit" className="px-4" disabled={addAdmin.isPending}>
            Add admin
          </Button>
        </form>
      )}
    </div>
  );
}
