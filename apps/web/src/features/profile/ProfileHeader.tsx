import { avatarFor } from '@/lib/avatar';
import { useState } from 'react';
import { Avatar, Button, Card, Input, Textarea } from '@/components/ui';
import type { ProfileSubtab } from '@/types';
import type { ApiPublicProfile } from './profileApi';

/** The subset the header needs, so it works for your own profile and for someone else's. */
export type HeaderProfile = Pick<ApiPublicProfile, 'userId' | 'fullName' | 'avatarUrl' | 'department' | 'graduationYear' | 'jobTitle' | 'currentCompany' | 'city' | 'country' | 'bio' | 'cover'>;
import { useUpdateProfileMutation } from './profileApi';

export function ProfileHeader({
  profile,
  subtab,
  onSubtabChange,
  readOnly = false,
}: {
  profile: HeaderProfile;
  readOnly?: boolean;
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
    { id: 'career', label: 'Career Timeline' },
    { id: 'skills', label: 'Skills' },
  ];

  const avatar = avatarFor(profile.userId, profile.fullName, profile.avatarUrl);

  return (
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
            <div className="mt-3.5 flex gap-[18px] font-sans text-[12.5px] font-semibold text-muted">
              <span>
                🎓 {profile.department} · Class of {profile.graduationYear}
              </span>
              {(profile.city || profile.country) && (
                <span>
                  📍 {[profile.city, profile.country].filter(Boolean).join(', ')}
                </span>
              )}
            </div>
          </>
        )}

        <div className="mt-4 flex gap-2">
          {subtabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSubtabChange(t.id)}
              className={
                'cursor-pointer rounded-[9px] border-none px-4 py-2.5 font-display text-[13px] font-bold ' +
                (subtab === t.id ? 'bg-primary-tint text-primary' : 'bg-transparent text-muted hover:bg-canvas')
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
