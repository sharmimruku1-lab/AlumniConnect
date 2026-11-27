import { useState } from 'react';
import { Button, Card, CardTitle, EmptyState, Input, SkeletonList } from '@/components/ui';
import { useAddCareerEntryMutation, useCareerEntriesQuery, useDeleteCareerEntryMutation } from './profileApi';

function formatDateRange(startDate: string, endDate: string | null): string {
  const start = new Date(startDate).getFullYear();
  if (!endDate) return `${start} — Present`;
  const end = new Date(endDate).getFullYear();
  return start === end ? String(start) : `${start} — ${end}`;
}

export function CareerPanel() {
  const { data: careerEntries = [], isLoading } = useCareerEntriesQuery();
  const addCareerEntry = useAddCareerEntryMutation();
  const deleteCareerEntry = useDeleteCareerEntryMutation();

  const [adding, setAdding] = useState(false);
  const [position, setPosition] = useState('');
  const [company, setCompany] = useState('');

  function handleSave() {
    const trimmedPosition = position.trim();
    const trimmedCompany = company.trim();
    if (!trimmedPosition || !trimmedCompany) return;
    // This quick-add form doesn't collect start/end dates, so it defaults to
    // today — a fuller entry form (with real date pickers) is future work.
    addCareerEntry.mutate(
      { position: trimmedPosition, company: trimmedCompany, startDate: new Date().toISOString() },
      {
        onSuccess: () => {
          setPosition('');
          setCompany('');
          setAdding(false);
        },
      },
    );
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center justify-between">
        <CardTitle>Career history</CardTitle>
        <Button variant="tint" className="px-3.5 py-2" onClick={() => setAdding((v) => !v)}>
          + Add entry
        </Button>
      </div>

      {adding && (
        <div className="mb-4 flex gap-2 rounded-[14px] bg-subtle p-3">
          <Input
            value={position}
            onChange={(e) => setPosition(e.target.value)}
            placeholder="Role"
            className="py-2.5"
          />
          <Input
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            placeholder="Company"
            className="py-2.5"
          />
          <Button
            variant="primary"
            className="shrink-0 px-3.5 py-2.5"
            onClick={handleSave}
            disabled={addCareerEntry.isPending}
          >
            Save
          </Button>
        </div>
      )}

      {isLoading ? (
        <SkeletonList count={2} />
      ) : careerEntries.length === 0 ? (
        <EmptyState>No career entries yet.</EmptyState>
      ) : (
        <div className="flex flex-col">
          {careerEntries.map((entry, i) => (
            <div key={entry.id} className="group flex gap-3.5">
              <div className="flex flex-col items-center">
                <div
                  className="mt-1.5 h-[11px] w-[11px] rounded-full"
                  style={{ background: i === 0 ? '#2563EB' : '#93B4F0' }}
                />
                {i < careerEntries.length - 1 && <div className="w-0.5 flex-1 bg-line" />}
              </div>
              <div className="flex-1 pb-[22px]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-bold text-ink">{entry.position}</p>
                    <p className="font-sans text-[13px] font-semibold text-primary-dark">{entry.company}</p>
                    <p className="mt-0.5 font-sans text-xs font-medium text-faint">
                      {formatDateRange(entry.startDate, entry.endDate)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteCareerEntry.mutate(entry.id)}
                    className="cursor-pointer border-none bg-transparent p-0 font-sans text-xs font-semibold text-danger opacity-0 transition group-hover:opacity-100"
                  >
                    Remove
                  </button>
                </div>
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
