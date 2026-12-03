import type { SessionUser } from '@/stores/useAuthStore';

/** Roles a reviewer can open from the design-preview bar. */
export type PreviewPersona = 'member' | 'moderator' | 'dept-admin' | 'super-admin' | 'pending' | 'password';

export const PREVIEW_PERSONAS: { id: PreviewPersona; label: string }[] = [
  { id: 'member', label: 'Approved member' },
  { id: 'moderator', label: 'Batch moderator' },
  { id: 'dept-admin', label: 'Department admin' },
  { id: 'super-admin', label: 'Super admin' },
  { id: 'pending', label: 'Pending approval' },
  { id: 'password', label: 'Set a new password' },
];

const STORAGE_KEY = 'alumniconnect-preview-persona';

export function readPreviewPersona(): PreviewPersona {
  if (typeof sessionStorage === 'undefined') return 'member';
  const raw = sessionStorage.getItem(STORAGE_KEY);
  return PREVIEW_PERSONAS.some((persona) => persona.id === raw) ? (raw as PreviewPersona) : 'member';
}

export function writePreviewPersona(id: PreviewPersona) {
  sessionStorage.setItem(STORAGE_KEY, id);
}

/** The signed-in sample user for a persona. Member and moderator are the same alumnus. */
export function personaUser(id: PreviewPersona = readPreviewPersona()): SessionUser {
  if (id === 'dept-admin') {
    return {
      id: 'user-dept-admin',
      email: 'cs.admin@diu.edu.bd',
      role: 'DEPT_ADMIN',
      status: 'EMAIL_VERIFIED',
      approved: true,
      mustChangePassword: false,
      managedDepartment: 'Computer Science',
    };
  }
  if (id === 'super-admin') {
    return {
      id: 'user-super-admin',
      email: 'admin@diu.edu.bd',
      role: 'SUPER_ADMIN',
      status: 'EMAIL_VERIFIED',
      approved: true,
      mustChangePassword: false,
      managedDepartment: null,
    };
  }
  return {
    id: 'user-amara',
    email: 'amara.okafor@diu.edu.bd',
    role: 'ALUMNI',
    status: 'EMAIL_VERIFIED',
    approved: id !== 'pending',
    mustChangePassword: id === 'password',
    managedDepartment: null,
  };
}

export function personaPath(id: PreviewPersona): string {
  if (id === 'dept-admin' || id === 'super-admin') return '/app/admin?tab=overview';
  if (id === 'pending' || id === 'password') return '/app';
  return '/app/feed';
}

export function isModeratorView(): boolean {
  return readPreviewPersona() === 'moderator';
}
