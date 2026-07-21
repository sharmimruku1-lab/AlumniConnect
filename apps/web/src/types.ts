/**
 * Domain types for the prototype implementation.
 *
 * These deliberately mirror the entity names in
 * AlumniConnect_Architecture_v1.0.md §5 so that swapping the mock data layer
 * for real API responses is a change of source, not a change of shape.
 */

export type Role = 'alumni' | 'admin';
export type CommunityKind = 'batch' | 'department';
export type ConnectionStatus = 'none' | 'requested' | 'connected';
export type ProfileSubtab = 'about' | 'career' | 'skills';
export type NetworkSubtab = 'discover' | 'requests' | 'connections';

export interface Profile {
  name: string;
  department: string;
  gradYear: string;
  title: string;
  company: string;
  city: string;
  country: string;
  bio: string;
  avatar: string;
  /** CSS gradient string for the profile cover banner. */
  cover: string;
}

export interface Comment {
  author: string;
  avatar: string;
  text: string;
}

export interface PollOption {
  label: string;
  votes: number;
}

export interface Post {
  id: number;
  author: string;
  avatar: string;
  /** Pre-rendered byline, e.g. "Batch of 2020 · 2h ago". */
  meta: string;
  text: string;
  isPoll: boolean;
  options?: PollOption[];
  voted?: boolean;
  likes: number;
  liked: boolean;
  commentsOpen: boolean;
  newComment: string;
  comments: Comment[];
}

export interface CareerEntry {
  role: string;
  company: string;
  dates: string;
  desc: string;
  /** Timeline marker colour; most recent entry is brand blue. */
  dotColor: string;
}

export interface Skill {
  name: string;
  category: string;
  /** Proficiency 0–100, drives the meter width. */
  level: number;
}

export interface Person {
  id: number;
  name: string;
  title: string;
  department: string;
  gradYear: string;
  avatar: string;
  status: ConnectionStatus;
}

export interface ConnectionRequest {
  id: number;
  name: string;
  title: string;
  mutual: number;
  avatar: string;
}

export interface Connection {
  name: string;
  title: string;
  avatar: string;
}

export interface PendingVerification {
  id: number;
  name: string;
  department: string;
  studentId: string;
  gradYear: string;
  avatar: string;
}

export interface ModerationItem {
  id: number;
  title: string;
  reportedBy: string;
  reason: string;
}

export interface AdminStat {
  label: string;
  value: string;
  trend: string;
  /** 'success' renders green, 'muted' renders grey. */
  trendTone: 'success' | 'muted';
}

export interface UpcomingEvent {
  day: string;
  month: string;
  title: string;
  meta: string;
}

export interface JobPost {
  title: string;
  company: string;
  type: string;
}
