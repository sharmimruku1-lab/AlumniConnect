import { create } from 'zustand';
import {
  initialConnections,
  initialDiscoverPeople,
  initialModerationQueue,
  initialPendingVerifications,
  initialPosts,
  initialRequests,
} from '@/lib/mockData';
import type {
  Comment,
  Connection,
  ConnectionRequest,
  ModerationItem,
  PendingVerification,
  Person,
  Post,
  Role,
} from '@/types';

/**
 * Client-only state for the screens still running on mock data (Feed,
 * Network, Admin) plus the demo alumni/admin role toggle. Auth session state
 * lives in useAuthStore; profile/career/skills are real server state via
 * TanStack Query in features/profile/profileApi.ts — see
 * AlumniConnect_Architecture_v1.0.md §12.
 */
interface AppState {
  // demo role toggle (Feed/Network/Admin have no real backend yet)
  role: Role;

  // content
  posts: Post[];
  discoverPeople: Person[];
  requests: ConnectionRequest[];
  connections: Connection[];
  pendingVerifications: PendingVerification[];
  moderationQueue: ModerationItem[];

  // session actions
  loginAsAlumni: () => void;
  loginAsAdmin: () => void;
  toggleRole: () => void;

  // feed actions
  addPost: (text: string, authorName: string, avatar: string) => void;
  addPoll: (question: string, authorName: string, avatar: string) => void;
  toggleLike: (postId: number) => void;
  toggleComments: (postId: number) => void;
  setDraftComment: (postId: number, value: string) => void;
  submitComment: (postId: number, authorName: string, authorAvatar: string) => void;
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

  posts: initialPosts,
  discoverPeople: initialDiscoverPeople,
  requests: initialRequests,
  connections: initialConnections,
  pendingVerifications: initialPendingVerifications,
  moderationQueue: initialModerationQueue,

  loginAsAlumni: () => set({ role: 'alumni' }),
  loginAsAdmin: () => set({ role: 'admin' }),
  toggleRole: () => set((s) => ({ role: s.role === 'alumni' ? 'admin' : 'alumni' })),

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

  submitComment: (postId, authorName, authorAvatar) =>
    set((s) => ({
      posts: patchPost(s.posts, postId, (p) => {
        const text = p.newComment.trim();
        if (!text) return p;
        const comment: Comment = { author: authorName, avatar: authorAvatar, text };
        return { ...p, comments: [...p.comments, comment], newComment: '' };
      }),
    })),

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
