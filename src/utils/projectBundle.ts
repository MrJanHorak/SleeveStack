/**
 * Portable `.sleeve` backup: a plain zip (inspectable with any unzip tool) holding
 *   project.json      – { format, version, doc }  (layout recipe, no image bytes)
 *   assets/<assetId>  – the original image files, stored uncompressed (already compressed formats)
 * Built and read entirely in the browser.
 */
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import type { AssetId, Project } from '../types/project';
import { ProjectFormatError, parseProject } from './projectSchema';

export const BUNDLE_EXT = '.sleeve';
const FORMAT = 'sleevestack';
const MAX_BUNDLE_BYTES = 1_000_000_000;

export async function createBundle(doc: Project, getBlob: (id: AssetId) => Blob | undefined): Promise<Blob> {
  const files: Zippable = {
    'project.json': strToU8(JSON.stringify({ format: FORMAT, version: 1, doc }, null, 2)),
  };
  for (const id of Object.keys(doc.assets)) {
    const blob = getBlob(id);
    if (!blob) throw new Error(`Image “${doc.assets[id].name}” is not loaded yet — try again in a moment.`);
    files[`assets/${id}`] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  }
  return new Blob([zipSync(files)], { type: 'application/zip' });
}

export async function readBundle(file: Blob): Promise<{ doc: Project; blobs: Map<AssetId, Blob> }> {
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
  if (typeof parsed !== 'object' || parsed === null || !('format' in parsed) || parsed.format !== FORMAT || !('doc' in parsed)) {
    throw new ProjectFormatError('This is not a SleeveStack backup (.sleeve) file.');
  }
  const doc = parseProject(parsed.doc);
  const blobs = new Map<AssetId, Blob>();
  for (const [id, meta] of Object.entries(doc.assets)) {
    const bytes = entries[`assets/${id}`];
    if (!bytes) throw new ProjectFormatError(`Backup is missing the image “${meta.name}”.`);
    blobs.set(id, new Blob([bytes.slice()], { type: meta.mimeType })); // slice() → plain ArrayBuffer copy
  }
  return { doc, blobs };
}
