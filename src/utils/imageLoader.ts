/**
 * Local image ingestion: File/Blob → EXIF-oriented ImageBitmap → downscaled working copy.
 * Nothing here touches the network; object URLs are created only for local blobs and revoked.
 */
import { newId } from '../state/factories';
import type { RuntimeAsset } from '../state/assetCache';
import type { AssetId, AssetMeta } from '../types/project';

/** Long-edge cap for the drawable copy. 3000px exports stay sharp; dragging stays fast. */
export const MAX_WORKING_EDGE = 4096;
const THUMB_EDGE = 96;

export class UnsupportedImageError extends Error {
  constructor(name: string) {
    super(`“${name}” could not be decoded by this browser (HEIC/RAW files are not supported — convert to JPG or PNG).`);
  }
}

export function isImageFile(f: { type: string; name?: string }): boolean {
  return f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(f.name ?? '');
}

/** Decode with EXIF orientation applied. Falls back to <img> decoding for odd formats. */
async function decodeOriented(blob: Blob): Promise<ImageBitmap> {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    // <img> honours EXIF via CSS `image-orientation: from-image` (the default).
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return await createImageBitmap(img);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * High-quality downscale: halve repeatedly (avoids the aliasing of one big drawImage step),
 * then a final step to the exact size.
 */
function downscale(src: CanvasImageSource & { width: number; height: number }, targetW: number, targetH: number): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let w = src.width;
  let h = src.height;
  while (w / 2 >= targetW && h / 2 >= targetH) {
    const nw = Math.round(w / 2);
    const nh = Math.round(h / 2);
    const c = makeCanvas(nw, nh);
    const ctx = c.getContext('2d');
    if (!ctx) break;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, 0, 0, nw, nh);
    cur = c;
    w = nw;
    h = nh;
  }
  const out = makeCanvas(targetW, targetH);
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cur, 0, 0, targetW, targetH);
  }
  return out;
}

async function canvasToObjectUrl(c: HTMLCanvasElement): Promise<string> {
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.8));
  return blob ? URL.createObjectURL(blob) : '';
}

/** Decode a stored or freshly imported blob into a runtime asset. */
export async function hydrateAsset(id: AssetId, blob: Blob): Promise<{ runtime: RuntimeAsset; width: number; height: number }> {
  const full = await decodeOriented(blob);
  const width = full.width;
  const height = full.height;

  let image = full;
  const longEdge = Math.max(width, height);
  if (longEdge > MAX_WORKING_EDGE) {
    const s = MAX_WORKING_EDGE / longEdge;
    const scaled = downscale(full, Math.round(width * s), Math.round(height * s));
    image = await createImageBitmap(scaled);
    full.close();
  }

  const ts = THUMB_EDGE / Math.max(image.width, image.height);
  const thumbUrl = await canvasToObjectUrl(
    downscale(image, Math.max(1, Math.round(image.width * ts)), Math.max(1, Math.round(image.height * ts))),
  );

  return { runtime: { id, blob, image, thumbUrl }, width, height };
}

export async function ingestFile(file: Blob, name = 'Image'): Promise<{ meta: AssetMeta; runtime: RuntimeAsset }> {
  const id = newId('asset');
  let hydrated;
  try {
    hydrated = await hydrateAsset(id, file);
  } catch {
    throw new UnsupportedImageError(name);
  }
  const meta: AssetMeta = { id, name, mimeType: file.type || 'image/*', width: hydrated.width, height: hydrated.height };
  return { meta, runtime: hydrated.runtime };
}

/** Pull image files out of a paste or drop DataTransfer. */
export function imageFilesFrom(dt: DataTransfer | null): File[] {
  if (!dt) return [];
  const files = [...dt.files].filter(isImageFile);
  if (files.length) return files;
  return [...dt.items]
    .filter((i) => i.kind === 'file' && i.type.startsWith('image/'))
    .map((i) => i.getAsFile())
    .filter((f): f is File => f !== null);
}
