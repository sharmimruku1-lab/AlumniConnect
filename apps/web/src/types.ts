/**
 * Domain types for the prototype implementation.
 *
 * These deliberately mirror the entity names in
 * AlumniConnect_Architecture_v1.0.md §5 so that swapping the mock data layer
 * for real API responses is a change of source, not a change of shape.
 */

export type CommunityKind = 'batch' | 'department';
export type ConnectionStatus = 'none' | 'requested' | 'incoming' | 'connected';
export type ProfileSubtab = 'about' | 'career' | 'skills';
export type NetworkSubtab = 'discover' | 'requests' | 'connections';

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
