import { useState } from 'react';
import { EmptyState } from '@/components/ui';
import type { ProfileSubtab } from '@/types';
import { ProfileHeader } from './ProfileHeader';
import { AboutPanel } from './AboutPanel';
import { CareerPanel } from './CareerPanel';
import { SkillsPanel } from './SkillsPanel';
import { useProfileQuery } from './profileApi';

export function ProfileScreen() {
  const { data: me, isLoading, isError } = useProfileQuery();
  const [subtab, setSubtab] = useState<ProfileSubtab>('about');

  if (isLoading) return <EmptyState>Loading profile…</EmptyState>;
  if (isError || !me) return <EmptyState>Couldn&apos;t load your profile. Try refreshing.</EmptyState>;

  return (
    <>
      <ProfileHeader profile={me.profile} subtab={subtab} onSubtabChange={setSubtab} />
      {subtab === 'about' && <AboutPanel email={me.email} profile={me.profile} />}
      {subtab === 'career' && <CareerPanel />}
      {subtab === 'skills' && <SkillsPanel />}
    </>
  );
}
