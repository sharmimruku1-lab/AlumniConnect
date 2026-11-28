import { avatarFor } from '../../platform/avatar.js';
import { prisma } from '../../platform/prisma/client.js';
import { batchLabel } from '../../platform/batchLabel.js';
import { getDepartmentScope } from './adminScope.js';
import { loadUserInScope } from './users.service.js';

/**
 * Read-only view of what the members of a department post and do, for that
 * department's admin. It is the admin counterpart of what a student sees
 * (feed, jobs, events, connections), but scoped by the AUTHOR's department,
 * so an admin sees everything their own students produce — in the
 * department feed and their batch feeds — and nothing from other departments. Private direct messages are deliberately not part
 * of it. A super admin is refused (getDepartmentScope), by design.
 */

interface Page { cursor?: string; limit: number }

const AUTHOR = { select: { id: true, profile: { select: { fullName: true, avatarUrl: true } } } } as const;
type Person = { id: string; profile: { fullName: string; avatarUrl: string | null } | null };
const person = (u: Person) => ({ id: u.id, name: u.profile?.fullName ?? '', avatar: avatarFor(u.id, u.profile?.fullName, u.profile?.avatarUrl) });

/** Users of the admin's department (members only — admin accounts have no content). */
const inDepartment = (department: string) => ({ role: 'ALUMNI' as const, profile: { is: { department } } });

function paged<T extends { id: string }>(rows: T[], limit: number) {
  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;
  return { data, nextCursor: hasMore ? data[data.length - 1]!.id : null };
}
const cursorArgs = (cursor?: string): { cursor?: { id: string }; skip?: number } => (cursor ? { cursor: { id: cursor }, skip: 1 } : {});

const POST_INCLUDE = {
  author: AUTHOR,
  community: { select: { kind: true, department: true, batch: { select: { number: true } } } },
  comments: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' as const }, include: { author: AUTHOR } },
  _count: { select: { reactions: true } },
  poll: { include: { options: { include: { _count: { select: { votes: true } } } } } },
} as const;

type PostRow = Awaited<ReturnType<typeof prisma.post.findMany<{ include: typeof POST_INCLUDE }>>>[number];

function toPostView(p: PostRow) {
  const total = p.poll?.options.reduce((s, o) => s + o._count.votes, 0) ?? 0;
  return {
    id: p.id,
    author: person(p.author),
    community: p.community.kind === 'DEPARTMENT' ? `${p.community.department} department` : p.community.batch ? batchLabel(p.community.batch.number) : 'Batch feed',
    pinned: p.pinnedAt !== null,
    text: p.text,
    isPoll: p.isPoll,
    poll: p.poll
      ? { options: p.poll.options.map((o) => ({ id: o.id, label: o.label, votes: o._count.votes, pct: total ? Math.round((o._count.votes / total) * 100) : 0 })) }
      : null,
    likeCount: p._count.reactions,
    comments: p.comments.map((c) => ({ id: c.id, author: person(c.author), text: c.text, createdAt: c.createdAt })),
    createdAt: p.createdAt,
  };
}

const JOB_INCLUDE = { postedBy: AUTHOR, _count: { select: { referralRequests: true } } } as const;
type JobRow = Awaited<ReturnType<typeof prisma.jobPost.findMany<{ include: typeof JOB_INCLUDE }>>>[number];
const toJobView = (j: JobRow) => ({
  id: j.id, title: j.title, company: j.company, location: j.location, type: j.type, description: j.description,
  applyUrl: j.applyUrl, referralRequests: j._count.referralRequests, postedBy: person(j.postedBy), createdAt: j.createdAt,
});

const EVENT_INCLUDE = { createdBy: AUTHOR, rsvps: { select: { status: true } } } as const;
type EventRow = Awaited<ReturnType<typeof prisma.event.findMany<{ include: typeof EVENT_INCLUDE }>>>[number];
const toEventView = (e: EventRow) => ({
  id: e.id, title: e.title, description: e.description, location: e.location, startAt: e.startAt, endAt: e.endAt,
  going: e.rsvps.filter((r) => r.status === 'GOING').length, interested: e.rsvps.filter((r) => r.status === 'INTERESTED').length,
  createdBy: person(e.createdBy), createdAt: e.createdAt,
});

export async function listPosts(adminId: string, q: Page) {
  const { managedDepartment } = await getDepartmentScope(adminId);
  const rows = await prisma.post.findMany({
    where: { deletedAt: null, author: inDepartment(managedDepartment) },
    include: POST_INCLUDE,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: q.limit + 1,
    ...cursorArgs(q.cursor),
  });
  const { data, nextCursor } = paged(rows, q.limit);
  return { data: data.map(toPostView), nextCursor };
}

export async function listJobs(adminId: string, q: Page) {
  const { managedDepartment } = await getDepartmentScope(adminId);
  const rows = await prisma.jobPost.findMany({
    where: { postedBy: inDepartment(managedDepartment) },
    include: JOB_INCLUDE,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: q.limit + 1,
    ...cursorArgs(q.cursor),
  });
  const { data, nextCursor } = paged(rows, q.limit);
  return { data: data.map(toJobView), nextCursor };
}

export async function listEvents(adminId: string, q: Page) {
  const { managedDepartment } = await getDepartmentScope(adminId);
  const rows = await prisma.event.findMany({
    where: { createdBy: inDepartment(managedDepartment) },
    include: EVENT_INCLUDE,
    orderBy: [{ startAt: 'desc' }, { id: 'asc' }],
    take: q.limit + 1,
    ...cursorArgs(q.cursor),
  });
  const { data, nextCursor } = paged(rows, q.limit);
  return { data: data.map(toEventView), nextCursor };
}

/** Everything one student of the department has posted and done (latest 25 of each). */
export async function getUserActivity(adminId: string, userId: string) {
  await loadUserInScope(adminId, userId); // department scope + members only
  const take = 25;
  const newest = { createdAt: 'desc' as const };
  const PERSON_FULL = { select: { id: true, profile: { select: { fullName: true, avatarUrl: true, department: true, graduationYear: true } } } } as const;
  const [posts, comments, jobs, events, rsvps, connections] = await Promise.all([
    prisma.post.findMany({ where: { authorId: userId, deletedAt: null }, include: POST_INCLUDE, orderBy: newest, take }),
    prisma.comment.findMany({
      where: { authorId: userId, post: { deletedAt: null } },
      include: { post: { select: { id: true, text: true, author: AUTHOR } } },
      orderBy: newest,
      take,
    }),
    prisma.jobPost.findMany({ where: { postedById: userId }, include: JOB_INCLUDE, orderBy: newest, take }),
    prisma.event.findMany({ where: { createdById: userId }, include: EVENT_INCLUDE, orderBy: { startAt: 'desc' }, take }),
    prisma.eventRsvp.findMany({ where: { userId }, include: { event: { select: { id: true, title: true, startAt: true } } }, orderBy: { updatedAt: 'desc' }, take }),
    prisma.connection.findMany({
      where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { addresseeId: userId }] },
      include: { requester: PERSON_FULL, addressee: PERSON_FULL },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    }),
  ]);

  return {
    posts: posts.map(toPostView),
    comments: comments.map((c) => ({
      id: c.id, text: c.text, createdAt: c.createdAt,
      post: { id: c.post.id, text: c.post.text.slice(0, 160), author: person(c.post.author) },
    })),
    jobs: jobs.map(toJobView),
    events: events.map(toEventView),
    rsvps: rsvps.map((r) => ({ eventId: r.event.id, title: r.event.title, startAt: r.event.startAt, status: r.status })),
    connections: connections.map((c) => {
      const other = c.requesterId === userId ? c.addressee : c.requester;
      return { ...person(other), department: other.profile?.department ?? '', gradYear: other.profile ? String(other.profile.graduationYear) : '' };
    }),
  };
}
