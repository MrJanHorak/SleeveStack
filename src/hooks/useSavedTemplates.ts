/** The user's saved templates: loaded from IndexedDB once, saved/deleted on request. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Project } from '../types/project';
import { captureTemplate, MAX_SAVED_TEMPLATES, toTemplate, type SavedTemplate } from '../utils/savedTemplates';
import { StorageQuotaError, loadSavedTemplates, storeSavedTemplates } from '../utils/storage';
import { setUserTemplates, type Template, type UserTemplateId } from '../utils/templates';

export interface SavedTemplatesApi {
  templates: Template[];
  /** Raw stored form (for backups). */
  saved: SavedTemplate[];
  full: boolean;
  error: string | null;
  save: (doc: Project, label: string) => Promise<Template | null>;
  remove: (id: UserTemplateId) => Promise<void>;
  reload: () => Promise<void>;
  /** Add templates from a backup; ones already here (same id) are skipped. Returns how many were added. */
  merge: (incoming: readonly SavedTemplate[]) => Promise<number>;
}

export function useSavedTemplates(): SavedTemplatesApi {
  const [saved, setSaved] = useState<SavedTemplate[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setSaved(await loadSavedTemplates());
    } catch {
      setError('Could not read your saved templates from this browser.');
    }
  }, []);

  useEffect(() => {
    let live = true;
    loadSavedTemplates()
      .then((list) => {
        if (live) setSaved(list);
      })
      .catch(() => {
        if (live) setError('Could not read your saved templates from this browser.');
      });
    return () => {
      live = false;
    };
  }, []);

  const templates = useMemo(() => saved.map(toTemplate), [saved]);
  // Keep the lookup registry in step so slots/apply work for saved templates too.
  useEffect(() => {
    setUserTemplates(templates);
  }, [templates]);

  const persist = useCallback(async (next: SavedTemplate[]) => {
    try {
      await storeSavedTemplates(next);
      setSaved(next);
      setError(null);
      return true;
    } catch (e) {
      setError(e instanceof StorageQuotaError ? e.message : 'Could not save the template in this browser.');
      return false;
    }
  }, []);

  const save = useCallback(
    async (doc: Project, label: string) => {
      if (saved.length >= MAX_SAVED_TEMPLATES) {
        setError(`You can keep up to ${MAX_SAVED_TEMPLATES} templates. Delete one first.`);
        return null;
      }
      const t = captureTemplate(doc, label);
      // Register before React re-renders, so it can be applied right away.
      const tpl = toTemplate(t);
      setUserTemplates([tpl, ...templates]);
      return (await persist([t, ...saved])) ? tpl : null;
    },
    [saved, templates, persist],
  );

  const remove = useCallback(
    async (id: UserTemplateId) => {
      await persist(saved.filter((t) => t.id !== id));
    },
    [saved, persist],
  );

  const merge = useCallback(
    async (incoming: readonly SavedTemplate[]) => {
      // Read the latest stored list so two quick imports can't drop each other's templates.
      const current = await loadSavedTemplates().catch(() => saved);
      const have = new Set(current.map((t) => t.id));
      const fresh = incoming.filter((t) => !have.has(t.id)).slice(0, Math.max(0, MAX_SAVED_TEMPLATES - current.length));
      if (!fresh.length) return 0;
      return (await persist([...current, ...fresh])) ? fresh.length : 0;
    },
    [saved, persist],
  );

  return { templates, saved, merge, full: saved.length >= MAX_SAVED_TEMPLATES, error, save, remove, reload };
}
