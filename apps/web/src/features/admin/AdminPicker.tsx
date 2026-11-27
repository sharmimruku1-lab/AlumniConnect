import { Link } from 'react-router-dom';
import { Select } from '@/components/ui';
import { type ApiAdmin, type ApiDepartment, useAdminsQuery, useDepartmentsQuery } from './adminApi';

export interface AdminChoice {
  admin: ApiAdmin;
  /** Why this admin can't be picked right now (shown, but the option is disabled). */
  blockedReason: string | null;
}

/**
 * Existing department admins that could be assigned to `targetDepartment`
 * (null for a department that doesn't exist yet). Mirrors the server's rules:
 * only active admins; someone already managing the target is left out; and an
 * admin who is the only active admin of their current department can't be
 * moved away from it.
 */
export function useAdminChoices(targetDepartment: string | null) {
  const { data: admins = [], isLoading: loadingAdmins } = useAdminsQuery(true);
  const { data: departments = [], isLoading: loadingDepts } = useDepartmentsQuery();
  const activeBy = new Map<string, number>(departments.map((d: ApiDepartment) => [d.name, d.activeAdmins]));

  const candidates = admins.filter(
    (a) => a.role === 'DEPT_ADMIN' && a.status === 'EMAIL_VERIFIED' && a.department !== targetDepartment,
  );
  const unassigned: AdminChoice[] = candidates.filter((a) => !a.department).map((admin) => ({ admin, blockedReason: null }));
  const movable: AdminChoice[] = candidates
    .filter((a) => !!a.department)
    .map((admin) => ({
      admin,
      blockedReason: (activeBy.get(admin.department!) ?? 0) <= 1 ? `only admin of ${admin.department}` : null,
    }));
  const anyPickable = unassigned.length > 0 || movable.some((c) => !c.blockedReason);
  return { unassigned, movable, anyPickable, isLoading: loadingAdmins || loadingDepts };
}

const label = (c: AdminChoice) =>
  `${c.admin.name}${c.admin.mustChangePassword ? ' (invitation pending)' : ''}${
    c.admin.department ? ` — ${c.admin.department}` : ''
  }${c.blockedReason ? ` · can't move: ${c.blockedReason}` : ''}`;

/**
 * Drop-down of existing admins, grouped into "not assigned yet" and "move from
 * another department". Picking replaces typing a name and email.
 */
export function AdminPicker({
  targetDepartment,
  value,
  onChange,
  id,
  className,
}: {
  targetDepartment: string | null;
  value: string;
  onChange: (adminId: string) => void;
  id?: string;
  className?: string;
}) {
  const { unassigned, movable, anyPickable, isLoading } = useAdminChoices(targetDepartment);

  if (!isLoading && !anyPickable) {
    return (
      <p className="rounded-[14px] bg-warn-tint px-3.5 py-2.5 font-sans text-[13px] font-medium text-warn">
        No admin is free to assign. <Link to="/app/admin?tab=admins" className="font-bold text-warn underline">Invite an admin</Link> first, then pick them here.
      </p>
    );
  }

  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} required className={className} disabled={isLoading}>
      <option value="">{isLoading ? 'Loading admins…' : 'Choose an admin…'}</option>
      {unassigned.length > 0 && (
        <optgroup label="Not assigned yet">
          {unassigned.map((c) => (
            <option key={c.admin.id} value={c.admin.id}>
              {label(c)}
            </option>
          ))}
        </optgroup>
      )}
      {movable.length > 0 && (
        <optgroup label="Move from another department">
          {movable.map((c) => (
            <option key={c.admin.id} value={c.admin.id} disabled={!!c.blockedReason}>
              {label(c)}
            </option>
          ))}
        </optgroup>
      )}
    </Select>
  );
}
