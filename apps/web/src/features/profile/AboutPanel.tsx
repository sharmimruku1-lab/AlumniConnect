import { Card } from '@/components/ui';
import { EMAIL_DOMAIN } from '@/lib/mockData';
import type { Profile } from '@/types';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-1 font-sans text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function LinkField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-display text-[11.5px] font-bold uppercase tracking-wide text-faint">{label}</p>
      <p className="mt-1 font-sans text-sm font-semibold text-primary">{value}</p>
    </div>
  );
}

export function AboutPanel({ profile }: { profile: Profile }) {
  const handle = profile.name.toLowerCase().replace(/\s+/g, '');

  return (
    <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
      <Field label="Email" value={`${handle}@${EMAIL_DOMAIN}`} />
      <Field label="Department" value={profile.department} />
      <Field label="Graduation Year" value={profile.gradYear} />
      <Field label="Location" value={`${profile.city}, ${profile.country}`} />
      <LinkField label="LinkedIn" value={`linkedin.com/in/${handle}`} />
      <LinkField label="GitHub" value={`github.com/${handle}`} />
    </Card>
  );
}
