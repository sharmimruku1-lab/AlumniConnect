import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { enterDesignPreview } from './enterPreview';
import { PREVIEW_PERSONAS, personaPath, readPreviewPersona, type PreviewPersona } from './personas';

/**
 * Always visible in the Pages build, including the screens that replace the
 * shell (pending approval and forced password change).
 */
export function PreviewBar() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const active = readPreviewPersona();

  function choose(id: PreviewPersona) {
    enterDesignPreview(id);
    navigate(personaPath(id));
  }

  return (
    <div className="sticky top-0 z-40 flex h-11 items-center gap-2 overflow-x-auto border-b border-white/10 bg-[#0F2744] px-3 text-white">
      <span className="shrink-0 font-display text-[12px] font-extrabold tracking-wide">Design preview</span>
      <span className="shrink-0 font-sans text-[11px] font-medium text-white/70">
        {user ? 'Sample data, nothing is saved' : 'Signed out'}
      </span>
      <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Preview personas">
        {PREVIEW_PERSONAS.map((persona) => {
          const selected = active === persona.id && !!user;
          return (
            <button
              key={persona.id}
              type="button"
              aria-pressed={selected}
              onClick={() => choose(persona.id)}
              className={
                selected
                  ? 'shrink-0 cursor-pointer rounded-full border-none bg-white px-2.5 py-1 font-display text-[11.5px] font-bold text-[#0F2744]'
                  : 'shrink-0 cursor-pointer rounded-full border border-white/25 bg-transparent px-2.5 py-1 font-display text-[11.5px] font-bold text-white hover:bg-white/10'
              }
            >
              {persona.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
