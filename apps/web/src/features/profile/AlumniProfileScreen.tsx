import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Avatar, Button, Card, CardTitle, EmptyState } from '@/components/ui';
import { avatarFor } from '@/lib/avatar';
import { PostComposer } from '@/features/feed/PostComposer';
import { useStartConversationMutation } from '@/features/messaging/messagingApi';
import { useConnectionsQuery } from '@/features/network/networkApi';
import { useAuthStore } from '@/stores/useAuthStore';
import type { ProfileSubtab } from '@/types';
import { useAlumniCareerQuery, useAlumniProfileQuery, useAlumniSkillsQuery, type ApiPublicProfile } from './profileApi';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-1 font-sans text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function ExternalLink({ label, href }: { label: string; href: string | null }) {
  return (
    <div>
      <p className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">{label}</p>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className="mt-1 block break-all font-sans text-sm font-semibold text-primary hover:underline"
        >
          {href}
        </a>
      ) : (
        <p className="mt-1 font-sans text-sm font-semibold text-muted">Not set</p>
      )}
    </div>
  );
}

function formatDateRange(startDate: string, endDate: string | null): string {
  const start = new Date(startDate).getFullYear();
  if (!endDate) return `${start} — Present`;
  const end = new Date(endDate).getFullYear();
  return start === end ? String(start) : `${start} — ${end}`;
}

function CareerTimeline({ userId }: { userId: string }) {
  const { data: entries = [], isLoading } = useAlumniCareerQuery(userId);

  return (
    <Card className="p-5">
      <CardTitle>Career timeline</CardTitle>
      {isLoading ? (
        <EmptyState>Loading…</EmptyState>
      ) : entries.length === 0 ? (
        <EmptyState>No career entries yet.</EmptyState>
      ) : (
        <div className="mt-4 flex flex-col">
          {entries.map((entry, index) => (
            <div key={entry.id} className="flex gap-3.5">
              <div className="flex flex-col items-center">
                <div
                  className="mt-1.5 h-[11px] w-[11px] rounded-full"
                  style={{ background: index === 0 ? '#2563EB' : '#93B4F0' }}
                />
                {index < entries.length - 1 && <div className="w-0.5 flex-1 bg-line" />}
              </div>
              <div className="flex-1 pb-[22px]">
                <p className="font-display text-sm font-bold text-ink">{entry.position}</p>
                <p className="font-sans text-[13px] font-semibold text-primary">{entry.company}</p>
                <p className="mt-0.5 font-sans text-xs font-medium text-faint">
                  {formatDateRange(entry.startDate, entry.endDate)}
                  {entry.employmentType ? ` · ${entry.employmentType.replace(/_/g, ' ')}` : ''}
                </p>
                {entry.description && (
                  <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-muted">{entry.description}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function SkillsList({ userId }: { userId: string }) {
  const { data: skills = [], isLoading } = useAlumniSkillsQuery(userId);

  return (
    <Card className="p-5">
      <CardTitle>Skills</CardTitle>
      {isLoading ? (
        <EmptyState>Loading…</EmptyState>
      ) : skills.length === 0 ? (
        <EmptyState>No skills added yet.</EmptyState>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          {skills.map((skill) => (
            <div key={skill.id}>
              <div className="mb-1.5 flex justify-between font-sans text-[13px] font-semibold text-ink">
                <span>
                  {skill.skill.name} <span className="font-medium text-faint">· {skill.skill.category}</span>
                </span>
                <span className="text-muted">{skill.proficiency}%</span>
              </div>
              <div className="h-[7px] overflow-hidden rounded-md bg-canvas">
                <div className="h-full rounded-md bg-primary" style={{ width: `${skill.proficiency}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function BasicInformation({ profile }: { profile: ApiPublicProfile }) {
  const location = [profile.city, profile.country].filter(Boolean).join(', ');

  return (
    <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
      <Field label="Department" value={profile.department} />
      <Field label="Faculty" value={profile.faculty ?? 'Not set'} />
      <Field label="Graduation Year" value={String(profile.graduationYear)} />
      <Field label="Batch" value={profile.batch ?? 'Not set'} />
      <Field label="Location" value={location || 'Not set'} />
      <Field label="Company" value={profile.currentCompany ?? 'Not set'} />
      <Field label="Industry" value={profile.industry ?? 'Not set'} />
      <Field label="Experience" value={profile.experienceYears != null ? `${profile.experienceYears} years` : 'Not set'} />
      <Field label="Interests" value={profile.interests ?? 'Not set'} />
      <Field label="Career summary" value={profile.careerSummary ?? 'Not set'} />
      <ExternalLink label="LinkedIn" href={profile.linkedinUrl} />
      <ExternalLink label="GitHub" href={profile.githubUrl} />
      <ExternalLink label="Portfolio" href={profile.portfolioUrl} />
      <ExternalLink label="Personal site" href={profile.personalSiteUrl} />
    </Card>
  );
}

const PROFILE_TABS: Array<{ id: ProfileSubtab; label: string }> = [
  { id: 'about', label: 'Basic information' },
  { id: 'career', label: 'Career timeline' },
  { id: 'skills', label: 'Skills' },
];

/** Read-only profile for any verified alumnus. Messaging stays limited to connections. */
export function AlumniProfileScreen() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const myId = useAuthStore((s) => s.user?.id);
  const [tab, setTab] = useState<ProfileSubtab>('about');
  const { data: profile, isLoading, isError } = useAlumniProfileQuery(id);
  const { data: connections = [] } = useConnectionsQuery();
  const startConversation = useStartConversationMutation();

  if (id && myId && id === myId) {
    return <Navigate to="/app/profile" replace />;
  }

  if (isLoading) return <EmptyState>Loading profile…</EmptyState>;
  if (isError || !profile || !id) {
    return (
      <EmptyState>
        Couldn&apos;t load this profile.{' '}
        <Link to="/app/network" className="font-semibold text-primary underline">
          Back to Network
        </Link>
      </EmptyState>
    );
  }

  const isConnected = connections.some((c) => c.id === id);
  const avatar = avatarFor(id, profile.fullName, profile.avatarUrl);
  const location = [profile.city, profile.country].filter(Boolean).join(', ');

  return (
    <div className="flex flex-col gap-4">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="cursor-pointer self-start border-none bg-transparent font-sans text-xs font-semibold text-primary hover:underline"
      >
        ← Back
      </button>

      <Card className="overflow-hidden">
        <div
          className="h-[130px]"
          style={{ background: profile.cover ?? 'linear-gradient(120deg,#2563EB,#1D4ED8 60%,#F97316)' }}
        />
        <div className="px-6 pb-5">
          <div className="-mt-[46px] flex flex-wrap items-end gap-4">
            <Avatar src={avatar} alt={profile.fullName} size={104} className="border-4 border-surface bg-surface" />
            <div className="flex min-w-[200px] flex-1 flex-wrap items-end justify-between gap-3 pb-1.5">
              <div>
                <h1 className="font-display text-xl font-extrabold text-ink">{profile.fullName}</h1>
                <p className="mt-0.5 font-sans text-[13.5px] font-semibold text-muted">
                  {profile.jobTitle ?? 'No title set'}
                  {profile.currentCompany ? ` @ ${profile.currentCompany}` : ''}
                </p>
              </div>
              {isConnected && (
                <Button
                  variant="secondary"
                  className="shrink-0 px-4 py-2.5"
                  disabled={startConversation.isPending}
                  onClick={() =>
                    startConversation.mutate(id, {
                      onSuccess: (res) => navigate(`/app/messages?c=${res.data.id}`),
                    })
                  }
                >
                  Message
                </Button>
              )}
            </div>
          </div>

          <p className="mt-4 max-w-[520px] font-sans text-sm leading-relaxed text-ink">
            {profile.bio ?? 'No bio yet.'}
          </p>
          <div className="mt-3.5 flex flex-wrap gap-[18px] font-sans text-[12.5px] font-semibold text-muted">
            <span>
              🎓 {profile.department} · Class of {profile.graduationYear}
            </span>
            {location && <span>📍 {location}</span>}
            {isConnected && <span className="text-success">Connected</span>}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {PROFILE_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={
                  'cursor-pointer rounded-[9px] border-none px-4 py-2.5 font-display text-[13px] font-bold ' +
                  (tab === item.id ? 'bg-primary-tint text-primary' : 'bg-transparent text-muted hover:bg-canvas')
                }
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {isConnected && (
        <PostComposer showCommunityPicker mentionName={profile.fullName.split(' ')[0]} />
      )}

      {tab === 'about' && <BasicInformation profile={profile} />}
      {tab === 'career' && <CareerTimeline userId={id} />}
      {tab === 'skills' && <SkillsList userId={id} />}
    </div>
  );
}
