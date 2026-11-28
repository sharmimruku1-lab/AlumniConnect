import { useState } from 'react';
import { IconSchool } from '@tabler/icons-react';
import { Button, Card, Select } from '@/components/ui';
import { usePublicBatches } from '@/lib/publicApi';
import { ApiError } from '@/lib/apiClient';
import { useDisplayProfile, useUpdateProfileMutation } from '@/features/profile/profileApi';

/**
 * For a member who isn't in a batch yet (signed up before batches existed, or
 * skipped it): pick it once. After that only the department admin can move
 * them, so the copy says so.
 */
export function ChooseBatch({ compact = false }: { compact?: boolean }) {
  const { department, batchId } = useDisplayProfile();
  const { data: batches = [], isLoading } = usePublicBatches(department || undefined);
  const update = useUpdateProfileMutation();
  const [choice, setChoice] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (batchId) return null;

  function save() {
    if (!choice) return;
    setError(null);
    update.mutate({ batchId: choice }, { onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not save') });
  }

  return (
    <Card strong className={compact ? 'p-4 text-left' : 'animate-fade-up p-5'}>
      <div className="flex items-start gap-3">
        <span className="sky-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl">
          <IconSchool size={20} stroke={1.7} aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[14.5px] font-extrabold text-ink">Which batch are you in?</p>
          <p className="mt-0.5 font-sans text-[12.5px] font-medium text-muted">
            Your batch has its own private feed and moderators from your class. You can choose it once; after that your
            department admin can change it.
          </p>
          {!isLoading && batches.length === 0 ? (
            <p className="mt-3 font-sans text-[12.5px] font-semibold text-warn">
              {department} hasn't set up its batches yet. Your department admin will place you in one.
            </p>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <Select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Your batch" className="w-auto min-w-[180px]">
                <option value="">{isLoading ? 'Loading batches…' : 'Choose your batch'}</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label}
                    {b.graduationYear ? ` · class of ${b.graduationYear}` : ''}
                  </option>
                ))}
              </Select>
              <Button className="px-5 py-2.5" onClick={save} disabled={!choice || update.isPending}>
                {update.isPending ? 'Saving…' : 'Join batch'}
              </Button>
            </div>
          )}
          {error && <p className="mt-2 font-sans text-xs font-semibold text-danger">{error}</p>}
        </div>
      </div>
    </Card>
  );
}
