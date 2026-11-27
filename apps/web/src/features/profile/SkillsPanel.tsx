import { useState } from 'react';
import { Button, Card, CardTitle, EmptyState, Input, SkeletonList } from '@/components/ui';
import { useAddSkillMutation, useRemoveSkillMutation, useSkillsQuery } from './profileApi';

/** Category the quick-add form uses since it only collects a name — a fuller
 * form (with a real category picker) is future work, same simplification as
 * CareerPanel's default start date. */
const DEFAULT_QUICK_ADD_CATEGORY = 'Soft Skills';

export function SkillsPanel() {
  const { data: skills = [], isLoading } = useSkillsQuery();
  const addSkill = useAddSkillMutation();
  const removeSkill = useRemoveSkillMutation();

  const [newSkill, setNewSkill] = useState('');

  function handleAdd() {
    const name = newSkill.trim();
    if (!name) return;
    addSkill.mutate(
      { name, category: DEFAULT_QUICK_ADD_CATEGORY, proficiency: 60 },
      { onSuccess: () => setNewSkill('') },
    );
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
          <Button variant="tint" className="px-3.5 py-2" onClick={handleAdd} disabled={addSkill.isPending}>
            + Add
          </Button>
        </div>
      </div>

      {isLoading ? (
        <SkeletonList count={1} />
      ) : skills.length === 0 ? (
        <EmptyState>No skills added yet.</EmptyState>
      ) : (
        <div className="flex flex-col gap-3">
          {skills.map((sk) => (
            <div key={sk.id}>
              <div className="mb-1.5 flex justify-between font-sans text-[13px] font-semibold text-ink">
                <span>
                  {sk.skill.name} <span className="font-medium text-faint">· {sk.skill.category}</span>
                </span>
                <button
                  type="button"
                  onClick={() => removeSkill.mutate(sk.id)}
                  className="cursor-pointer border-none bg-transparent p-0 text-xs text-danger"
                >
                  Remove
                </button>
              </div>
              <div className="h-[7px] overflow-hidden rounded-md bg-primary-tint/40">
                <div className="h-full rounded-md bg-primary" style={{ width: `${sk.proficiency}%` }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
