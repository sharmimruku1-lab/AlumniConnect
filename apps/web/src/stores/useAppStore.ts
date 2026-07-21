import { create } from 'zustand';
import {
  initialCareerEntries,
  initialConnections,
  initialDiscoverPeople,
  initialModerationQueue,
  initialPendingVerifications,
  initialPosts,
  initialProfile,
  initialRequests,
  initialSkills,
} from '@/lib/mockData';
import type {
  CareerEntry,
  Comment,
  Connection,
  ConnectionRequest,
  ModerationItem,
  PendingVerification,
  Person,
  Post,
  Profile,
  Role,
  Skill,
} from '@/types';

/**
 * Mirrors the prototype's component state and handlers.
 *
 * Reads that belong to the server (posts, people, queues) live here only
 * because there is no API yet — see AlumniConnect_Architecture_v1.0.md §12,
 * where TanStack Query owns server state and this store keeps session/UI state.
 */
interface AppState {
  // session
  role: Role;
  profile: Profile;

  // registration draft, carried from the register screen to verify
  regName: string;
  regEmail: string;
  regDept: string;
  regBatch: string;

  // content
  posts: Post[];
  careerEntries: CareerEntry[];
  skills: Skill[];
  discoverPeople: Person[];
  requests: ConnectionRequest[];
  connections: Connection[];
  pendingVerifications: PendingVerification[];
  moderationQueue: ModerationItem[];

  // session actions
  loginAsAlumni: () => void;
  loginAsAdmin: () => void;
  toggleRole: () => void;
  setRegistration: (draft: { name: string; email: string; dept: string; batch: string }) => void;
  /** Applies the registration draft to the profile once email is verified. */
  completeVerification: () => void;

  // profile actions
  updateProfile: (patch: Partial<Profile>) => void;
  addCareerEntry: (role: string, company: string) => void;
  addSkill: (name: string) => void;
  removeSkill: (name: string) => void;

  // feed actions
  addPost: (text: string, authorName: string, avatar: string) => void;
  addPoll: (question: string, authorName: string, avatar: string) => void;
  toggleLike: (postId: number) => void;
  toggleComments: (postId: number) => void;
  setDraftComment: (postId: number, value: string) => void;
  submitComment: (postId: number) => void;
  votePoll: (postId: number, optionIndex: number) => void;

  // network actions
  requestConnection: (personId: number) => void;
  acceptRequest: (requestId: number) => void;
  declineRequest: (requestId: number) => void;

  // admin actions
  resolveVerification: (id: number) => void;
  resolveModeration: (id: number) => void;
}

/** Maps over posts, replacing only the one with `id`. */
function patchPost(posts: Post[], id: number, patch: (p: Post) => Post): Post[] {
  return posts.map((p) => (p.id === id ? patch(p) : p));
}

export const useAppStore = create<AppState>((set) => ({
  role: 'alumni',
  profile: initialProfile,

  regName: '',
  regEmail: '',
  regDept: '',
  regBatch: '',

  posts: initialPosts,
  careerEntries: initialCareerEntries,
  skills: initialSkills,
  discoverPeople: initialDiscoverPeople,
  requests: initialRequests,
  connections: initialConnections,
  pendingVerifications: initialPendingVerifications,
  moderationQueue: initialModerationQueue,

  loginAsAlumni: () => set({ role: 'alumni' }),
  loginAsAdmin: () => set({ role: 'admin' }),
  toggleRole: () => set((s) => ({ role: s.role === 'alumni' ? 'admin' : 'alumni' })),

  setRegistration: (draft) =>
    set({ regName: draft.name, regEmail: draft.email, regDept: draft.dept, regBatch: draft.batch }),

  completeVerification: () =>
    set((s) => ({
      role: 'alumni',
      profile: {
        ...s.profile,
        name: s.regName || s.profile.name,
        department: s.regDept || 'Computer Science',
        gradYear: s.regBatch || '2024',
      },
    })),

  updateProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),

  addCareerEntry: (role, company) =>
    set((s) => ({
      careerEntries: [
        { role, company, dates: '2026 — Present', desc: '', dotColor: '#F97316' },
        ...s.careerEntries,
      ],
    })),

  addSkill: (name) =>
    set((s) =>
      // Skills are keyed by name in removeSkill, so a duplicate would make
      // removal ambiguous. Ignore rather than create one.
      s.skills.some((sk) => sk.name.toLowerCase() === name.toLowerCase())
        ? s
        : { skills: [...s.skills, { name, category: 'Custom', level: 60 }] },
    ),

  removeSkill: (name) => set((s) => ({ skills: s.skills.filter((sk) => sk.name !== name) })),

  addPost: (text, authorName, avatar) =>
    set((s) => ({
      posts: [
        {
          id: Date.now(),
          author: authorName,
          avatar,
          meta: 'Just now',
          text,
          isPoll: false,
          likes: 0,
          liked: false,
          commentsOpen: false,
          newComment: '',
          comments: [],
        },
        ...s.posts,
      ],
    })),

  addPoll: (question, authorName, avatar) =>
    set((s) => ({
      posts: [
        {
          id: Date.now(),
          author: authorName,
          avatar,
          meta: 'Just now · Poll',
          text: question,
          isPoll: true,
          options: [
            { label: 'Yes', votes: 0 },
            { label: 'No', votes: 0 },
          ],
          voted: false,
          likes: 0,
          liked: false,
          commentsOpen: false,
          newComment: '',
          comments: [],
        },
        ...s.posts,
      ],
    })),

  toggleLike: (postId) =>
    set((s) => ({
      posts: patchPost(s.posts, postId, (p) => ({
        ...p,
        liked: !p.liked,
        likes: p.liked ? p.likes - 1 : p.likes + 1,
      })),
    })),

  toggleComments: (postId) =>
    set((s) => ({
      posts: patchPost(s.posts, postId, (p) => ({ ...p, commentsOpen: !p.commentsOpen })),
    })),

  setDraftComment: (postId, value) =>
    set((s) => ({ posts: patchPost(s.posts, postId, (p) => ({ ...p, newComment: value })) })),

  submitComment: (postId) =>
    set((s) => {
      const { name, avatar } = s.profile;
      return {
        posts: patchPost(s.posts, postId, (p) => {
          const text = p.newComment.trim();
          if (!text) return p;
          const comment: Comment = { author: name, avatar, text };
          return { ...p, comments: [...p.comments, comment], newComment: '' };
        }),
      };
    }),

  votePoll: (postId, optionIndex) =>
    set((s) => ({
      posts: patchPost(s.posts, postId, (p) => {
        if (!p.isPoll || p.voted || !p.options) return p;
        return {
          ...p,
          voted: true,
          options: p.options.map((o, i) => (i === optionIndex ? { ...o, votes: o.votes + 1 } : o)),
        };
      }),
    })),

  requestConnection: (personId) =>
    set((s) => ({
      discoverPeople: s.discoverPeople.map((p) =>
        p.id === personId && p.status === 'none' ? { ...p, status: 'requested' } : p,
      ),
    })),

  acceptRequest: (requestId) =>
    set((s) => {
      const req = s.requests.find((r) => r.id === requestId);
      if (!req) return s;
      return {
        requests: s.requests.filter((r) => r.id !== requestId),
        connections: [{ name: req.name, title: req.title, avatar: req.avatar }, ...s.connections],
      };
    }),

  declineRequest: (requestId) =>
    set((s) => ({ requests: s.requests.filter((r) => r.id !== requestId) })),

  resolveVerification: (id) =>
    set((s) => ({ pendingVerifications: s.pendingVerifications.filter((v) => v.id !== id) })),

  resolveModeration: (id) =>
    set((s) => ({ moderationQueue: s.moderationQueue.filter((m) => m.id !== id) })),
}));
