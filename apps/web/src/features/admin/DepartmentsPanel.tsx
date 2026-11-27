import { AnimatedNumber } from '@/components/AnimatedNumber';
import { type FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconCircleCheck, IconX } from '@tabler/icons-react';
import { Button, Card, CardTitle, Field, Input, SkeletonList } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import { AdminPicker } from './AdminPicker';
import {
  type ApiDepartment,
  useAdminsQuery,
  useAssignAdminMutation,
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useDepartmentsQuery,
  useRenameDepartmentMutation,
} from './adminApi';

/** Green "done" line shown after a create/assign, naming who was assigned and emailed. */
function Done({ message, onDismiss }: { message: string; onDismiss: () => void }) {
  return (
    <div className="mb-4 flex animate-fade-down items-start gap-2 rounded-[14px] border border-success-line bg-success-tint px-3.5 py-2.5 font-sans text-[13px] font-medium text-[#047857]">
      <IconCircleCheck size={18} stroke={2} className="mt-px shrink-0" aria-hidden />
      <span className="flex-1">{message}</span>
      <button type="button" aria-label="Dismiss" onClick={onDismiss} className="cursor-pointer border-none bg-transparent p-0 text-[#047857]">
        <IconX size={16} aria-hidden />
      </button>
    </div>
  );
}


/**
 * Super admin: the canonical department list. A department can't exist
 * without an admin, so creating one means picking its first admin from the
 * existing admins (invited beforehand under Administrators). "+ Admin" assigns
 * another existing admin. Renames cascade everywhere; only departments with
 * no members can be deleted.
 */
export function DepartmentsPanel() {
  const { data: departments = [], isLoading } = useDepartmentsQuery();
  const { data: admins = [] } = useAdminsQuery(true);
  const create = useCreateDepartmentMutation();
  const [name, setName] = useState('');
  const [adminId, setAdminId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Something went wrong');
  const nameOf = (id: string) => admins.find((a) => a.id === id)?.name ?? 'The admin';

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const deptName = name.trim();
    const picked = nameOf(adminId);
    create.mutate(
      { name: deptName, adminId },
      {
        onSuccess: () => {
          setDone(`${deptName} created. ${picked} now manages it and has been emailed.`);
          setName('');
          setAdminId('');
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

      {done && <Done message={done} onDismiss={() => setDone(null)} />}

      {isLoading ? (
        <SkeletonList count={3} />
      ) : (
        departments.map((d) => <DepartmentRow key={d.id} dept={d} onError={fail} clearError={() => setError(null)} onDone={setDone} />)
      )}

      <form onSubmit={handleCreate} className="mt-4 border-t border-line pt-4">
        <p className="mb-1 font-display text-[13px] font-bold text-ink">Add a department</p>
        <p className="mb-3 font-sans text-xs font-medium text-muted">
          Pick its admin from your existing admins. Need someone new?{' '}
          <Link to="/app/admin?tab=admins" className="font-semibold">Invite an admin</Link> first.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Department name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Marine Biology" required minLength={2} />
          </Field>
          <Field label="Department admin">
            <AdminPicker targetDepartment={null} value={adminId} onChange={setAdminId} />
          </Field>
        </div>
        <Button type="submit" className="mt-3 px-5 py-2.5" disabled={create.isPending || !adminId || name.trim().length < 2}>
          {create.isPending ? 'Creating…' : 'Create department'}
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
  onDone,
}: {
  dept: ApiDepartment;
  onError: (e: unknown) => void;
  clearError: () => void;
  onDone: (message: string) => void;
}) {
  const rename = useRenameDepartmentMutation();
  const remove = useDeleteDepartmentMutation();
  const assign = useAssignAdminMutation();
  const { data: admins = [] } = useAdminsQuery(true);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(dept.name);
  const [adding, setAdding] = useState(false);
  const [adminId, setAdminId] = useState('');
  const hasMembers = dept.alumni > 0;

  function save() {
    clearError();
    rename.mutate({ id: dept.id, name: value }, { onSuccess: () => setEditing(false), onError });
  }

  function handleAssign(e: FormEvent) {
    e.preventDefault();
    clearError();
    const picked = admins.find((a) => a.id === adminId);
    assign.mutate(
      { adminId, department: dept.name },
      {
        onSuccess: () => {
          onDone(`${picked?.name ?? 'The admin'} now manages ${dept.name}${picked?.department ? ` (moved from ${picked.department})` : ''} and has been emailed.`);
          setAdding(false);
          setAdminId('');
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
        <form onSubmit={handleAssign} className="mt-3 flex animate-fade-down flex-col gap-2.5 rounded-[14px] bg-primary-tint/40 p-3 sm:flex-row sm:items-start">
          <div className="flex-1">
            <AdminPicker targetDepartment={dept.name} value={adminId} onChange={setAdminId} />
          </div>
          <Button type="submit" className="px-5 py-3" disabled={assign.isPending || !adminId}>
            {assign.isPending ? 'Assigning…' : 'Assign admin'}
          </Button>
        </form>
      )}
    </div>
  );
}
