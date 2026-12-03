import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/stores/useAuthStore';
import { personaUser, writePreviewPersona, type PreviewPersona } from './personas';

/** Switch the in-memory session. A refresh keeps the choice via sessionStorage. */
export function enterDesignPreview(id: PreviewPersona) {
  writePreviewPersona(id);
  useAuthStore.getState().setSession(personaUser(id), 'preview-token');
  queryClient.clear();
}
