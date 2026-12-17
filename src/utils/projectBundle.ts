/**
 * Portable `.sleeve` backup: a plain zip (inspectable with any unzip tool) holding
 *   project.json      – { format, version, doc?, templates? }  (layout recipe, no image bytes)
 *   assets/<assetId>  – the original image files, stored uncompressed (already compressed formats)
 * `doc` is absent in a templates-only file; `templates` holds the user's saved templates (JSON).
 * Older files (doc only) still open.
 * Built and read entirely in the browser.
 */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import type { AssetId, Project } from '../types/project';
import { ProjectFormatError, parseProject } from './projectSchema';
import { parseSavedTemplates, type SavedTemplate } from './savedTemplates';

export const BUNDLE_EXT = '.sleeve';
const FORMAT = 'sleevestack';
const MAX_BUNDLE_BYTES = 1_000_000_000;

export interface BundleContents {
  /** null for a templates-only file. */
  doc: Project | null;
  blobs: Map<AssetId, Blob>;
  templates: SavedTemplate[];
}

/** A design backup (`doc` + its images), optionally with saved templates; `doc: null` = templates only. */
export async function createBundle(doc: Project | null, getBlob: (id: AssetId) => Blob | undefined, templates: readonly SavedTemplate[] = []): Promise<Blob> {
  const manifest = { format: FORMAT, version: 1, ...(doc ? { doc } : {}), ...(templates.length ? { templates } : {}) };
  const files: Zippable = {
    'project.json': strToU8(JSON.stringify(manifest, null, 2)),
  };
  if (!doc) return new Blob([zipSync(files)], { type: 'application/zip' });
  for (const id of Object.keys(doc.assets)) {
    const blob = getBlob(id);
    if (!blob) throw new Error(`Image “${doc.assets[id].name}” is not loaded yet — try again in a moment.`);
    files[`assets/${id}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  return new Blob([zipSync(files)], { type: 'application/zip' });
}

export async function readBundle(file: Blob): Promise<BundleContents> {
  if (file.size > MAX_BUNDLE_BYTES) throw new ProjectFormatError('Backup file is too large.');
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new ProjectFormatError('This is not a SleeveStack backup (.sleeve) file.');
  }
  const manifest = entries['project.json'];
  if (!manifest) throw new ProjectFormatError('Backup is missing project.json.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(manifest));
  } catch {
    throw new ProjectFormatError('project.json is not valid JSON.');
  }
  if (typeof parsed !== 'object' || parsed === null || !('format' in parsed) || parsed.format !== FORMAT || !('doc' in parsed || 'templates' in parsed)) {
    throw new ProjectFormatError('This is not a SleeveStack backup (.sleeve) file.');
  }
  const templates = 'templates' in parsed ? parseSavedTemplates(parsed.templates) : [];
  const blobs = new Map<AssetId, Blob>();
  if (!('doc' in parsed)) {
    if (!templates.length) throw new ProjectFormatError('This file has no design and no usable templates.');
    return { doc: null, blobs, templates };
  }
  const doc = parseProject(parsed.doc);
  for (const [id, meta] of Object.entries(doc.assets)) {
    const bytes = entries[`assets/${id}`];
    if (!bytes) throw new ProjectFormatError(`Backup is missing the image “${meta.name}”.`);
    blobs.set(id, new Blob([bytes.slice()], { type: meta.mimeType })); // slice() → plain ArrayBuffer copy
  }
  return { doc, blobs, templates };
}
