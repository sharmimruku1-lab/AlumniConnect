/**
 * Seed data, carried over verbatim from the prototype's `state` block.
 *
 * This is the ONLY module that fabricates data. When the API from
 * AlumniConnect_Architecture_v1.0.md §6.2 exists, replace these exports with
 * TanStack Query hooks — nothing else in the app should need to change.
 */
import type { AdminStat, JobPost, ModerationItem, PendingVerification, Post, UpcomingEvent } from '@/types';

export const UNIVERSITY_NAME = 'Daffodil International University';
export const UNIVERSITY_INITIAL = 'D';
export const EMAIL_DOMAIN = 'diu.edu.bd';

export const DEPARTMENTS = ['Computer Science', 'Business', 'Design', 'Mechanical Eng.'];
export const GRAD_YEARS = ['2024', '2022', '2020', '2018'];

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
