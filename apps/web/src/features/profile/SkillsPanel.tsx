import { useState } from 'react';
import { Button, Card, CardTitle, Input } from '@/components/ui';
import { useAppStore } from '@/stores/useAppStore';

export function SkillsPanel() {
  const skills = useAppStore((s) => s.skills);
  const addSkill = useAppStore((s) => s.addSkill);
  const removeSkill = useAppStore((s) => s.removeSkill);

  const [newSkill, setNewSkill] = useState('');

  function handleAdd() {
    const name = newSkill.trim();
    if (!name) return;
    addSkill(name);
    setNewSkill('');
  }

  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Skills</CardTitle>
        <div className="flex gap-2">
          <Input
            value={newSkill}
            onChange={(e) => setNewSkill(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
            placeholder="Add a skill..."
            className="w-40 py-2"
          />
          <Button variant="tint" className="px-3.5 py-2" onClick={handleAdd}>
            + Add
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {skills.map((sk) => (
          <div key={sk.name}>
            <div className="mb-1.5 flex justify-between font-sans text-[13px] font-semibold text-ink">
              <span>
                {sk.name} <span className="font-medium text-faint">· {sk.category}</span>
              </span>
              <button
                type="button"
                onClick={() => removeSkill(sk.name)}
                className="cursor-pointer border-none bg-transparent p-0 text-xs text-danger"
              >
                Remove
              </button>
            </div>
            <div className="h-[7px] overflow-hidden rounded-md bg-canvas">
              <div className="h-full rounded-md bg-primary" style={{ width: `${sk.level}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
