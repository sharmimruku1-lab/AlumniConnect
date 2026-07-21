/**
 * Seed data, carried over verbatim from the prototype's `state` block.
 *
 * This is the ONLY module that fabricates data. When the API from
 * AlumniConnect_Architecture_v1.0.md §6.2 exists, replace these exports with
 * TanStack Query hooks — nothing else in the app should need to change.
 */
import type {
  AdminStat,
  CareerEntry,
  Connection,
  ConnectionRequest,
  JobPost,
  ModerationItem,
  PendingVerification,
  Person,
  Post,
  Profile,
  Skill,
  UpcomingEvent,
} from '@/types';

export const UNIVERSITY_NAME = 'Daffodil International University';
export const UNIVERSITY_INITIAL = 'D';
export const EMAIL_DOMAIN = 'diu.edu.bd';

export const DEPARTMENTS = ['Computer Science', 'Business', 'Design', 'Mechanical Eng.'];
export const GRAD_YEARS = ['2024', '2022', '2020', '2018'];

export const initialProfile: Profile = {
  name: 'Amara Okafor',
  department: 'Computer Science',
  gradYear: '2020',
  title: 'Senior Software Engineer',
  company: 'Nimbus Analytics',
  city: 'Austin',
  country: 'USA',
  bio: 'Building developer tools by day, mentoring CS juniors by night.',
  avatar: 'https://i.pravatar.cc/200?img=68',
  cover: 'linear-gradient(120deg,#2563EB,#1D4ED8 60%,#F97316)',
};

export const initialPosts: Post[] = [
  {
    id: 1,
    author: 'Priya Ramanathan',
    avatar: 'https://i.pravatar.cc/64?img=47',
    meta: 'Batch of 2020 · 2h ago',
    text: 'Just got promoted to Staff Engineer at Google! Grateful for everything I learned here at Ridgeview. Happy to mentor anyone from our batch heading into big tech interviews 🎉',
    isPoll: false,
    likes: 38,
    liked: false,
    commentsOpen: false,
    newComment: '',
    comments: [
      {
        author: 'Amara Okafor',
        avatar: 'https://i.pravatar.cc/64?img=68',
        text: 'Congrats Priya!! So well deserved 🙌',
      },
      {
        author: 'David Osei',
        avatar: 'https://i.pravatar.cc/64?img=15',
        text: 'Amazing news, would love to grab that mentoring offer sometime',
      },
    ],
  },
  {
    id: 2,
    author: 'CS Department Community',
    avatar: 'https://i.pravatar.cc/64?img=5',
    meta: 'Department announcement · 1d ago',
    text: 'Reminder: the annual CS Alumni Homecoming Mixer is happening next month. RSVP from the Events tab — food, networking, and a few surprise guest speakers 👀',
    isPoll: false,
    likes: 21,
    liked: false,
    commentsOpen: false,
    newComment: '',
    comments: [],
  },
  {
    id: 3,
    author: 'Batch of 2020 Community',
    avatar: 'https://i.pravatar.cc/64?img=33',
    meta: 'Poll · 3d ago',
    text: 'What should our 5-year reunion theme be?',
    isPoll: true,
    options: [
      { label: 'Rooftop evening', votes: 54 },
      { label: 'Casual daytime picnic', votes: 31 },
      { label: 'Formal gala dinner', votes: 15 },
    ],
    voted: false,
    likes: 9,
    liked: false,
    commentsOpen: false,
    newComment: '',
    comments: [
      {
        author: 'Priya Ramanathan',
        avatar: 'https://i.pravatar.cc/64?img=47',
        text: 'Rooftop evening please, always 🌇',
      },
    ],
  },
];

export const initialCareerEntries: CareerEntry[] = [
  {
    role: 'Senior Software Engineer',
    company: 'Nimbus Analytics',
    dates: '2023 — Present',
    desc: 'Leading the platform team building real-time data pipelines.',
    dotColor: '#2563EB',
  },
  {
    role: 'Software Engineer',
    company: 'Nimbus Analytics',
    dates: '2021 — 2023',
    desc: 'Shipped core billing and reporting features.',
    dotColor: '#93B4F0',
  },
  {
    role: 'Junior Developer',
    company: 'Brightlane Labs',
    dates: '2020 — 2021',
    desc: 'First engineering role after graduation, full-stack web apps.',
    dotColor: '#93B4F0',
  },
  {
    role: 'Graduated — B.Sc. Computer Science',
    company: UNIVERSITY_NAME,
    dates: '2020',
    desc: 'Class of 2020, Computer Science department.',
    dotColor: '#C7D6EF',
  },
];

export const initialSkills: Skill[] = [
  { name: 'React', category: 'Frameworks', level: 90 },
  { name: 'Node.js', category: 'Frameworks', level: 82 },
  { name: 'PostgreSQL', category: 'Databases', level: 75 },
  { name: 'AWS', category: 'Cloud', level: 68 },
  { name: 'System Design', category: 'Soft Skills', level: 80 },
  { name: 'Mentoring', category: 'Soft Skills', level: 88 },
];

export const initialDiscoverPeople: Person[] = [
  { id: 1, name: 'Wei Chen', title: 'Product Manager @ Meta', department: 'Business', gradYear: '2019', avatar: 'https://i.pravatar.cc/64?img=11', status: 'none' },
  { id: 2, name: 'Fatima Al-Sayed', title: 'UX Designer @ Adobe', department: 'Design', gradYear: '2021', avatar: 'https://i.pravatar.cc/64?img=25', status: 'none' },
  { id: 3, name: 'Marcus Webb', title: 'Founder @ Loopline', department: 'Business', gradYear: '2017', avatar: 'https://i.pravatar.cc/64?img=13', status: 'none' },
  { id: 4, name: 'Sofia Petrova', title: 'Data Scientist @ Spotify', department: 'Computer Science', gradYear: '2020', avatar: 'https://i.pravatar.cc/64?img=44', status: 'none' },
  { id: 5, name: 'David Osei', title: 'Mechanical Engineer @ Tesla', department: 'Mechanical Eng.', gradYear: '2020', avatar: 'https://i.pravatar.cc/64?img=15', status: 'connected' },
  { id: 6, name: 'Hana Kobayashi', title: 'iOS Engineer @ Stripe', department: 'Computer Science', gradYear: '2022', avatar: 'https://i.pravatar.cc/64?img=29', status: 'none' },
];

export const initialRequests: ConnectionRequest[] = [
  { id: 1, name: 'Leo Fernandez', title: 'Backend Engineer @ Shopify', mutual: 6, avatar: 'https://i.pravatar.cc/64?img=53' },
  { id: 2, name: 'Grace Kim', title: 'Marketing Lead @ Notion', mutual: 3, avatar: 'https://i.pravatar.cc/64?img=48' },
];

export const initialConnections: Connection[] = [
  { name: 'David Osei', title: 'Mechanical Engineer @ Tesla', avatar: 'https://i.pravatar.cc/64?img=15' },
  { name: 'Priya Ramanathan', title: 'Staff Engineer @ Google', avatar: 'https://i.pravatar.cc/64?img=47' },
  { name: 'Noah Bennett', title: 'Consultant @ McKinsey', avatar: 'https://i.pravatar.cc/64?img=22' },
];

export const initialPendingVerifications: PendingVerification[] = [
  { id: 1, name: 'Tariq Nasser', department: 'Computer Science', studentId: 'CS-20194', gradYear: '2024', avatar: 'https://i.pravatar.cc/64?img=8' },
  { id: 2, name: 'Isabella Rossi', department: 'Design', studentId: 'DS-20177', gradYear: '2022', avatar: 'https://i.pravatar.cc/64?img=31' },
  { id: 3, name: 'Kwame Mensah', department: 'Business', studentId: 'BU-20208', gradYear: '2024', avatar: 'https://i.pravatar.cc/64?img=51' },
];

export const initialModerationQueue: ModerationItem[] = [
  { id: 1, title: 'Post in Batch of 2018 community', reportedBy: '2 members', reason: 'Suspected spam link' },
  { id: 2, title: 'Comment on Job Board post', reportedBy: '1 member', reason: 'Off-topic advertising' },
];

export const adminStats: AdminStat[] = [
  { label: 'Total Alumni', value: '12,438', trend: '▲ 4.2% this month', trendTone: 'success' },
  { label: 'Active Users (30d)', value: '3,910', trend: '▲ 1.8% this month', trendTone: 'success' },
  { label: 'Job Posts', value: '286', trend: '▲ 12 this week', trendTone: 'success' },
  { label: 'Upcoming Events', value: '9', trend: '3 across departments', trendTone: 'muted' },
];

export const upcomingEvents: UpcomingEvent[] = [
  { day: '18', month: 'JUL', title: 'CS Homecoming Mixer', meta: 'Department event · RSVP open' },
  { day: '02', month: 'AUG', title: 'Batch of 2020 Reunion', meta: 'Rooftop venue · 54 going' },
];

export const jobPosts: JobPost[] = [
  { title: 'Backend Engineer', company: 'Shopify · Referral', type: 'Full-time' },
  { title: 'Product Design Intern', company: 'Adobe', type: 'Internship' },
];
