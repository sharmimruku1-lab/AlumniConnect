import { useState } from 'react';
import { Button, Card, CardTitle, Input } from '@/components/ui';
import { useAppStore } from '@/stores/useAppStore';

export function CareerPanel() {
  const careerEntries = useAppStore((s) => s.careerEntries);
  const addCareerEntry = useAppStore((s) => s.addCareerEntry);

  const [adding, setAdding] = useState(false);
  const [role, setRole] = useState('');
  const [company, setCompany] = useState('');

  function handleSave() {
    const r = role.trim();
    const c = company.trim();
    if (!r || !c) return;
    addCareerEntry(r, c);
    setRole('');
    setCompany('');
    setAdding(false);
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
        <div className="mb-4 flex gap-2 rounded-[10px] bg-subtle p-3">
          <Input value={role} onChange={(e) => setRole(e.target.value)} placeholder="Role" className="py-2.5" />
          <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company" className="py-2.5" />
          <Button variant="primary" className="shrink-0 px-3.5 py-2.5" onClick={handleSave}>
            Save
          </Button>
        </div>
      )}

      <div className="flex flex-col">
        {careerEntries.map((entry, i) => (
          <div key={i} className="flex gap-3.5">
            <div className="flex flex-col items-center">
              <div className="mt-1.5 h-[11px] w-[11px] rounded-full" style={{ background: entry.dotColor }} />
              {i < careerEntries.length - 1 && <div className="w-0.5 flex-1 bg-line" />}
            </div>
            <div className="pb-[22px]">
              <p className="font-display text-sm font-bold text-ink">{entry.role}</p>
              <p className="font-sans text-[13px] font-semibold text-primary">{entry.company}</p>
              <p className="mt-0.5 font-sans text-xs font-medium text-faint">{entry.dates}</p>
              {entry.desc && (
                <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-muted">{entry.desc}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
