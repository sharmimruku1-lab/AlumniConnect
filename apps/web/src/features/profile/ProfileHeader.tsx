import { AnimatedNumber } from '@/components/AnimatedNumber';
import { IconMapPin, IconSchool, IconShieldStar } from '@tabler/icons-react';
import { avatarFor } from '@/lib/avatar';
import { useState } from 'react';
import { Avatar, Button, Card, Chip, Input, Textarea } from '@/components/ui';
import type { ProfileSubtab } from '@/types';
import type { ApiPublicProfile } from './profileApi';

/** The subset the header needs, so it works for your own profile and for someone else's. */
export type HeaderProfile = Pick<ApiPublicProfile, 'userId' | 'fullName' | 'avatarUrl' | 'department' | 'graduationYear' | 'batch' | 'jobTitle' | 'currentCompany' | 'city' | 'country' | 'bio' | 'cover'>;
import { type ApiProfileStats, useUpdateProfileMutation } from './profileApi';

export function ProfileHeader({
  profile,
  subtab,
  onSubtabChange,
  readOnly = false,
  stats,
  moderates = [],
}: {
  profile: HeaderProfile;
  /** Batches this person moderates — shown as a badge. */
  moderates?: string[];
  readOnly?: boolean;
  /** Connection and post counts, shown as ticking numbers. */
  stats?: ApiProfileStats;
  subtab: ProfileSubtab;
  onSubtabChange: (t: ProfileSubtab) => void;
}) {
  const updateProfileMutation = useUpdateProfileMutation();

  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(profile.jobTitle ?? '');
  const [draftCompany, setDraftCompany] = useState(profile.currentCompany ?? '');
  const [draftBio, setDraftBio] = useState(profile.bio ?? '');

  function startEditing() {
    setDraftTitle(profile.jobTitle ?? '');
    setDraftCompany(profile.currentCompany ?? '');
    setDraftBio(profile.bio ?? '');
    setEditing(true);
  }

  function saveEdits() {
    updateProfileMutation.mutate(
      { jobTitle: draftTitle, currentCompany: draftCompany, bio: draftBio },
      { onSuccess: () => setEditing(false) },
    );
  }

  const subtabs: Array<{ id: ProfileSubtab; label: string }> = [
    { id: 'about', label: 'About' },
    { id: 'career', label: 'Career' },
    { id: 'skills', label: 'Skills' },
  ];

  const avatar = avatarFor(profile.userId, profile.fullName, profile.avatarUrl);

  return (
    <Card className="overflow-hidden">
      <div
        className="relative h-[140px] overflow-hidden"
        style={{
          // A real uploaded cover image wins; otherwise the theme's soft sky gradient.
          background: profile.cover && /^https?:\/\//.test(profile.cover)
            ? `center / cover no-repeat url("${profile.cover}")`
            : 'linear-gradient(135deg,#BFDBFE 0%,#93C5FD 45%,#DBEAFE 100%)',
        }}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/40 blur-2xl" aria-hidden />
      </div>

      <div className="px-6 pb-5">
        <div className="-mt-[46px] flex flex-wrap items-end gap-4">
          <Avatar src={avatar} alt={profile.fullName} size={104} className="relative border-4 border-white bg-white shadow-glass ring-0" />
          <div className="flex min-w-[200px] flex-1 flex-wrap items-end justify-between gap-3 pb-1.5">
            <div>
              <h1 className="font-display text-[24px] font-extrabold tracking-[-0.02em] text-ink">{profile.fullName}</h1>
              <p className="mt-0.5 font-sans text-[13.5px] font-semibold text-muted">
                {profile.jobTitle ?? 'No title set'}
                {profile.currentCompany ? ` @ ${profile.currentCompany}` : ''}
              </p>
            </div>
            {!readOnly && (
              <Button
                variant="secondary"
                className="shrink-0 px-4 py-2.5"
                onClick={editing ? saveEdits : startEditing}
                disabled={updateProfileMutation.isPending}
              >
                {editing ? (updateProfileMutation.isPending ? 'Saving…' : 'Done editing') : 'Edit profile'}
              </Button>
            )}
          </div>
        </div>

        {editing ? (
          <div className="mt-[18px] flex max-w-[460px] flex-col gap-2.5">
            <div className="flex gap-2.5">
              <Input value={draftTitle} onChange={(e) => setDraftTitle(e.target.value)} placeholder="Job title" />
              <Input value={draftCompany} onChange={(e) => setDraftCompany(e.target.value)} placeholder="Company" />
            </div>
            <Textarea value={draftBio} onChange={(e) => setDraftBio(e.target.value)} placeholder="Bio" rows={3} />
            <Button
              variant="primary"
              className="self-start px-[18px] py-2.5"
              onClick={saveEdits}
              disabled={updateProfileMutation.isPending}
            >
              Save changes
            </Button>
          </div>
        ) : (
          <>
            <p className="mt-4 max-w-[520px] font-sans text-sm leading-relaxed text-ink">
              {profile.bio ?? 'No bio yet.'}
            </p>
            <div className="mt-3.5 flex flex-wrap items-center gap-x-[18px] gap-y-2 font-sans text-[12.5px] font-semibold text-muted">
              <span className="inline-flex items-center gap-1">
                <IconSchool size={15} stroke={1.8} aria-hidden />
                {[profile.department, profile.batch, `Class of ${profile.graduationYear}`].filter(Boolean).join(' · ')}
              </span>
              {moderates.length > 0 && (
                <Chip tone="violet" icon={IconShieldStar}>
                  Moderator · {moderates.join(', ')}
                </Chip>
              )}
              {(profile.city || profile.country) && (
                <span className="inline-flex items-center gap-1">
                  <IconMapPin size={15} stroke={1.8} aria-hidden />
                  {[profile.city, profile.country].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
            {stats && (
              <div className="mt-4 flex gap-2.5">
                {([
                  ['connections', stats.connections, stats.connections === 1 ? 'connection' : 'connections'],
                  ['posts', stats.posts, stats.posts === 1 ? 'post' : 'posts'],
                ] as const).map(([key, n, label]) => (
                  <div key={key} className="rounded-2xl border border-primary-tint bg-white/70 px-4 py-2">
                    <p className="font-display text-[20px] font-extrabold leading-tight text-ink">
                      <AnimatedNumber value={n} />
                    </p>
                    <p className="font-sans text-[12px] font-medium text-muted">{label}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <div className="mt-5 inline-flex gap-1 rounded-2xl border border-white/80 bg-primary-tint/40 p-1" role="tablist" aria-label="Profile sections">
          {subtabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSubtabChange(t.id)}
              role="tab"
              aria-selected={subtab === t.id}
              className={
                'cursor-pointer rounded-xl border-none px-4 py-2 font-display text-[13px] font-bold transition ' +
                (subtab === t.id ? 'bg-white text-primary-deep shadow-[0_4px_12px_-6px_rgba(37,99,235,0.35)]' : 'bg-transparent text-muted hover:text-ink')
              }
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}
