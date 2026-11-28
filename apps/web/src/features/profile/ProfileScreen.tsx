import { useState } from 'react';
import { EmptyState, SkeletonList } from '@/components/ui';
import type { ProfileSubtab } from '@/types';
import { ProfileHeader } from './ProfileHeader';
import { AboutPanel } from './AboutPanel';
import { CareerPanel } from './CareerPanel';
import { SkillsPanel } from './SkillsPanel';
import { useProfileQuery } from './profileApi';
import { ChooseBatch } from '@/features/batches/ChooseBatch';

export function ProfileScreen() {
  const { data: me, isLoading, isError } = useProfileQuery();
  const [subtab, setSubtab] = useState<ProfileSubtab>('about');

  if (isLoading) return <SkeletonList variant="post" count={2} />;
  if (isError || !me) return <EmptyState>Couldn&apos;t load your profile. Try refreshing.</EmptyState>;

  return (
    <>
      <ProfileHeader profile={me.profile} stats={me.stats} moderates={me.moderates} subtab={subtab} onSubtabChange={setSubtab} />
      <ChooseBatch />
      <div key={subtab} className="flex animate-fade-up flex-col gap-4">
        {subtab === 'about' && <AboutPanel email={me.email} profile={me.profile} />}
        {subtab === 'career' && <CareerPanel />}
        {subtab === 'skills' && <SkillsPanel />}
      </div>
    </>
  );
}
