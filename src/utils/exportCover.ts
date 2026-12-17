/**
 * Export pipeline: Konva stage → exact N×N sRGB raster → JPG/PNG Blob under Spotify's 4 MB cap.
 * No UI layout logic lives here. UI chrome is hidden for the single render pass and restored
 * in a `finally`, so it can never be baked into the output.
 */
import type Konva from 'konva';
import { LOGICAL_SIZE, type ExportFormat, type ExportOptions, type ExportSize } from '../types/project';

/** Spotify's documented limit is 4 MB; use the decimal value to stay conservative. */
export const SPOTIFY_MAX_BYTES = 4_000_000;
/** JPEG encodes aim below this so we never brush the hard limit. */
export const JPEG_TARGET_BYTES = 3_800_000;
export const JPEG_QUALITY_STEPS: readonly number[] = [0.92, 0.85, 0.78, 0.7, 0.62, 0.55, 0.5];
export const UI_CHROME_SELECTOR = '.ui-chrome';

export const MIME: Record<ExportFormat, string> = { jpeg: 'image/jpeg', png: 'image/png' };

/** Encodes the already-rendered raster at a given quality (quality ignored for PNG). */
export type Encoder = (mime: string, quality?: number) => Promise<Blob>;

export interface ExportResult {
  blob: Blob;
  format: ExportFormat;
  size: ExportSize;
  bytes: number;
  /** JPEG quality actually used; null for PNG. */
  quality: number | null;
  /** True if even the lowest JPEG step (or the PNG) exceeds SPOTIFY_MAX_BYTES. */
  overLimit: boolean;
}

/** Pure size-guard logic, independent of Konva/DOM so it can be unit tested. */
export async function encodeWithinLimit(encode: Encoder, format: ExportFormat, size: ExportSize): Promise<ExportResult> {
  if (format === 'png') {
    const blob = await encode(MIME.png);
    return { blob, format, size, bytes: blob.size, quality: null, overLimit: blob.size > SPOTIFY_MAX_BYTES };
  }
  let last: { blob: Blob; quality: number } | null = null;
  for (const quality of JPEG_QUALITY_STEPS) {
    const blob = await encode(MIME.jpeg, quality);
    last = { blob, quality };
    if (blob.size <= JPEG_TARGET_BYTES) break;
  }
  if (!last) throw new Error('No JPEG quality steps configured');
  return {
    blob: last.blob,
    format,
    size,
    bytes: last.blob.size,
    quality: last.quality,
    overLimit: last.blob.size > SPOTIFY_MAX_BYTES,
  };
}

/**
 * Render the stage's logical square to a canvas of exactly `size`×`size` px with all
 * `.ui-chrome` layers hidden. Stage scale/size are temporarily reset so viewport zoom
 * never influences output.
 */
export function renderStageToCanvas(stage: Konva.Stage, size: number): HTMLCanvasElement {
  const chrome = stage.find(UI_CHROME_SELECTOR);
  const prevVisible = chrome.map((n) => n.visible());
  const prev = { scale: stage.scale(), width: stage.width(), height: stage.height(), position: stage.position() };
  try {
    chrome.forEach((n) => n.visible(false));
    stage.scale({ x: 1, y: 1 });
    stage.position({ x: 0, y: 0 });
    stage.size({ width: LOGICAL_SIZE, height: LOGICAL_SIZE });
    const rendered = stage.toCanvas({ x: 0, y: 0, width: LOGICAL_SIZE, height: LOGICAL_SIZE, pixelRatio: size / LOGICAL_SIZE });
    if (rendered.width === size && rendered.height === size) return rendered;
    // Guard against float rounding in width * pixelRatio: resample onto an exact canvas.
    const exact = document.createElement('canvas');
    exact.width = size;
    exact.height = size;
    const ctx = exact.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(rendered, 0, 0, size, size);
    return exact;
  } finally {
    stage.size({ width: prev.width, height: prev.height });
    stage.scale(prev.scale);
    stage.position(prev.position);
    chrome.forEach((n, i) => n.visible(prevVisible[i]));
    stage.batchDraw();
  }
}

export function canvasEncoder(canvas: HTMLCanvasElement): Encoder {
  return (mime, quality) =>
    new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Encoding failed'))), mime, quality),
    );
}

export async function exportCover(stage: Konva.Stage, opts: ExportOptions): Promise<ExportResult> {
  const canvas = renderStageToCanvas(stage, opts.size);
  return encodeWithinLimit(canvasEncoder(canvas), opts.format, opts.size);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1_000_000) return `${(bytes / 1000).toFixed(0)} KB`;
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}

export function exportFileName(projectName: string, opts: ExportOptions): string {
  const slug =
    projectName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'cover';
  return `${slug}-${opts.size}.${opts.format === 'jpeg' ? 'jpg' : 'png'}`;
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
