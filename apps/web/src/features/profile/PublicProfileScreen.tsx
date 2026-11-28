import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Card, CardTitle, EmptyState, SkeletonList } from '@/components/ui';
import { useAuthStore } from '@/stores/useAuthStore';
import type { ProfileSubtab } from '@/types';
import { AboutPanel } from './AboutPanel';
import { ProfileHeader } from './ProfileHeader';
import { useAlumniProfileQuery } from './profileApi';

function formatRange(start: string, end: string | null) {
  const s = new Date(start).getFullYear();
  return end ? (new Date(end).getFullYear() === s ? String(s) : `${s} — ${new Date(end).getFullYear()}`) : `${s} — Present`;
}

/** Someone else's profile: the same layout as your own, read-only. */
export function PublicProfileScreen() {
  const { userId } = useParams();
  const me = useAuthStore((s) => s.user);
  const { data, isLoading, isError } = useAlumniProfileQuery(userId);
  const [subtab, setSubtab] = useState<ProfileSubtab>('about');

  if (userId === me?.id) return <Navigate to="/app/profile" replace />;
  if (isLoading) return <SkeletonList variant="post" count={2} />;
  if (isError || !data) {
    return (
      <EmptyState>
        This profile isn&apos;t available.{' '}
        <Link to="/app/network" className="font-bold text-primary-dark">
          Back to Network
        </Link>
      </EmptyState>
    );
  }

  return (
    <>
      <ProfileHeader profile={data} stats={data.stats} moderates={data.moderates} subtab={subtab} onSubtabChange={setSubtab} readOnly />
      <div key={subtab} className="flex animate-fade-up flex-col gap-4">
      {subtab === 'about' && <AboutPanel email={data.adminView?.email} profile={data} admin={data.adminView} />}

      {subtab === 'career' && (
        <Card className="p-5">
          <div className="mb-4">
            <CardTitle>Career history</CardTitle>
          </div>
          {data.career.length === 0 ? (
            <EmptyState>No career history shared yet.</EmptyState>
          ) : (
            data.career.map((c) => (
              <div key={c.id} className="border-t border-line py-3 first:border-t-0 first:pt-0">
                <p className="font-display text-sm font-bold text-ink">{c.position}</p>
                <p className="font-sans text-[12.5px] font-medium text-muted">
                  {c.company} · {formatRange(c.startDate, c.endDate)}
                </p>
              </div>
            ))
          )}
        </Card>
      )}

      {subtab === 'skills' && (
        <Card className="p-5">
          <div className="mb-4">
            <CardTitle>Skills</CardTitle>
          </div>
          {data.skills.length === 0 ? (
            <EmptyState>No skills shared yet.</EmptyState>
          ) : (
            <div className="flex flex-col gap-3">
              {data.skills.map((sk) => (
                <div key={sk.id}>
                  <div className="mb-1.5 font-sans text-[13px] font-semibold text-ink">
                    {sk.skill.name} <span className="font-medium text-faint">· {sk.skill.category}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-primary-tint/40">
                    <div className="h-1.5 rounded-full bg-primary" style={{ width: `${sk.proficiency}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
      </div>
    </>
  );
}
