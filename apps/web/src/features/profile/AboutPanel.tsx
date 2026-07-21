import { Card } from '@/components/ui';
import type { ApiProfile } from './profileApi';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-1 font-sans text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function LinkField({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-1 font-sans text-sm font-semibold text-primary">{value ?? 'Not set'}</p>
    </div>
  );
}

/** These fields now come from the real API — see profileApi.ts's ApiProfile/ApiMe. */
export function AboutPanel({ email, profile }: { email: string; profile: ApiProfile }) {
  const location = [profile.city, profile.country].filter(Boolean).join(', ') || 'Not set';

  return (
    <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
      <Field label="Email" value={email} />
      <Field label="Department" value={profile.department} />
      <Field label="Graduation Year" value={String(profile.graduationYear)} />
      <Field label="Location" value={location} />
      <LinkField label="LinkedIn" value={profile.linkedinUrl} />
      <LinkField label="GitHub" value={profile.githubUrl} />
    </Card>
  );
}
