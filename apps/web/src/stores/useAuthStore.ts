import { create } from 'zustand';
import { personaUser } from '@/preview/personas';

export type SessionStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface SessionUser {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'DEPT_ADMIN' | 'ALUMNI' | 'STUDENT';
  status: 'REGISTERED' | 'EMAIL_VERIFIED' | 'SUSPENDED';
  /** False while an alumnus is waiting for an admin to approve their account. */
  approved: boolean;
  /** True while the account is flagged to set a new password (invitation not accepted, or reset by a super admin). */
  mustChangePassword: boolean;
  /** The department a DEPT_ADMIN manages; null otherwise. */
  managedDepartment: string | null;
}

interface AuthState {
  /**
   * Deliberately in-memory only, never persisted to localStorage/
   * sessionStorage — a page refresh loses it by design (architecture §8.1).
   * The httpOnly refresh cookie is what survives a refresh; main.tsx calls
   * POST /auth/refresh once on boot to silently re-establish a session from it.
   */
  accessToken: string | null;
  user: SessionUser | null;
  status: SessionStatus;

  setSession: (user: SessionUser, accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  clearSession: () => void;
}

const previewUser = import.meta.env.VITE_PREVIEW === 'true' ? personaUser() : null;

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: previewUser ? 'preview-token' : null,
  user: previewUser,
  status: previewUser ? 'authenticated' : 'checking',

  setSession: (user, accessToken) => set({ user, accessToken, status: 'authenticated' }),
  setAccessToken: (accessToken) => set({ accessToken }),
  clearSession: () => set({ user: null, accessToken: null, status: 'unauthenticated' }),
}));
