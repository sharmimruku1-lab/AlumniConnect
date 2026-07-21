import { create } from 'zustand';

export type SessionStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface SessionUser {
  id: string;
  email: string;
  role: 'SUPER_ADMIN' | 'DEPT_ADMIN' | 'ALUMNI' | 'STUDENT';
  status: 'REGISTERED' | 'EMAIL_VERIFIED' | 'SUSPENDED';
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

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  status: 'checking',

  setSession: (user, accessToken) => set({ user, accessToken, status: 'authenticated' }),
  setAccessToken: (accessToken) => set({ accessToken }),
  clearSession: () => set({ user: null, accessToken: null, status: 'unauthenticated' }),
}));
