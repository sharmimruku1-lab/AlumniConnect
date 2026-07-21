import { useState } from 'react';
import type { ProfileSubtab } from '@/types';
import { useAppStore } from '@/stores/useAppStore';
import { ProfileHeader } from './ProfileHeader';
import { AboutPanel } from './AboutPanel';
import { CareerPanel } from './CareerPanel';
import { SkillsPanel } from './SkillsPanel';

export function ProfileScreen() {
  const profile = useAppStore((s) => s.profile);
  const [subtab, setSubtab] = useState<ProfileSubtab>('about');

  return (
    <>
      <ProfileHeader subtab={subtab} onSubtabChange={setSubtab} />
      {subtab === 'about' && <AboutPanel profile={profile} />}
      {subtab === 'career' && <CareerPanel />}
      {subtab === 'skills' && <SkillsPanel />}
    </>
  );
}
