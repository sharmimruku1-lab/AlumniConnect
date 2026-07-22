import { create } from 'zustand';
import { initialModerationQueue, initialPendingVerifications } from '@/lib/mockData';
import type { ModerationItem, PendingVerification, Role } from '@/types';

/**
 * Client-only state for the screen still running on mock data (Admin) plus
 * the demo alumni/admin role toggle. Auth session state lives in
 * useAuthStore; profile/career/skills/network/feed are real server state via
 * TanStack Query (see features/profile/profileApi.ts,
 * features/network/networkApi.ts, features/feed/feedApi.ts) — see
 * AlumniConnect_Architecture_v1.0.md §12.
 */
interface AppState {
  // demo role toggle (Admin has no real backend yet)
  role: Role;

  // content
  pendingVerifications: PendingVerification[];
  moderationQueue: ModerationItem[];

  // session actions
  loginAsAlumni: () => void;
  loginAsAdmin: () => void;
  toggleRole: () => void;

  // admin actions
  resolveVerification: (id: number) => void;
  resolveModeration: (id: number) => void;
}

export const useAppStore = create<AppState>((set) => ({
  role: 'alumni',

  pendingVerifications: initialPendingVerifications,
  moderationQueue: initialModerationQueue,

  loginAsAlumni: () => set({ role: 'alumni' }),
  loginAsAdmin: () => set({ role: 'admin' }),
  toggleRole: () => set((s) => ({ role: s.role === 'alumni' ? 'admin' : 'alumni' })),

  resolveVerification: (id) =>
    set((s) => ({ pendingVerifications: s.pendingVerifications.filter((v) => v.id !== id) })),

  resolveModeration: (id) =>
    set((s) => ({ moderationQueue: s.moderationQueue.filter((m) => m.id !== id) })),
}));
