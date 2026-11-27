import { useCareerEntriesQuery, useProfileQuery, useSkillsQuery } from './profileApi';

interface Step {
  done: boolean;
  /** What to tell the member when this is the next thing to do. */
  hint: string;
  action: string;
}

/**
 * How complete the member's profile is, and the single most useful next step.
 * Purely derived from data the profile screen already loads — nothing new on the server.
 */
export function useProfileCompletion(): { percent: number; next: Step | null; loading: boolean } {
  const { data: me, isLoading } = useProfileQuery();
  const { data: skills } = useSkillsQuery();
  const { data: career } = useCareerEntriesQuery();
  const p = me?.profile;

  if (!p) return { percent: 0, next: null, loading: isLoading };

  const steps: Step[] = [
    { done: !!(p.jobTitle || p.currentCompany), hint: 'Add where you work so classmates can find you.', action: 'Add your work' },
    { done: (skills?.length ?? 0) > 0, hint: 'Add a few skills so people know what you do.', action: 'Add skills' },
    { done: (career?.length ?? 0) > 0, hint: 'Add your career history to your timeline.', action: 'Add career history' },
    { done: !!(p.bio || p.careerSummary), hint: 'Write a short bio to introduce yourself.', action: 'Write a bio' },
    { done: !!(p.city || p.country), hint: 'Add your city so nearby alumni can find you.', action: 'Add your location' },
    { done: !!(p.linkedinUrl || p.githubUrl || p.portfolioUrl || p.personalSiteUrl), hint: 'Link your LinkedIn or portfolio.', action: 'Add a link' },
  ];
  const done = steps.filter((s) => s.done).length + 1; // name, department and batch come from registration
  const percent = Math.round((done / (steps.length + 1)) * 100);
  return { percent, next: steps.find((s) => !s.done) ?? null, loading: false };
}
