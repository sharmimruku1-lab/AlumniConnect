import { type FormEvent, useState } from 'react';
import { Button, Card, CardTitle, EmptyState, Input } from '@/components/ui';
import { ApiError } from '@/lib/apiClient';
import {
  type ApiDepartment,
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useDepartmentsQuery,
  useRenameDepartmentMutation,
} from './adminApi';

/** Super admin: the canonical department list. Renames cascade everywhere; only empty departments can be deleted. */
export function DepartmentsPanel() {
  const { data: departments = [], isLoading } = useDepartmentsQuery();
  const create = useCreateDepartmentMutation();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fail = (err: unknown) => setError(err instanceof ApiError ? err.message : 'Something went wrong');

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    create.mutate(name, { onSuccess: () => setName(''), onError: fail });
  }

  return (
    <Card className="p-5">
      <div className="mb-1">
        <CardTitle>Departments</CardTitle>
      </div>
      <p className="mb-3.5 font-sans text-xs font-medium text-muted">
        These are the only departments people can register under or be assigned to administer.
      </p>

      {isLoading ? (
        <EmptyState>Loading…</EmptyState>
      ) : (
        departments.map((d) => <DepartmentRow key={d.id} dept={d} onError={fail} clearError={() => setError(null)} />)
      )}

      <form onSubmit={handleCreate} className="mt-4 flex gap-2.5 border-t border-line pt-4">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="New department name" aria-label="New department name" required minLength={2} className="flex-1" />
        <Button type="submit" className="px-5" disabled={create.isPending}>
          Add department
        </Button>
      </form>
      {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
    </Card>
  );
}

function DepartmentRow({ dept, onError, clearError }: { dept: ApiDepartment; onError: (e: unknown) => void; clearError: () => void }) {
  const rename = useRenameDepartmentMutation();
  const remove = useDeleteDepartmentMutation();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(dept.name);
  const empty = dept.alumni === 0 && dept.admins === 0;

  function save() {
    clearError();
    rename.mutate({ id: dept.id, name: value }, { onSuccess: () => setEditing(false), onError });
  }

  return (
    <div className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
      <div className="flex-1">
        {editing ? (
          <Input value={value} onChange={(e) => setValue(e.target.value)} aria-label={`Rename ${dept.name}`} className="max-w-xs py-1.5" autoFocus />
        ) : (
          <p className="font-display text-[13.5px] font-bold text-ink">{dept.name}</p>
        )}
        <p className="font-sans text-xs font-medium text-muted">
          {dept.alumni} alumni · {dept.pending} pending · {dept.admins} admin{dept.admins === 1 ? '' : 's'}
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
          <Button variant="secondary" className="px-3 py-1.5" onClick={() => setEditing(true)}>
            Rename
          </Button>
          <Button
            variant="secondary"
            className="px-3 py-1.5 text-danger"
            disabled={!empty || remove.isPending}
            title={empty ? 'Delete this department' : 'Only empty departments can be deleted'}
            onClick={() => { clearError(); remove.mutate(dept.id, { onError }); }}
          >
            Delete
          </Button>
        </>
      )}
    </div>
  );
}
