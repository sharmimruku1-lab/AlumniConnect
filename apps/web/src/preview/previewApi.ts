import { avatarFor } from '@/lib/avatar';
import type { ApiCareerEntry, ApiProfile, ApiPublicProfile, ApiUserSkill } from '@/features/profile/profileApi';
import type { ConnectionStatus } from '@/types';
import type { UserState } from '@/features/admin/adminApi';
import { useAuthStore } from '@/stores/useAuthStore';
import { isModeratorView, personaUser, writePreviewPersona } from './personas';

/**
 * In-memory stand-in for the API. Used only when VITE_PREVIEW=true.
 * A refresh reloads this module and restores the original sample.
 */

const day = 86_400_000;
const iso = (offsetMs: number) => new Date(Date.now() + offsetMs).toISOString();

interface Person {
  id: string;
  name: string;
  title: string;
  company: string;
  department: string;
  gradYear: string;
  batchId: string | null;
  batch: string | null;
  email: string;
  studentId: string;
  phone: string | null;
  city: string | null;
  country: string | null;
  bio: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  state: UserState;
  joinedAt: string;
  connection: ConnectionStatus;
  connectionId: string | null;
  mutual: number;
  skillNames: string[];
  flag: { by: string; note: string | null; at: string } | null;
}

interface StoredComment {
  id: string;
  authorId: string;
  text: string;
  createdAt: string;
}

interface StoredPost {
  id: string;
  communityId: string;
  authorId: string;
  text: string;
  pinned: boolean;
  isPoll: boolean;
  poll: { options: { id: string; label: string; votes: number }[]; votedOptionId: string | null } | null;
  likeCount: number;
  liked: boolean;
  comments: StoredComment[];
  createdAt: string;
}

interface StoredMessage {
  id: string;
  text: string;
  createdAt: string;
  senderId: string;
}

interface Conversation {
  id: string;
  participantId: string;
  messages: StoredMessage[];
}

let seq = 1;
const nextId = (prefix: string) => `${prefix}-${seq++}`;

function person(partial: Omit<Person, 'connection' | 'connectionId' | 'mutual' | 'flag' | 'skillNames' | 'portfolioUrl' | 'linkedinUrl' | 'githubUrl' | 'bio' | 'phone'> & Partial<Person>): Person {
  return {
    connection: 'none',
    connectionId: null,
    mutual: 0,
    flag: null,
    skillNames: [],
    portfolioUrl: null,
    linkedinUrl: null,
    githubUrl: null,
    bio: null,
    phone: null,
    ...partial,
  };
}

const people: Person[] = [
  person({
    id: 'user-leo',
    name: 'Leo Fernandez',
    title: 'Backend Engineer',
    company: 'Shopify',
    department: 'Computer Science',
    gradYear: '2020',
    batchId: 'batch-50',
    batch: '50th batch',
    email: 'leo.fernandez@diu.edu.bd',
    studentId: '191-35-401',
    phone: '+1 416 555 0142',
    city: 'Toronto',
    country: 'Canada',
    bio: 'I build checkout services at Shopify and still make time for DIU juniors prepping backend interviews.',
    linkedinUrl: 'https://example.com/leo',
    githubUrl: 'https://example.com/leo-code',
    state: 'active',
    joinedAt: iso(-400 * day),
    connection: 'connected',
    connectionId: 'conn-leo',
    mutual: 8,
    skillNames: ['Node.js', 'PostgreSQL', 'Mentoring'],
  }),
  person({
    id: 'user-priya',
    name: 'Priya Ramanathan',
    title: 'Staff Engineer',
    company: 'Google',
    department: 'Computer Science',
    gradYear: '2020',
    batchId: 'batch-50',
    batch: '50th batch',
    email: 'priya.ramanathan@diu.edu.bd',
    studentId: '191-35-288',
    city: 'Mountain View',
    country: 'USA',
    bio: 'Grateful for everything I learned at DIU. Happy to mentor anyone from our batch heading into big tech interviews.',
    linkedinUrl: 'https://example.com/priya',
    state: 'active',
    joinedAt: iso(-390 * day),
    connection: 'incoming',
    connectionId: 'conn-priya',
    mutual: 5,
    skillNames: ['Distributed systems', 'Interview prep'],
  }),
  person({
    id: 'user-hana',
    name: 'Hana Kobayashi',
    title: 'iOS Engineer',
    company: 'Stripe',
    department: 'Computer Science',
    gradYear: '2022',
    batchId: 'batch-49',
    batch: '49th batch',
    email: 'hana.kobayashi@diu.edu.bd',
    studentId: '193-35-112',
    city: 'Tokyo',
    country: 'Japan',
    bio: 'Mobile engineer. I host a monthly office-hours thread for CSE students shipping their first app.',
    state: 'active',
    joinedAt: iso(-200 * day),
    connection: 'none',
    mutual: 3,
    skillNames: ['Swift', 'iOS'],
  }),
  person({
    id: 'user-sofia',
    name: 'Sofia Petrova',
    title: 'Data Scientist',
    company: 'Spotify',
    department: 'Computer Science',
    gradYear: '2020',
    batchId: 'batch-50',
    batch: '50th batch',
    email: 'sofia.petrova@diu.edu.bd',
    studentId: '191-35-077',
    city: 'Stockholm',
    country: 'Sweden',
    bio: 'I work on recommendations and like hearing what our batch is building.',
    state: 'active',
    joinedAt: iso(-380 * day),
    connection: 'requested',
    connectionId: 'conn-sofia',
    mutual: 4,
    skillNames: ['Python', 'Machine learning'],
  }),
  person({
    id: 'user-marcus',
    name: 'Marcus Webb',
    title: 'Founder',
    company: 'Loopline',
    department: 'Business',
    gradYear: '2017',
    batchId: 'batch-biz',
    batch: '46th batch',
    email: 'marcus.webb@diu.edu.bd',
    studentId: '141-11-019',
    city: 'Dhaka',
    country: 'Bangladesh',
    bio: 'Building Loopline in Dhaka. Always glad to talk to DIU founders.',
    state: 'active',
    joinedAt: iso(-800 * day),
    skillNames: ['Startups'],
  }),
  person({
    id: 'user-fatima',
    name: 'Fatima Al-Sayed',
    title: 'UX Designer',
    company: 'Adobe',
    department: 'Design',
    gradYear: '2021',
    batchId: 'batch-design',
    batch: '48th batch',
    email: 'fatima.alsayed@diu.edu.bd',
    studentId: '172-40-033',
    city: 'San Jose',
    country: 'USA',
    bio: 'Product design at Adobe. I critique portfolios for Design juniors once a month.',
    state: 'active',
    joinedAt: iso(-300 * day),
    skillNames: ['UX', 'Figma'],
  }),
  person({
    id: 'user-tariq',
    name: 'Tariq Nasser',
    title: 'Junior Developer',
    company: 'Freelance',
    department: 'Computer Science',
    gradYear: '2024',
    batchId: 'batch-50',
    batch: '50th batch',
    email: 'tariq.nasser@diu.edu.bd',
    studentId: '201-35-664',
    city: 'Dhaka',
    country: 'Bangladesh',
    bio: 'Recent graduate looking for my first full-time role.',
    state: 'pending',
    joinedAt: iso(-2 * day),
    skillNames: ['JavaScript'],
  }),
  person({
    id: 'user-farhana',
    name: 'Farhana Islam',
    title: '',
    company: '',
    department: 'Computer Science',
    gradYear: '2024',
    batchId: 'batch-50',
    batch: '50th batch',
    email: 'farhana.islam@diu.edu.bd',
    studentId: '201-35-902',
    city: 'Dhaka',
    country: 'Bangladesh',
    state: 'pending',
    joinedAt: iso(-3 * day),
    flag: { by: 'Amara Okafor', note: 'Student ID is not on our 50th batch list. Please double-check.', at: iso(-1 * day) },
  }),
  person({
    id: 'user-rafi',
    name: 'Rafiul Hasan',
    title: 'Support Engineer',
    company: 'BKash',
    department: 'Computer Science',
    gradYear: '2019',
    batchId: 'batch-49',
    batch: '49th batch',
    email: 'rafiul.hasan@diu.edu.bd',
    studentId: '161-35-220',
    city: 'Dhaka',
    country: 'Bangladesh',
    state: 'suspended',
    joinedAt: iso(-600 * day),
  }),
  person({
    id: 'user-mei',
    name: 'Mei Lin',
    title: 'Visual Designer',
    company: 'Airbnb',
    department: 'Computer Science',
    gradYear: '2023',
    batchId: 'batch-49',
    batch: '49th batch',
    email: 'mei.lin@diu.edu.bd',
    studentId: '193-40-018',
    city: 'Singapore',
    country: 'Singapore',
    state: 'unverified',
    joinedAt: iso(-1 * day),
  }),
  person({
    id: 'user-omar',
    name: 'Omar Farooq',
    title: 'QA Engineer',
    company: 'Pathao',
    department: 'Computer Science',
    gradYear: '2021',
    batchId: null,
    batch: null,
    email: 'omar.farooq@diu.edu.bd',
    studentId: '171-35-455',
    city: 'Dhaka',
    country: 'Bangladesh',
    bio: 'I signed up before batches were set up, so I am still waiting to be placed.',
    state: 'active',
    joinedAt: iso(-40 * day),
    skillNames: ['Testing'],
  }),
];

const posts: StoredPost[] = [
  {
    id: 'post-reunion',
    communityId: 'community-cse',
    authorId: 'user-leo',
    text: 'Our 50th batch reunion is on the DIU campus later this month. Who is flying back to Dhaka? I can share a ride from the airport.',
    pinned: false,
    isPoll: false,
    poll: null,
    likeCount: 12,
    liked: true,
    comments: [
      { id: 'comment-1', authorId: 'user-amara', text: 'I will be there. Saving a seat for anyone who wants to talk referrals afterwards.', createdAt: iso(-5 * 3600_000) },
      { id: 'comment-2', authorId: 'user-priya', text: 'Count me in if the talk runs after 6pm Pacific.', createdAt: iso(-3 * 3600_000) },
    ],
    createdAt: iso(-8 * 3600_000),
  },
  {
    id: 'post-poll',
    communityId: 'community-cse',
    authorId: 'user-hana',
    text: 'Which mentoring slot works better for juniors this month?',
    pinned: false,
    isPoll: true,
    poll: {
      options: [
        { id: 'opt-eve', label: 'Weekday evening (Dhaka time)', votes: 14 },
        { id: 'opt-sat', label: 'Saturday morning', votes: 9 },
      ],
      votedOptionId: null,
    },
    likeCount: 6,
    liked: false,
    comments: [],
    createdAt: iso(-1 * day),
  },
  {
    id: 'post-mentor',
    communityId: 'community-cse',
    authorId: 'user-amara',
    text: 'Happy to review resumes for anyone in Computer Science heading into internship season. Comment with the role you want and I will reply this week.',
    pinned: false,
    isPoll: false,
    poll: null,
    likeCount: 18,
    liked: false,
    comments: [{ id: 'comment-3', authorId: 'user-sofia', text: 'Sending you a data-science resume. Thank you, Amara.', createdAt: iso(-20 * 3600_000) }],
    createdAt: iso(-2 * day),
  },
  {
    id: 'post-pinned',
    communityId: 'community-50',
    authorId: 'user-amara',
    text: 'Welcome to the 50th batch feed. Keep job posts on the Jobs board, and use this space for our class — reunions, questions, and introductions.',
    pinned: true,
    isPoll: false,
    poll: null,
    likeCount: 21,
    liked: false,
    comments: [],
    createdAt: iso(-30 * day),
  },
  {
    id: 'post-ad',
    communityId: 'community-50',
    authorId: 'user-sofia',
    text: 'Hiring now: three contract roles, apply in my DMs, limited spots!!!',
    pinned: false,
    isPoll: false,
    poll: null,
    likeCount: 1,
    liked: false,
    comments: [],
    createdAt: iso(-6 * 3600_000),
  },
];

const reports: {
  id: string;
  reason: string;
  reportedBy: string;
  at: string;
  batchId: string;
  batch: string;
  feed: 'batch' | 'department';
  postId: string;
  open: boolean;
}[] = [
  {
    id: 'report-1',
    reason: 'Reads like a job advertisement',
    reportedBy: 'Hana Kobayashi',
    at: iso(-2 * 3600_000),
    batchId: 'batch-50',
    batch: '50th batch',
    feed: 'batch',
    postId: 'post-ad',
    open: true,
  },
];

interface Job {
  id: string;
  title: string;
  company: string;
  location: string | null;
  type: 'FULL_TIME' | 'PART_TIME' | 'INTERNSHIP' | 'CONTRACT';
  description: string;
  applyUrl: string | null;
  createdAt: string;
  postedById: string;
  referrals: { id: string; message: string; status: 'PENDING' | 'ACCEPTED' | 'DECLINED'; createdAt: string; requesterId: string }[];
}

const jobs: Job[] = [
  {
    id: 'job-shopify',
    title: 'Backend Engineer, Checkout',
    company: 'Shopify',
    location: 'Toronto or remote',
    type: 'FULL_TIME',
    description: 'Leo is hiring on the checkout team. DIU alumni get a referral if your profile shows backend work.',
    applyUrl: 'https://example.com/jobs/shopify',
    createdAt: iso(-4 * day),
    postedById: 'user-leo',
    referrals: [],
  },
  {
    id: 'job-pathlight',
    title: 'Product Engineer',
    company: 'Pathlight',
    location: 'Dhaka',
    type: 'FULL_TIME',
    description: 'We are opening one seat for a product engineer who has shipped with a small team. I can refer classmates from the 50th batch.',
    applyUrl: 'https://example.com/jobs/pathlight',
    createdAt: iso(-2 * day),
    postedById: 'user-amara',
    referrals: [
      {
        id: 'ref-1',
        message: 'I would love a referral for the product engineer role. I interned on a payments team last summer.',
        status: 'PENDING',
        createdAt: iso(-1 * day),
        requesterId: 'user-hana',
      },
    ],
  },
];

interface StoredEvent {
  id: string;
  title: string;
  description: string;
  location: string | null;
  startAt: string;
  endAt: string | null;
  createdAt: string;
  createdById: string;
  goingCount: number;
  interestedCount: number;
  myStatus: 'GOING' | 'INTERESTED' | 'NOT_GOING' | null;
  attendeeIds: string[];
}

const events: StoredEvent[] = [
  {
    id: 'event-reunion',
    title: '50th batch reunion',
    description: 'An afternoon on the DIU campus: introductions, a group photo, and time to ask classmates for referrals.',
    location: 'DIU campus, Ashulia',
    startAt: iso(12 * day),
    endAt: iso(12 * day + 4 * 3600_000),
    createdAt: iso(-6 * day),
    createdById: 'user-leo',
    goingCount: 24,
    interestedCount: 11,
    myStatus: 'GOING',
    attendeeIds: ['user-amara', 'user-leo', 'user-priya'],
  },
  {
    id: 'event-mentor',
    title: 'CSE mentorship circle',
    description: 'Small groups for resume reviews and mock interviews. Bring one role you are applying to.',
    location: 'Online',
    startAt: iso(5 * day),
    endAt: null,
    createdAt: iso(-3 * day),
    createdById: 'user-amara',
    goingCount: 9,
    interestedCount: 16,
    myStatus: 'INTERESTED',
    attendeeIds: ['user-hana', 'user-sofia'],
  },
  {
    id: 'event-showcase',
    title: 'Design alumni showcase',
    description: 'Five short portfolio talks from the Design department, open to every faculty.',
    location: 'DIU design studio',
    startAt: iso(20 * day),
    endAt: null,
    createdAt: iso(-1 * day),
    createdById: 'user-fatima',
    goingCount: 7,
    interestedCount: 4,
    myStatus: 'NOT_GOING',
    attendeeIds: ['user-fatima'],
  },
];

const conversations: Conversation[] = [
  {
    id: 'conv-leo',
    participantId: 'user-leo',
    messages: [
      { id: 'msg-1', senderId: 'user-leo', text: 'Amara — are you back in Dhaka for the reunion? I can introduce you to the checkout hiring manager.', createdAt: iso(-2 * day) },
      { id: 'msg-2', senderId: 'user-amara', text: 'Yes. I land Thursday. Let us talk referrals after the group photo.', createdAt: iso(-1 * day) },
      { id: 'msg-3', senderId: 'user-leo', text: 'Perfect. I will save you a seat.', createdAt: iso(-3 * 3600_000) },
    ],
  },
];

const notifications: { id: string; type: string; message: string; link: string | null; readAt: string | null; createdAt: string }[] = [
  { id: 'note-1', type: 'CONNECTION_REQUEST', message: 'Priya Ramanathan wants to connect', link: '/app/network', readAt: null, createdAt: iso(-2 * 3600_000) },
  { id: 'note-2', type: 'POST_COMMENT', message: 'Sofia Petrova commented on your post', link: '/app/feed', readAt: null, createdAt: iso(-20 * 3600_000) },
  { id: 'note-3', type: 'NEW_MESSAGE', message: 'Leo Fernandez sent you a message', link: '/app/messages?c=conv-leo', readAt: iso(-2 * 3600_000), createdAt: iso(-3 * 3600_000) },
];

let emailPrefs = { connections: true, referrals: true, messages: true, comments: true };

let career: ApiCareerEntry[] = [
  {
    id: 'career-1',
    company: 'Pathlight',
    position: 'Product Engineer',
    employmentType: 'Full-time',
    startDate: '2022-03-01T00:00:00.000Z',
    endDate: null,
    description: 'Shipping the alumni-facing product with a small Dhaka team.',
  },
  {
    id: 'career-2',
    company: 'Daffodil International University',
    position: 'B.Sc. Computer Science',
    employmentType: null,
    startDate: '2016-01-01T00:00:00.000Z',
    endDate: '2020-12-01T00:00:00.000Z',
    description: 'Class of 2020, 50th batch, Computer Science.',
  },
];

let skills: ApiUserSkill[] = [
  { id: 'skill-1', proficiency: 86, skill: { id: 'sk-react', name: 'React', category: 'Engineering' } },
  { id: 'skill-2', proficiency: 78, skill: { id: 'sk-node', name: 'Node.js', category: 'Engineering' } },
  { id: 'skill-3', proficiency: 70, skill: { id: 'sk-mentor', name: 'Mentoring', category: 'Community' } },
];

const amaraProfileBase = {
  id: 'profile-amara',
  userId: 'user-amara',
  fullName: 'Amara Okafor',
  phone: '+880 1700 110 220',
  dateOfBirth: '1998-04-12',
  gender: 'Female',
  avatarUrl: null as string | null,
  studentId: '161-35-884',
  department: 'Computer Science',
  faculty: 'Faculty of Science and Information Technology',
  graduationYear: 2020,
  batch: '50th batch',
  batchId: 'batch-50',
  cgpa: 3.72,
  currentCompany: 'Pathlight',
  jobTitle: 'Product Engineer',
  industry: 'Software',
  experienceYears: 4,
  country: 'Bangladesh',
  city: 'Dhaka',
  linkedinUrl: 'https://example.com/amara',
  githubUrl: 'https://example.com/amara-code',
  portfolioUrl: 'https://example.com/amara-portfolio',
  personalSiteUrl: null as string | null,
  careerSummary: 'Product engineer who still mentors DIU juniors through internship season.',
  bio: 'Computer Science, 50th batch. I help classmates with resumes, referrals, and the odd reunion plan.',
  interests: 'Mentoring, campus reunions, early-career hiring',
  cover: null as string | null,
};

let amaraProfile: ApiProfile = { ...amaraProfileBase };

interface AdminRow {
  id: string;
  name: string;
  email: string;
  role: 'SUPER_ADMIN' | 'DEPT_ADMIN';
  department: string | null;
  status: 'EMAIL_VERIFIED' | 'SUSPENDED' | 'REGISTERED';
  mustChangePassword: boolean;
}

const admins: AdminRow[] = [
  { id: 'user-super-admin', name: 'Amina Rahman', email: 'admin@diu.edu.bd', role: 'SUPER_ADMIN', department: null, status: 'EMAIL_VERIFIED', mustChangePassword: false },
  { id: 'user-dept-admin', name: 'Nadia Chowdhury', email: 'cs.admin@diu.edu.bd', role: 'DEPT_ADMIN', department: 'Computer Science', status: 'EMAIL_VERIFIED', mustChangePassword: false },
  { id: 'admin-business', name: 'Noah Bennett', email: 'business.admin@diu.edu.bd', role: 'DEPT_ADMIN', department: 'Business', status: 'EMAIL_VERIFIED', mustChangePassword: false },
  { id: 'admin-business-2', name: 'Grace Kim', email: 'grace.kim@diu.edu.bd', role: 'DEPT_ADMIN', department: 'Business', status: 'EMAIL_VERIFIED', mustChangePassword: false },
  { id: 'admin-design', name: 'Ana Torres', email: 'design.admin@diu.edu.bd', role: 'DEPT_ADMIN', department: 'Design', status: 'EMAIL_VERIFIED', mustChangePassword: false },
  { id: 'admin-pool', name: 'Rafiul Karim', email: 'rafiul.karim@diu.edu.bd', role: 'DEPT_ADMIN', department: null, status: 'EMAIL_VERIFIED', mustChangePassword: true },
  { id: 'admin-mech', name: 'Samuel Okonkwo', email: 'me.admin@diu.edu.bd', role: 'DEPT_ADMIN', department: 'Mechanical Eng.', status: 'SUSPENDED', mustChangePassword: false },
];

interface Dept {
  id: string;
  name: string;
}

const departments: Dept[] = [
  { id: 'dept-cs', name: 'Computer Science' },
  { id: 'dept-biz', name: 'Business' },
  { id: 'dept-design', name: 'Design' },
  { id: 'dept-me', name: 'Mechanical Eng.' },
];

interface Batch {
  id: string;
  department: string;
  number: number;
  label: string;
  graduationYear: number | null;
  archived: boolean;
  moderatorIds: string[];
}

const batches: Batch[] = [
  { id: 'batch-50', department: 'Computer Science', number: 50, label: '50th batch', graduationYear: 2020, archived: false, moderatorIds: ['user-amara'] },
  { id: 'batch-49', department: 'Computer Science', number: 49, label: '49th batch', graduationYear: 2021, archived: false, moderatorIds: [] },
  { id: 'batch-old', department: 'Computer Science', number: 45, label: '45th batch', graduationYear: 2015, archived: true, moderatorIds: [] },
  { id: 'batch-biz', department: 'Business', number: 46, label: '46th batch', graduationYear: 2017, archived: false, moderatorIds: [] },
  { id: 'batch-design', department: 'Design', number: 48, label: '48th batch', graduationYear: 2021, archived: false, moderatorIds: [] },
];

const audit: { id: string; action: string; actor: string; actorDepartment: string | null; target: string | null; details: string | null; at: string }[] = [
  { id: 'audit-1', action: 'USER_APPROVED', actor: 'Nadia Chowdhury', actorDepartment: 'Computer Science', target: 'Leo Fernandez', details: null, at: iso(-20 * day) },
  { id: 'audit-2', action: 'MODERATOR_ADDED', actor: 'Nadia Chowdhury', actorDepartment: 'Computer Science', target: 'Amara Okafor', details: '50th batch', at: iso(-18 * day) },
  { id: 'audit-3', action: 'USER_FLAGGED', actor: 'Amara Okafor', actorDepartment: 'Computer Science', target: 'Farhana Islam', details: 'Student ID is not on our 50th batch list.', at: iso(-1 * day) },
  { id: 'audit-4', action: 'DEPARTMENT_CREATED', actor: 'Amina Rahman', actorDepartment: null, target: 'Mechanical Eng.', details: null, at: iso(-60 * day) },
];

const batchActivity = [
  { id: 'bact-1', action: 'MODERATOR_ADDED', actor: 'Nadia Chowdhury', actorIsModerator: false, target: 'Amara Okafor', details: '50th batch', at: iso(-18 * day) },
  { id: 'bact-2', action: 'USER_FLAGGED', actor: 'Amara Okafor', actorIsModerator: true, target: 'Farhana Islam', details: 'Student ID is not on our 50th batch list.', at: iso(-1 * day) },
];

function viewer() {
  return useAuthStore.getState().user ?? personaUser('member');
}

function findPerson(id: string) {
  return people.find((p) => p.id === id);
}

function face(id: string, name: string) {
  return avatarFor(id, name);
}

function authorOf(id: string) {
  if (id === 'user-amara') {
    return { id, name: amaraProfile.fullName, avatar: face(id, amaraProfile.fullName), isModerator: isModeratorView() };
  }
  const known = findPerson(id);
  const name = known?.name ?? admins.find((a) => a.id === id)?.name ?? 'Alumni';
  return { id, name, avatar: face(id, name), isModerator: false };
}

function toPublic(p: Person): ApiPublicProfile {
  const admin = viewer().role === 'DEPT_ADMIN' || viewer().role === 'SUPER_ADMIN';
  return {
    userId: p.id,
    fullName: p.name,
    avatarUrl: null,
    department: p.department,
    graduationYear: Number(p.gradYear),
    batch: p.batch,
    moderates: [],
    jobTitle: p.title || null,
    currentCompany: p.company || null,
    city: p.city,
    country: p.country,
    bio: p.bio,
    linkedinUrl: p.linkedinUrl,
    githubUrl: p.githubUrl,
    portfolioUrl: p.portfolioUrl,
    personalSiteUrl: null,
    cover: null,
    career: [
      {
        id: `${p.id}-career`,
        company: p.company || 'Independent',
        position: p.title || 'Alumni',
        employmentType: 'Full-time',
        startDate: '2021-01-01T00:00:00.000Z',
        endDate: null,
        description: p.bio,
      },
    ],
    skills: p.skillNames.map((name, index) => ({
      id: `${p.id}-skill-${index}`,
      proficiency: 70 + index * 5,
      skill: { id: `${p.id}-sk-${index}`, name, category: 'Work' },
    })),
    stats: { connections: 12 + p.mutual, posts: 3 },
    adminView: admin
      ? { email: p.email, phone: p.phone, studentId: p.studentId, state: p.state }
      : null,
  };
}

function directoryCard(p: Person) {
  return {
    id: p.id,
    name: p.name,
    title: p.title,
    department: p.department,
    gradYear: p.gradYear,
    batch: p.batch,
    avatar: face(p.id, p.name),
    status: p.connection,
  };
}

function page<T>(data: T[]) {
  return { data, pageInfo: { nextCursor: null as string | null, hasMore: false } };
}

function matches(p: Person, q: string, department: string, gradYear: string, batchId: string) {
  if (department && p.department !== department) return false;
  if (gradYear && p.gradYear !== gradYear) return false;
  if (batchId && p.batchId !== batchId) return false;
  if (!q) return true;
  const hay = [p.name, p.title, p.company, p.city, p.department, p.batch, ...p.skillNames].join(' ').toLowerCase();
  return hay.includes(q.toLowerCase());
}

function visiblePosts(communityId: string) {
  return posts
    .filter((post) => post.communityId === communityId)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt))
    .map((post) => ({
      id: post.id,
      author: authorOf(post.authorId),
      text: post.text,
      pinned: post.pinned,
      isPoll: post.isPoll,
      poll: post.poll
        ? {
            voted: post.poll.votedOptionId !== null,
            votedOptionId: post.poll.votedOptionId,
            options: post.poll.options.map((option) => {
              const total = post.poll!.options.reduce((sum, item) => sum + item.votes, 0) || 1;
              return { ...option, pct: Math.round((option.votes / total) * 100) };
            }),
          }
        : null,
      likeCount: post.likeCount,
      liked: post.liked,
      comments: post.comments.map((comment) => ({ ...comment, author: authorOf(comment.authorId) })),
      createdAt: post.createdAt,
    }));
}

function mePayload() {
  const user = viewer();
  if (user.role === 'SUPER_ADMIN' || user.role === 'DEPT_ADMIN') {
    const admin = admins.find((row) => row.id === user.id);
    const name = admin?.name ?? 'Administrator';
    return {
      data: {
        ...user,
        profile: {
          ...amaraProfile,
          id: `profile-${user.id}`,
          userId: user.id,
          fullName: name,
          department: user.managedDepartment ?? 'Administration',
          batch: null,
          batchId: null,
          currentCompany: null,
          jobTitle: user.role === 'SUPER_ADMIN' ? 'Super admin' : 'Department admin',
          bio: null,
        },
        stats: { connections: 0, posts: 0 },
        moderates: [] as string[],
      },
    };
  }
  return {
    data: {
      ...user,
      profile: amaraProfile,
      stats: { connections: people.filter((p) => p.connection === 'connected').length, posts: posts.filter((p) => p.authorId === 'user-amara').length },
      moderates: isModeratorView() ? ['50th batch'] : [],
    },
  };
}

function batchView(batch: Batch) {
  const members = people.filter((p) => p.batchId === batch.id && p.state === 'active');
  const pending = people.filter((p) => p.batchId === batch.id && p.state === 'pending');
  const openReports = reports.filter((report) => report.batchId === batch.id && report.open);
  return {
    id: batch.id,
    number: batch.number,
    label: batch.label,
    graduationYear: batch.graduationYear,
    archived: batch.archived,
    memberCount: members.length + (batch.id === 'batch-50' ? 1 : 0),
    pendingCount: pending.length,
    openReports: openReports.length,
    canDelete: members.length === 0 && pending.length === 0,
    moderators: batch.moderatorIds.map((id) => ({
      id,
      name: id === 'user-amara' ? amaraProfile.fullName : (findPerson(id)?.name ?? 'Moderator'),
      avatar: face(id, id === 'user-amara' ? amaraProfile.fullName : (findPerson(id)?.name ?? 'Moderator')),
      since: iso(-18 * day),
    })),
  };
}

function contentPost(post: StoredPost) {
  const batch = batches.find((item) => `community-${item.number}` === post.communityId || (post.communityId === 'community-50' && item.id === 'batch-50'));
  return {
    id: post.id,
    author: authorOf(post.authorId),
    community: post.communityId === 'community-cse' ? 'Department feed' : (batch?.label ?? 'Batch feed'),
    text: post.text,
    isPoll: post.isPoll,
    poll: post.poll
      ? {
          options: post.poll.options.map((option) => {
            const total = post.poll!.options.reduce((sum, item) => sum + item.votes, 0) || 1;
            return { ...option, pct: Math.round((option.votes / total) * 100) };
          }),
        }
      : null,
    likeCount: post.likeCount,
    comments: post.comments.map((comment) => ({ ...comment, author: authorOf(comment.authorId) })),
    createdAt: post.createdAt,
  };
}

function contentJob(job: Job) {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    type: job.type,
    description: job.description,
    applyUrl: job.applyUrl,
    referralRequests: job.referrals.length,
    postedBy: authorOf(job.postedById),
    createdAt: job.createdAt,
  };
}

function contentEvent(event: StoredEvent) {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    startAt: event.startAt,
    endAt: event.endAt,
    going: event.goingCount,
    interested: event.interestedCount,
    createdBy: authorOf(event.createdById),
    createdAt: event.createdAt,
  };
}

function userRow(p: Person) {
  return {
    id: p.id,
    name: p.name,
    email: p.email,
    avatar: face(p.id, p.name),
    department: p.department,
    gradYear: p.gradYear,
    batchId: p.batchId,
    batch: p.batch,
    studentId: p.studentId,
    title: p.title,
    state: p.state,
    joinedAt: p.joinedAt,
  };
}

function activityFor(userId: string) {
  const mine = posts.filter((post) => post.authorId === userId);
  const comments = posts.flatMap((post) =>
    post.comments
      .filter((comment) => comment.authorId === userId)
      .map((comment) => ({
        id: comment.id,
        text: comment.text,
        createdAt: comment.createdAt,
        post: { id: post.id, text: post.text, author: authorOf(post.authorId) },
      })),
  );
  return {
    posts: mine.map(contentPost),
    comments,
    jobs: jobs.filter((job) => job.postedById === userId).map(contentJob),
    events: events.filter((event) => event.createdById === userId).map(contentEvent),
    rsvps: events
      .filter((event) => event.attendeeIds.includes(userId))
      .map((event) => ({ eventId: event.id, title: event.title, startAt: event.startAt, status: 'GOING' })),
    connections: people
      .filter((p) => p.connection === 'connected' && p.id !== userId)
      .slice(0, 4)
      .map((p) => ({ ...authorOf(p.id), department: p.department, gradYear: p.gradYear })),
  };
}

function deptStats(name: string) {
  const alumni = people.filter((p) => p.department === name && p.state === 'active').length + (name === 'Computer Science' ? 1 : 0);
  const pending = people.filter((p) => p.department === name && p.state === 'pending').length;
  const activeAdmins = admins.filter((a) => a.department === name && a.status === 'EMAIL_VERIFIED').length;
  return { alumni, pending, admins: admins.filter((a) => a.department === name).length, activeAdmins, needsAdmin: activeAdmins === 0 };
}

function route(method: string, pathname: string, query: URLSearchParams, body: Record<string, unknown>) {
  const user = viewer();

  if (pathname === '/auth/login' && method === 'POST') {
    writePreviewPersona('member');
    return { data: { user: personaUser('member'), accessToken: 'preview-token' } };
  }
  if (pathname === '/auth/register' && method === 'POST') {
    return { data: { id: nextId('user'), email: String(body.email ?? ''), status: 'REGISTERED' } };
  }
  if (pathname === '/auth/verify-email' && method === 'POST') {
    writePreviewPersona('member');
    return { data: { user: personaUser('member'), accessToken: 'preview-token' } };
  }
  if (pathname === '/auth/refresh' && method === 'POST') return { data: { accessToken: 'preview-token' } };
  if (pathname === '/auth/logout' || pathname === '/auth/forgot-password' || pathname === '/auth/resend-verification' || pathname === '/auth/reset-password') {
    return { data: {} };
  }
  if (pathname === '/auth/password' && method === 'PATCH') return { data: {} };

  if (pathname === '/public/meta') {
    const year = new Date().getFullYear();
    return {
      data: {
        universityName: 'Daffodil International University',
        emailDomain: 'diu.edu.bd',
        departments: departments.map((d) => d.name),
        gradYears: Array.from({ length: 16 }, (_, i) => String(year - i)),
        alumniCount: 1284,
        faces: ['user-leo', 'user-priya', 'user-hana'].map((id) => face(id, findPerson(id)!.name)),
      },
    };
  }
  if (pathname === '/public/batches') {
    const department = query.get('department') ?? '';
    return {
      data: batches
        .filter((batch) => batch.department === department && !batch.archived)
        .map((batch) => ({ id: batch.id, number: batch.number, label: batch.label, graduationYear: batch.graduationYear })),
    };
  }

  if (pathname === '/me' && method === 'GET') return mePayload();
  if (pathname === '/me' && method === 'PATCH') {
    const patch = body as Partial<ApiProfile>;
    if (typeof patch.batchId === 'string') {
      const batch = batches.find((item) => item.id === patch.batchId);
      amaraProfile = { ...amaraProfile, ...patch, batch: batch?.label ?? amaraProfile.batch, batchId: patch.batchId };
    } else {
      amaraProfile = { ...amaraProfile, ...patch };
    }
    return { data: amaraProfile };
  }
  if (pathname === '/me/career' && method === 'GET') return { data: career };
  if (pathname === '/me/career' && method === 'POST') {
    const entry: ApiCareerEntry = {
      id: nextId('career'),
      company: String(body.company ?? ''),
      position: String(body.position ?? ''),
      employmentType: null,
      startDate: String(body.startDate ?? new Date().toISOString()),
      endDate: null,
      description: null,
    };
    career = [entry, ...career];
    return { data: entry };
  }
  if (pathname.startsWith('/me/career/') && method === 'DELETE') {
    career = career.filter((entry) => entry.id !== pathname.split('/').pop());
    return { data: {} };
  }
  if (pathname === '/me/skills' && method === 'GET') return { data: skills };
  if (pathname === '/me/skills' && method === 'POST') {
    const skill: ApiUserSkill = {
      id: nextId('skill'),
      proficiency: Number(body.proficiency ?? 60),
      skill: { id: nextId('sk'), name: String(body.name ?? 'Skill'), category: String(body.category ?? 'General') },
    };
    skills = [...skills, skill];
    return { data: skill };
  }
  if (pathname.startsWith('/me/skills/') && method === 'DELETE') {
    skills = skills.filter((skill) => skill.id !== pathname.split('/').pop());
    return { data: {} };
  }
  if (pathname === '/me/email-preferences' && method === 'GET') return { data: emailPrefs };
  if (pathname === '/me/email-preferences' && method === 'PATCH') {
    emailPrefs = { ...emailPrefs, ...body };
    return { data: emailPrefs };
  }
  if (pathname === '/me/connections') {
    return {
      data: people
        .filter((p) => p.connection === 'connected')
        .map((p) => ({ id: p.id, name: p.name, title: p.title, department: p.department, gradYear: p.gradYear, batch: p.batch, avatar: face(p.id, p.name) })),
    };
  }
  if (pathname === '/me/connection-requests') {
    return {
      data: people
        .filter((p) => p.connection === 'incoming')
        .map((p) => ({
          id: p.id,
          name: p.name,
          title: p.title,
          department: p.department,
          gradYear: p.gradYear,
          avatar: face(p.id, p.name),
          connectionId: p.connectionId,
          mutual: p.mutual,
        })),
    };
  }

  if (pathname === '/communities/mine') {
    return {
      data: {
        department: { id: 'community-cse', department: 'Computer Science' },
        batch: amaraProfile.batchId
          ? {
              id: 'community-50',
              batchId: amaraProfile.batchId,
              number: 50,
              label: amaraProfile.batch ?? '50th batch',
              graduationYear: amaraProfile.graduationYear,
              canModerate: isModeratorView(),
            }
          : null,
      },
    };
  }

  const postsMatch = pathname.match(/^\/communities\/([^/]+)\/posts$/);
  if (postsMatch && method === 'GET') return page(visiblePosts(decodeURIComponent(postsMatch[1]!)));
  if (postsMatch && method === 'POST') {
    const communityId = decodeURIComponent(postsMatch[1]!);
    const options = Array.isArray(body.options) ? (body.options as string[]) : [];
    const post: StoredPost = {
      id: nextId('post'),
      communityId,
      authorId: 'user-amara',
      text: String(body.text ?? ''),
      pinned: false,
      isPoll: Boolean(body.isPoll),
      poll: body.isPoll
        ? { options: options.map((label) => ({ id: nextId('opt'), label, votes: 0 })), votedOptionId: null }
        : null,
      likeCount: 0,
      liked: false,
      comments: [],
      createdAt: new Date().toISOString(),
    };
    posts.unshift(post);
    return { data: post };
  }

  const likeMatch = pathname.match(/^\/posts\/([^/]+)\/like$/);
  if (likeMatch) {
    const post = posts.find((item) => item.id === likeMatch[1]);
    if (post) {
      const liking = method === 'POST';
      post.liked = liking;
      post.likeCount = Math.max(0, post.likeCount + (liking ? 1 : -1));
    }
    return { data: {} };
  }
  const commentMatch = pathname.match(/^\/posts\/([^/]+)\/comments$/);
  if (commentMatch && method === 'POST') {
    const post = posts.find((item) => item.id === commentMatch[1]);
    post?.comments.push({ id: nextId('comment'), authorId: user.id, text: String(body.text ?? ''), createdAt: new Date().toISOString() });
    return { data: {} };
  }
  const reportPostMatch = pathname.match(/^\/posts\/([^/]+)\/report$/);
  if (reportPostMatch && method === 'POST') {
    const postId = reportPostMatch[1]!;
    if (!reports.some((report) => report.postId === postId && report.open)) {
      reports.unshift({
        id: nextId('report'),
        reason: String(body.reason ?? 'Reported'),
        reportedBy: amaraProfile.fullName,
        at: new Date().toISOString(),
        batchId: 'batch-50',
        batch: '50th batch',
        feed: posts.find((post) => post.id === postId)?.communityId === 'community-cse' ? 'department' : 'batch',
        postId,
        open: true,
      });
    }
    return { data: {} };
  }
  const voteMatch = pathname.match(/^\/posts\/([^/]+)\/vote$/);
  if (voteMatch && method === 'POST') {
    const post = posts.find((item) => item.id === voteMatch[1]);
    const option = post?.poll?.options.find((item) => item.id === body.optionId);
    if (post?.poll && option && !post.poll.votedOptionId) {
      option.votes += 1;
      post.poll.votedOptionId = option.id;
    }
    return { data: {} };
  }
  const pinMatch = pathname.match(/^\/moderation\/posts\/([^/]+)\/pin$/);
  if (pinMatch) {
    const post = posts.find((item) => item.id === pinMatch[1]);
    if (post) post.pinned = method === 'POST';
    return { data: {} };
  }
  const removePostMatch = pathname.match(/^\/moderation\/posts\/([^/]+)\/remove$/);
  if (removePostMatch && method === 'POST') {
    const index = posts.findIndex((item) => item.id === removePostMatch[1]);
    if (index >= 0) posts.splice(index, 1);
    reports.forEach((report) => {
      if (report.postId === removePostMatch[1]) report.open = false;
    });
    return { data: {} };
  }
  const removeCommentMatch = pathname.match(/^\/moderation\/comments\/([^/]+)\/remove$/);
  if (removeCommentMatch && method === 'POST') {
    for (const post of posts) post.comments = post.comments.filter((comment) => comment.id !== removeCommentMatch[1]);
    return { data: {} };
  }

  if (pathname === '/discover') {
    const list = people.filter((p) => p.state === 'active' && matches(p, '', query.get('department') ?? '', query.get('gradYear') ?? '', query.get('batchId') ?? ''));
    return page(list.map(directoryCard));
  }
  if (pathname === '/search/alumni') {
    const list = people.filter((p) => p.state === 'active' && matches(p, query.get('q') ?? '', query.get('department') ?? '', query.get('gradYear') ?? '', query.get('batchId') ?? ''));
    return page(list.map(directoryCard));
  }
  if (pathname === '/connections' && method === 'POST') {
    const target = findPerson(String(body.addresseeId ?? ''));
    if (target && target.connection === 'none') {
      target.connection = 'requested';
      target.connectionId = nextId('conn');
    }
    return { data: {} };
  }
  const respond = pathname.match(/^\/connections\/([^/]+)$/);
  if (respond && method === 'PATCH') {
    const target = people.find((p) => p.connectionId === respond[1]);
    if (target) target.connection = body.status === 'ACCEPTED' ? 'connected' : 'none';
    return { data: {} };
  }

  if (pathname === '/conversations' && method === 'GET') {
    return {
      data: conversations.map((conversation) => {
        const other = authorOf(conversation.participantId);
        const last = conversation.messages[conversation.messages.length - 1];
        return {
          id: conversation.id,
          participant: other,
          lastMessage: last ? { text: last.text, createdAt: last.createdAt } : null,
        };
      }),
    };
  }
  if (pathname === '/conversations' && method === 'POST') {
    const recipientId = String(body.recipientId ?? '');
    let conversation = conversations.find((item) => item.participantId === recipientId);
    if (!conversation) {
      conversation = { id: nextId('conv'), participantId: recipientId, messages: [] };
      conversations.unshift(conversation);
    }
    const last = conversation.messages[conversation.messages.length - 1];
    return { data: { id: conversation.id, participant: authorOf(recipientId), lastMessage: last ? { text: last.text, createdAt: last.createdAt } : null } };
  }
  const messagesMatch = pathname.match(/^\/conversations\/([^/]+)\/messages$/);
  if (messagesMatch && method === 'GET') {
    const conversation = conversations.find((item) => item.id === messagesMatch[1]);
    const list = [...(conversation?.messages ?? [])].reverse().map((message) => ({
      id: message.id,
      text: message.text,
      createdAt: message.createdAt,
      sender: authorOf(message.senderId),
    }));
    return { data: list };
  }
  if (messagesMatch && method === 'POST') {
    const conversation = conversations.find((item) => item.id === messagesMatch[1]);
    const message: StoredMessage = { id: nextId('msg'), text: String(body.text ?? ''), createdAt: new Date().toISOString(), senderId: user.id };
    conversation?.messages.push(message);
    return { data: { ...message, sender: authorOf(message.senderId) } };
  }

  if (pathname === '/jobs' && method === 'GET') {
    return page(jobs.map((job) => ({
      id: job.id,
      title: job.title,
      company: job.company,
      location: job.location,
      type: job.type,
      description: job.description,
      applyUrl: job.applyUrl,
      createdAt: job.createdAt,
      postedBy: authorOf(job.postedById),
    })));
  }
  if (pathname === '/jobs' && method === 'POST') {
    const job: Job = {
      id: nextId('job'),
      title: String(body.title ?? ''),
      company: String(body.company ?? ''),
      location: (body.location as string | undefined) ?? null,
      type: (body.type as Job['type']) ?? 'FULL_TIME',
      description: String(body.description ?? ''),
      applyUrl: (body.applyUrl as string | undefined) ?? null,
      createdAt: new Date().toISOString(),
      postedById: user.id,
      referrals: [],
    };
    jobs.unshift(job);
    return { data: job };
  }
  const jobDelete = pathname.match(/^\/jobs\/([^/]+)$/);
  if (jobDelete && method === 'DELETE') {
    const index = jobs.findIndex((job) => job.id === jobDelete[1]);
    if (index >= 0) jobs.splice(index, 1);
    return { data: {} };
  }
  const referral = pathname.match(/^\/jobs\/([^/]+)\/referral-request$/);
  if (referral && method === 'POST') {
    const job = jobs.find((item) => item.id === referral[1]);
    job?.referrals.push({ id: nextId('ref'), message: String(body.message ?? ''), status: 'PENDING', createdAt: new Date().toISOString(), requesterId: user.id });
    return { data: {} };
  }
  const referralList = pathname.match(/^\/jobs\/([^/]+)\/referral-requests$/);
  if (referralList) {
    const job = jobs.find((item) => item.id === referralList[1]);
    return {
      data: (job?.referrals ?? []).map((item) => ({
        id: item.id,
        message: item.message,
        status: item.status,
        createdAt: item.createdAt,
        requester: authorOf(item.requesterId),
      })),
    };
  }

  if (pathname === '/events' && method === 'GET') {
    return page(events.map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      location: event.location,
      startAt: event.startAt,
      endAt: event.endAt,
      createdAt: event.createdAt,
      createdBy: authorOf(event.createdById),
      goingCount: event.goingCount,
      myStatus: event.myStatus,
    })));
  }
  if (pathname === '/events' && method === 'POST') {
    const event: StoredEvent = {
      id: nextId('event'),
      title: String(body.title ?? ''),
      description: String(body.description ?? ''),
      location: (body.location as string | undefined) ?? null,
      startAt: String(body.startAt ?? new Date().toISOString()),
      endAt: (body.endAt as string | undefined) ?? null,
      createdAt: new Date().toISOString(),
      createdById: user.id,
      goingCount: 1,
      interestedCount: 0,
      myStatus: 'GOING',
      attendeeIds: [user.id],
    };
    events.unshift(event);
    return { data: event };
  }
  const eventDelete = pathname.match(/^\/events\/([^/]+)$/);
  if (eventDelete && method === 'DELETE') {
    const index = events.findIndex((event) => event.id === eventDelete[1]);
    if (index >= 0) events.splice(index, 1);
    return { data: {} };
  }
  const rsvp = pathname.match(/^\/events\/([^/]+)\/rsvp$/);
  if (rsvp && method === 'POST') {
    const event = events.find((item) => item.id === rsvp[1]);
    if (event) {
      if (event.myStatus === 'GOING') event.goingCount = Math.max(0, event.goingCount - 1);
      event.myStatus = body.status as StoredEvent['myStatus'];
      if (event.myStatus === 'GOING') event.goingCount += 1;
      if (event.myStatus === 'GOING' && !event.attendeeIds.includes(user.id)) event.attendeeIds.push(user.id);
    }
    return { data: event };
  }
  const attendees = pathname.match(/^\/events\/([^/]+)\/attendees$/);
  if (attendees) {
    const event = events.find((item) => item.id === attendees[1]);
    return { data: (event?.attendeeIds ?? []).map((id) => authorOf(id)) };
  }

  if (pathname === '/notifications') {
    return { data: notifications, unreadCount: notifications.filter((item) => !item.readAt).length };
  }
  if (pathname === '/notifications/read' && method === 'POST') {
    const ids = Array.isArray(body.ids) ? (body.ids as string[]) : null;
    notifications.forEach((item) => {
      if (body.all || !ids || ids.includes(item.id)) item.readAt = item.readAt ?? new Date().toISOString();
    });
    return { data: {} };
  }

  const alumni = pathname.match(/^\/alumni\/([^/]+)$/);
  if (alumni) {
    if (alumni[1] === 'user-amara') {
      const profile: ApiPublicProfile = {
        userId: 'user-amara',
        fullName: amaraProfile.fullName,
        avatarUrl: amaraProfile.avatarUrl,
        department: amaraProfile.department,
        graduationYear: amaraProfile.graduationYear,
        batch: amaraProfile.batch,
        moderates: isModeratorView() ? ['50th batch'] : [],
        jobTitle: amaraProfile.jobTitle,
        currentCompany: amaraProfile.currentCompany,
        city: amaraProfile.city,
        country: amaraProfile.country,
        bio: amaraProfile.bio,
        linkedinUrl: amaraProfile.linkedinUrl,
        githubUrl: amaraProfile.githubUrl,
        portfolioUrl: amaraProfile.portfolioUrl,
        personalSiteUrl: amaraProfile.personalSiteUrl,
        cover: amaraProfile.cover,
        career,
        skills,
        stats: { connections: 8, posts: 2 },
        adminView: null,
      };
      return { data: profile };
    }
    const found = findPerson(alumni[1]!);
    if (!found) throw new Error('Profile not available');
    return { data: toPublic(found) };
  }

  if (pathname === '/moderation/me') {
    if (!isModeratorView()) return { data: { department: 'Computer Science', batches: [] } };
    const batch = batches.find((item) => item.id === 'batch-50')!;
    const view = batchView(batch);
    return {
      data: {
        department: 'Computer Science',
        batches: [{ id: view.id, number: view.number, label: view.label, graduationYear: view.graduationYear, memberCount: view.memberCount, pendingCount: view.pendingCount, openReports: view.openReports }],
      },
    };
  }
  if (pathname === '/moderation/approvals') {
    return {
      data: people
        .filter((p) => p.state === 'pending' && p.batchId === 'batch-50')
        .map((p) => ({
          id: p.id,
          name: p.name,
          avatar: face(p.id, p.name),
          studentId: p.studentId,
          gradYear: p.gradYear,
          batchId: p.batchId,
          batch: p.batch ?? '50th batch',
          signedUpAt: p.joinedAt,
          flag: p.flag,
        })),
    };
  }
  if (pathname === '/moderation/reports') {
    return {
      data: reports
        .filter((report) => report.open && report.batchId === 'batch-50')
        .map((report) => {
          const post = posts.find((item) => item.id === report.postId);
          return {
            id: report.id,
            reason: report.reason,
            reportedBy: report.reportedBy,
            at: report.at,
            batch: report.batch,
            feed: report.feed,
            canRemove: true,
            post: {
              id: report.postId,
              text: post?.text ?? 'This post was removed.',
              createdAt: post?.createdAt ?? report.at,
              author: authorOf(post?.authorId ?? 'user-sofia'),
            },
          };
        }),
    };
  }
  const modMembers = pathname.match(/^\/moderation\/batches\/([^/]+)\/members$/);
  if (modMembers) {
    const batchId = modMembers[1];
    const members = people
      .filter((p) => p.batchId === batchId && p.state === 'active')
      .map((p) => ({ id: p.id, name: p.name, avatar: face(p.id, p.name), title: p.title, gradYear: p.gradYear, isModerator: false }));
    if (batchId === 'batch-50') {
      members.unshift({ id: 'user-amara', name: amaraProfile.fullName, avatar: face('user-amara', amaraProfile.fullName), title: amaraProfile.jobTitle ?? '', gradYear: String(amaraProfile.graduationYear), isModerator: true });
    }
    return { data: members };
  }
  const modApprove = pathname.match(/^\/moderation\/approvals\/([^/]+)\/approve$/);
  if (modApprove && method === 'POST') {
    const target = findPerson(modApprove[1]!);
    if (target) {
      target.state = 'active';
      target.flag = null;
    }
    audit.unshift({ id: nextId('audit'), action: 'USER_APPROVED', actor: amaraProfile.fullName, actorDepartment: 'Computer Science', target: target?.name ?? null, details: 'Approved by batch moderator', at: new Date().toISOString() });
    return { data: {} };
  }
  const modFlag = pathname.match(/^\/moderation\/approvals\/([^/]+)\/flag$/);
  if (modFlag && method === 'POST') {
    const target = findPerson(modFlag[1]!);
    if (target) target.flag = { by: amaraProfile.fullName, note: String(body.note ?? ''), at: new Date().toISOString() };
    return { data: {} };
  }
  const modReport = pathname.match(/^\/moderation\/reports\/([^/]+)\/(dismiss|remove)$/);
  if (modReport && method === 'POST') {
    const report = reports.find((item) => item.id === modReport[1]);
    if (report) {
      report.open = false;
      if (modReport[2] === 'remove') {
        const index = posts.findIndex((item) => item.id === report.postId);
        if (index >= 0) posts.splice(index, 1);
      }
    }
    return { data: {} };
  }

  if (pathname === '/admin/stats') {
    return {
      data: {
        totalAlumni: 1284,
        activeUsers: people.filter((p) => p.state === 'active').length + 1,
        jobPosts: jobs.length,
        upcomingEvents: events.length,
      },
    };
  }
  if (pathname === '/admin/verification-queue') {
    return {
      data: people
        .filter((p) => p.state === 'pending' && p.department === 'Computer Science')
        .map((p) => ({
          id: p.id,
          name: p.name,
          department: p.department,
          studentId: p.studentId,
          gradYear: p.gradYear,
          avatar: face(p.id, p.name),
          batch: p.batch,
          flag: p.flag,
        })),
    };
  }
  const verify = pathname.match(/^\/admin\/verification-queue\/([^/]+)\/(approve|reject)$/);
  if (verify && method === 'POST') {
    const target = findPerson(verify[1]!);
    if (target) target.state = verify[2] === 'approve' ? 'active' : 'suspended';
    return { data: {} };
  }
  if (pathname === '/admin/moderation-queue') {
    return {
      data: reports
        .filter((report) => report.open)
        .map((report) => {
          const post = posts.find((item) => item.id === report.postId);
          return {
            id: report.id,
            reason: report.reason,
            reportedBy: report.reportedBy,
            post: { id: report.postId, text: post?.text ?? '', department: 'Computer Science' },
            feed: report.feed === 'department' ? 'Department feed' : report.batch,
          };
        }),
    };
  }
  const adminReport = pathname.match(/^\/admin\/moderation-queue\/([^/]+)\/(dismiss|remove)$/);
  if (adminReport && method === 'POST') {
    const report = reports.find((item) => item.id === adminReport[1]);
    if (report) {
      report.open = false;
      if (adminReport[2] === 'remove') {
        const index = posts.findIndex((item) => item.id === report.postId);
        if (index >= 0) posts.splice(index, 1);
      }
    }
    return { data: {} };
  }
  if (pathname === '/admin/admins' && method === 'GET') return { data: admins };
  if (pathname === '/admin/admins' && method === 'POST') {
    const row: AdminRow = {
      id: nextId('admin'),
      name: String(body.name ?? 'New admin'),
      email: String(body.email ?? ''),
      role: 'DEPT_ADMIN',
      department: body.department ? String(body.department) : null,
      status: 'EMAIL_VERIFIED',
      mustChangePassword: true,
    };
    admins.push(row);
    return { data: { admin: row, invited: true } };
  }
  const adminPatch = pathname.match(/^\/admin\/admins\/([^/]+)$/);
  if (adminPatch && method === 'PATCH') {
    const row = admins.find((item) => item.id === adminPatch[1]);
    if (row) {
      if (body.status === 'EMAIL_VERIFIED' || body.status === 'SUSPENDED') row.status = body.status;
      if (typeof body.department === 'string') row.department = body.department;
    }
    return { data: row };
  }
  if (pathname.match(/^\/admin\/admins\/([^/]+)\/reset-password$/) && method === 'POST') {
    return { data: { invited: true } };
  }
  if (pathname === '/admin/users' && method === 'GET') {
    const q = query.get('q') ?? '';
    const state = query.get('state') ?? '';
    const batch = query.get('batch') ?? '';
    const list = people.filter((p) => {
      if (p.department !== 'Computer Science') return false;
      if (state && p.state !== state) return false;
      if (batch === 'none' && p.batchId) return false;
      if (batch && batch !== 'none' && p.batchId !== batch) return false;
      if (!q) return true;
      return [p.name, p.email, p.studentId].join(' ').toLowerCase().includes(q.toLowerCase());
    });
    return page(list.map(userRow));
  }
  const userDetail = pathname.match(/^\/admin\/users\/([^/]+)$/);
  if (userDetail && method === 'GET') {
    const found = findPerson(userDetail[1]!);
    if (!found) throw new Error('User not found');
    return {
      data: {
        ...userRow(found),
        phone: found.phone,
        city: found.city,
        country: found.country,
        activity: {
          posts: posts.filter((post) => post.authorId === found.id).length,
          comments: posts.reduce((sum, post) => sum + post.comments.filter((comment) => comment.authorId === found.id).length, 0),
          connections: 4,
          jobs: jobs.filter((job) => job.postedById === found.id).length,
          reportsAgainst: reports.filter((report) => posts.find((post) => post.id === report.postId)?.authorId === found.id).length,
        },
        history: audit.filter((entry) => entry.target === found.name),
      },
    };
  }
  const userActivity = pathname.match(/^\/admin\/users\/([^/]+)\/activity$/);
  if (userActivity) return { data: activityFor(userActivity[1]!) };
  const suspend = pathname.match(/^\/admin\/users\/([^/]+)\/suspend$/);
  if (suspend && method === 'POST') {
    const target = findPerson(suspend[1]!);
    if (target) target.state = 'suspended';
    audit.unshift({ id: nextId('audit'), action: 'USER_SUSPENDED', actor: 'Nadia Chowdhury', actorDepartment: 'Computer Science', target: target?.name ?? null, details: String(body.reason ?? ''), at: new Date().toISOString() });
    return { data: {} };
  }
  const reactivate = pathname.match(/^\/admin\/users\/([^/]+)\/reactivate$/);
  if (reactivate && method === 'POST') {
    const target = findPerson(reactivate[1]!);
    if (target) target.state = 'active';
    return { data: {} };
  }
  const setBatch = pathname.match(/^\/admin\/users\/([^/]+)\/batch$/);
  if (setBatch && method === 'PUT') {
    const target = findPerson(setBatch[1]!);
    const batch = batches.find((item) => item.id === body.batchId);
    if (target) {
      target.batchId = batch?.id ?? null;
      target.batch = batch?.label ?? null;
    }
    return { data: {} };
  }

  if (pathname === '/admin/departments' && method === 'GET') {
    return { data: departments.map((dept) => ({ id: dept.id, name: dept.name, ...deptStats(dept.name) })) };
  }
  if (pathname === '/admin/departments' && method === 'POST') {
    const name = String(body.name ?? '').trim();
    const dept = { id: nextId('dept'), name };
    departments.push(dept);
    const admin = admins.find((item) => item.id === body.adminId);
    if (admin) admin.department = name;
    return { data: { department: dept, admin: admin ?? null, invited: false } };
  }
  const deptPatch = pathname.match(/^\/admin\/departments\/([^/]+)$/);
  if (deptPatch && method === 'PATCH') {
    const dept = departments.find((item) => item.id === deptPatch[1]);
    if (dept && typeof body.name === 'string') {
      const previous = dept.name;
      dept.name = body.name;
      admins.forEach((admin) => {
        if (admin.department === previous) admin.department = dept.name;
      });
      people.forEach((p) => {
        if (p.department === previous) p.department = dept.name;
      });
    }
    return { data: dept };
  }
  if (deptPatch && method === 'DELETE') {
    const index = departments.findIndex((item) => item.id === deptPatch[1]);
    if (index >= 0) departments.splice(index, 1);
    return { data: {} };
  }
  if (pathname === '/admin/audit-log') return { data: audit };

  const content = pathname.match(/^\/admin\/content\/(posts|jobs|events)$/);
  if (content) {
    if (content[1] === 'posts') return page(posts.map(contentPost));
    if (content[1] === 'jobs') return page(jobs.map(contentJob));
    return page(events.map(contentEvent));
  }

  if (pathname === '/admin/batches' && method === 'GET') {
    const cs = batches.filter((batch) => batch.department === 'Computer Science');
    return { data: { unplacedMembers: people.filter((p) => p.department === 'Computer Science' && !p.batchId && p.state === 'active').length, batches: cs.map(batchView) } };
  }
  if (pathname === '/admin/batches' && method === 'POST') {
    const number = Number(body.number);
    const batch: Batch = {
      id: nextId('batch'),
      department: 'Computer Science',
      number,
      label: `${number}${number % 10 === 1 && number % 100 !== 11 ? 'st' : number % 10 === 2 && number % 100 !== 12 ? 'nd' : number % 10 === 3 && number % 100 !== 13 ? 'rd' : 'th'} batch`,
      graduationYear: body.graduationYear == null ? null : Number(body.graduationYear),
      archived: false,
      moderatorIds: [],
    };
    batches.push(batch);
    return { data: batch };
  }
  const batchPatch = pathname.match(/^\/admin\/batches\/([^/]+)$/);
  if (batchPatch && method === 'PATCH') {
    const batch = batches.find((item) => item.id === batchPatch[1]);
    if (batch) {
      if (typeof body.number === 'number') batch.number = body.number;
      if ('graduationYear' in body) batch.graduationYear = body.graduationYear == null ? null : Number(body.graduationYear);
      if (typeof body.archived === 'boolean') batch.archived = body.archived;
    }
    return { data: {} };
  }
  if (batchPatch && method === 'DELETE') {
    const index = batches.findIndex((item) => item.id === batchPatch[1]);
    if (index >= 0) batches.splice(index, 1);
    return { data: {} };
  }
  const addMod = pathname.match(/^\/admin\/batches\/([^/]+)\/moderators$/);
  if (addMod && method === 'POST') {
    const batch = batches.find((item) => item.id === addMod[1]);
    const userId = String(body.userId ?? '');
    if (batch && !batch.moderatorIds.includes(userId)) batch.moderatorIds.push(userId);
    return { data: {} };
  }
  const removeMod = pathname.match(/^\/admin\/batches\/([^/]+)\/moderators\/([^/]+)$/);
  if (removeMod && method === 'DELETE') {
    const batch = batches.find((item) => item.id === removeMod[1]);
    if (batch) batch.moderatorIds = batch.moderatorIds.filter((id) => id !== removeMod[2]);
    return { data: {} };
  }
  const candidates = pathname.match(/^\/admin\/batches\/([^/]+)\/candidates$/);
  if (candidates) {
    const batch = batches.find((item) => item.id === candidates[1]);
    return {
      data: people
        .filter((p) => p.department === 'Computer Science' && p.state === 'active')
        .map((p) => ({ id: p.id, name: p.name, avatar: face(p.id, p.name), batch: p.batch, inBatch: p.batchId === batch?.id })),
    };
  }
  if (pathname === '/admin/batch-activity') return { data: batchActivity };

  return { data: {} };
}

export function previewRequest<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  const url = new URL(path, 'http://preview.local');
  const body = (options.body ?? {}) as Record<string, unknown>;
  return Promise.resolve(route(method, url.pathname, url.searchParams, body) as T);
}
