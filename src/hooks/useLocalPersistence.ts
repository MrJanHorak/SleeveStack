/**
 * IndexedDB autosave + restore, `.sleeve` backup import/export, and Clear Local Data.
 * Nothing here touches the network.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { assetCache } from '../state/assetCache';
import { useEditor } from '../state/editorContext';
import type { AssetId, Project } from '../types/project';
import { downloadBlob, exportFileName } from '../utils/exportCover';
import { hydrateAsset } from '../utils/imageLoader';
import { BUNDLE_EXT, createBundle, readBundle } from '../utils/projectBundle';
import type { SavedTemplate } from '../utils/savedTemplates';
import { StorageQuotaError, clearDraft, clearLocalData, loadProject, saveProject } from '../utils/storage';

export type SaveStatus = 'restoring' | 'idle' | 'saving' | 'saved' | 'error';
const SAVE_DEBOUNCE_MS = 700;

export function useLocalPersistence() {
  const { state, dispatch } = useEditor();
  const [status, setStatus] = useState<SaveStatus>('restoring');
  const [message, setMessage] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  /** Never save before the stored project has been restored (would overwrite it with a blank doc). */
  const restored = useRef(false);
  /** Blobs loaded from storage/backup that haven't finished decoding into the asset cache yet. */
  const pendingBlobs = useRef(new Map<AssetId, Blob>());

  const getBlob = useCallback((id: AssetId) => assetCache.get(id)?.blob ?? pendingBlobs.current.get(id), []);

  /** Replace the current project with a loaded doc, then decode its images in the background. */
  const applyLoaded = useCallback(
    async (doc: Project, blobs: Map<AssetId, Blob>) => {
      for (const [id, b] of blobs) pendingBlobs.current.set(id, b);
      dispatch({ type: 'loadProject', doc });
      const failures: string[] = [];
      await Promise.all(
        Object.values(doc.assets).map(async (meta) => {
          const blob = blobs.get(meta.id);
          if (!blob) {
            failures.push(meta.name);
            return;
          }
          try {
            const { runtime } = await hydrateAsset(meta.id, blob);
            assetCache.set(runtime);
          } catch {
            failures.push(meta.name);
          } finally {
            pendingBlobs.current.delete(meta.id);
          }
        }),
      );
      if (failures.length) setMessage(`Could not restore ${failures.length} image(s): ${failures.join(', ')}`);
    },
    [dispatch],
  );

  // Restore on startup (StrictMode-safe: a cancelled first run neither applies nor unlocks saving).
  useEffect(() => {
    let cancelled = false;
    loadProject()
      .then(async (r) => {
        if (cancelled) return;
        if (r) {
          await applyLoaded(r.doc, r.blobs);
          setSavedAt(r.savedAt);
        }
        if (cancelled) return;
        restored.current = true;
        setStatus(r ? 'saved' : 'idle');
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        restored.current = true;
        setStatus('error');
        setMessage(`Could not restore the saved draft (${e instanceof Error ? e.message : 'unknown error'}). Starting fresh.`);
      });
    return () => {
      cancelled = true;
    };
  }, [applyLoaded]);

  // Debounced autosave of every doc change.
  const { doc } = state;
  useEffect(() => {
    if (!restored.current) return;
    const t = window.setTimeout(() => {
      setStatus('saving');
      const work = doc.layers.length === 0 ? clearDraft().then(() => Date.now()) : saveProject(doc, getBlob);
      work
        .then((at) => {
          setSavedAt(at);
          setStatus('saved');
        })
        .catch((e: unknown) => {
          setStatus('error');
          setMessage(e instanceof StorageQuotaError ? e.message : 'Autosave failed. Export a .sleeve backup to be safe.');
        });
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [doc, getBlob]);

  const clearAll = useCallback(async () => {
    await clearLocalData();
    pendingBlobs.current.clear();
    dispatch({ type: 'newProject' });
    setSavedAt(null);
    setStatus('idle');
    setMessage('Local data cleared. Nothing from this editor is stored in this browser any more.');
  }, [dispatch]);

  /** Design backup; pass the saved templates to include them in the same file. */
  const exportBackup = useCallback(
    async (templates: readonly SavedTemplate[] = []) => {
      try {
        const blob = await createBundle(doc, getBlob, templates);
        downloadBlob(blob, exportFileName(doc.name, { format: 'png', size: 1080 }).replace(/-1080\.png$/, BUNDLE_EXT));
      } catch (e) {
        setMessage(e instanceof Error ? e.message : 'Could not create the backup.');
      }
    },
    [doc, getBlob],
  );

  /** Templates-only file (no design, no photos): small, easy to move or share. */
  const exportTemplates = useCallback(async (templates: readonly SavedTemplate[]) => {
    const blob = await createBundle(null, getBlob, templates);
    downloadBlob(blob, `sleevestack-templates${BUNDLE_EXT}`);
  }, [getBlob]);

  /**
   * Open a `.sleeve`: templates in it are added via `addTemplates`; a design replaces the current
   * one unless `templatesOnly` (the gallery's Import templates never touches the canvas).
   */
  const importBackup = useCallback(
    async (file: File, addTemplates?: (t: SavedTemplate[]) => Promise<number>, templatesOnly = false) => {
      try {
        const { doc: loaded, blobs, templates } = await readBundle(file);
        const added = templates.length && addTemplates ? await addTemplates(templates) : 0;
        if (loaded && !templatesOnly) await applyLoaded(loaded, blobs);
        const note = templates.length
          ? added
            ? `Added ${added} template${added === 1 ? '' : 's'} to My templates.`
            : 'Its templates are already in My templates (or the 50-template limit is reached).'
          : templatesOnly
            ? 'That file has no saved templates.'
            : null;
        setMessage(note);
      } catch (e) {
        setMessage(e instanceof Error ? e.message : 'Could not open that file.');
      }
    },
    [applyLoaded],
  );

  return { status, savedAt, message, clearMessage: () => setMessage(null), clearAll, exportBackup, exportTemplates, importBackup };
}
