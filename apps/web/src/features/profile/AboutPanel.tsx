import { Card } from '@/components/ui';
import type { ApiPublicProfile } from './profileApi';

type AboutProfile = Pick<ApiPublicProfile, 'department' | 'graduationYear' | 'city' | 'country' | 'linkedinUrl' | 'githubUrl'>;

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
      <p className="mt-1 font-sans text-sm font-semibold text-primary-dark">{value ?? 'Not set'}</p>
    </div>
  );
}

/** These fields now come from the real API — see profileApi.ts's ApiProfile/ApiMe. */
export function AboutPanel({
  email,
  profile,
  admin,
}: {
  email?: string;
  profile: AboutProfile;
  /** Extra rows shown only to an admin viewing someone in their scope. */
  admin?: { phone: string | null; studentId: string | null; state: string } | null;
}) {
  const location = [profile.city, profile.country].filter(Boolean).join(', ') || 'Not set';

  return (
    <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
      {email && <Field label="Email" value={email} />}
      {admin && <Field label="Account status" value={admin.state} />}
      {admin && <Field label="Student ID" value={admin.studentId ?? '—'} />}
      {admin && <Field label="Phone" value={admin.phone ?? '—'} />}
      <Field label="Department" value={profile.department} />
      <Field label="Graduation Year" value={String(profile.graduationYear)} />
      <Field label="Location" value={location} />
      <LinkField label="LinkedIn" value={profile.linkedinUrl} />
      <LinkField label="GitHub" value={profile.githubUrl} />
    </Card>
  );
}
