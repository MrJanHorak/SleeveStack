/**
 * Local-only persistence in IndexedDB (never leaves the browser).
 *   sleevestack-project / kv     → the project manifest JSON (no image bytes)
 *   sleevestack-assets  / blobs  → original image Blobs keyed by asset id
 *   sleevestack-templates / kv   → the user's saved templates (JSON, no image bytes)
 */
import { clear, createStore, delMany, get, getMany, keys, set, setMany } from 'idb-keyval';
import type { AssetId, Project } from '../types/project';
import { parseProject } from './projectSchema';
import { parseSavedTemplates, type SavedTemplate } from './savedTemplates';

const projectStore = createStore('sleevestack-project', 'kv');
const assetStore = createStore('sleevestack-assets', 'blobs');
// Separate database: emptying the canvas clears the draft, never the user's templates.
const templateStore = createStore('sleevestack-templates', 'kv');
const TEMPLATES_KEY = 'saved';
const MANIFEST_KEY = 'current';

interface Manifest {
  savedAt: number;
  doc: Project;
}

export class StorageQuotaError extends Error {}

function isQuotaError(e: unknown): boolean {
  return e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED');
}

/** Save the manifest and any asset Blobs not yet stored; drop Blobs the doc no longer uses. */
export async function saveProject(doc: Project, getBlob: (id: AssetId) => Blob | undefined): Promise<number> {
  try {
    const stored = new Set((await keys(assetStore)).map(String));
    const missing = Object.keys(doc.assets).filter((id) => !stored.has(id));
    const entries = missing.flatMap((id): [string, Blob][] => {
      const b = getBlob(id);
      return b ? [[id, b]] : [];
    });
    if (entries.length) await setMany(entries, assetStore);
    const savedAt = Date.now();
    const manifest: Manifest = { savedAt, doc };
    await set(MANIFEST_KEY, manifest, projectStore);
    const stale = [...stored].filter((id) => !doc.assets[id]);
    if (stale.length) await delMany(stale, assetStore);
    return savedAt;
  } catch (e) {
    if (isQuotaError(e)) throw new StorageQuotaError('Browser storage is full — your latest changes were not saved locally. Export a backup.');
    throw e;
  }
}

export interface RestoredProject {
  doc: Project;
  blobs: Map<AssetId, Blob>;
  savedAt: number;
}

export async function loadProject(): Promise<RestoredProject | null> {
  const raw: unknown = await get(MANIFEST_KEY, projectStore);
  if (!raw || typeof raw !== 'object' || !('doc' in raw)) return null;
  const doc = parseProject(raw.doc);
  const ids = Object.keys(doc.assets);
  const found: unknown[] = await getMany(ids, assetStore);
  const blobs = new Map<AssetId, Blob>();
  ids.forEach((id, i) => {
    const b = found[i];
    if (b instanceof Blob) blobs.set(id, b);
  });
  const savedAt = 'savedAt' in raw && typeof raw.savedAt === 'number' ? raw.savedAt : Date.now();
  return { doc, blobs, savedAt };
}

/** Drop the autosaved draft and its image Blobs (the canvas was emptied). */
export async function clearDraft(): Promise<void> {
  await Promise.all([clear(projectStore), clear(assetStore)]);
}

/** Wipe everything SleeveStack stored in this browser: draft, images and saved templates. */
export async function clearLocalData(): Promise<void> {
  await Promise.all([clear(projectStore), clear(assetStore), clear(templateStore)]);
}

export async function loadSavedTemplates(): Promise<SavedTemplate[]> {
  return parseSavedTemplates(await get(TEMPLATES_KEY, templateStore));
}

export async function storeSavedTemplates(list: readonly SavedTemplate[]): Promise<void> {
  try {
    await set(TEMPLATES_KEY, list, templateStore);
  } catch (e) {
    if (isQuotaError(e)) throw new StorageQuotaError('Browser storage is full \u2014 the template was not saved.');
    throw e;
  }
}

export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (!navigator.storage?.estimate) return null;
  const { usage = 0, quota = 0 } = await navigator.storage.estimate();
  return { usage, quota };
}
