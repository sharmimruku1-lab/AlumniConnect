/**
 * Seed data, carried over verbatim from the prototype's `state` block.
 *
 * This is the ONLY module that fabricates data. When the API from
 * AlumniConnect_Architecture_v1.0.md §6.2 exists, replace these exports with
 * TanStack Query hooks — nothing else in the app should need to change.
 */
import type { JobPost, UpcomingEvent } from '@/types';

export const UNIVERSITY_NAME = 'Daffodil International University';
export const UNIVERSITY_INITIAL = 'D';
export const EMAIL_DOMAIN = 'diu.edu.bd';

export const DEPARTMENTS = ['Computer Science', 'Business', 'Design', 'Mechanical Eng.'];
export const GRAD_YEARS = ['2024', '2022', '2020', '2018'];

export const upcomingEvents: UpcomingEvent[] = [
  { day: '18', month: 'JUL', title: 'CS Homecoming Mixer', meta: 'Department event · RSVP open' },
  { day: '02', month: 'AUG', title: 'Batch of 2020 Reunion', meta: 'Rooftop venue · 54 going' },
];

export const jobPosts: JobPost[] = [
  { title: 'Backend Engineer', company: 'Shopify · Referral', type: 'Full-time' },
  { title: 'Product Design Intern', company: 'Adobe', type: 'Internship' },
];
