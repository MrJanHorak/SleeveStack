/**
 * Pure crop math. A crop is a normalized window (0..1) over the oriented source image.
 * "No stretch" means: crop aspect in source pixels == frame aspect.
 */
import type { CropRect } from '../types/project';

export const MIN_CROP_ZOOM = 1;
export const MAX_CROP_ZOOM = 8;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Normalized crop size that covers a frame of aspect `frameAspect` at zoom 1. */
export function coverCropSize(imgW: number, imgH: number, frameAspect: number): { width: number; height: number } {
  const imgAspect = imgW / imgH;
  return imgAspect > frameAspect ? { width: frameAspect / imgAspect, height: 1 } : { width: 1, height: imgAspect / frameAspect };
}

/** Keep the crop window inside the image. */
export function clampCrop(c: CropRect): CropRect {
  const width = clamp(c.width, 1e-4, 1);
  const height = clamp(c.height, 1e-4, 1);
  return { width, height, x: clamp(c.x, 0, 1 - width), y: clamp(c.y, 0, 1 - height) };
}

export function cropCenter(c: CropRect): { x: number; y: number } {
  return { x: c.x + c.width / 2, y: c.y + c.height / 2 };
}

/** Build a no-stretch crop for a frame at a given zoom (1 = cover) around a normalized center. */
export function makeCrop(
  imgW: number,
  imgH: number,
  frameW: number,
  frameH: number,
  zoom = 1,
  center: { x: number; y: number } = { x: 0.5, y: 0.5 },
): CropRect {
  const z = clamp(zoom, MIN_CROP_ZOOM, MAX_CROP_ZOOM);
  const base = coverCropSize(imgW, imgH, frameW / frameH);
  const width = base.width / z;
  const height = base.height / z;
  return clampCrop({ width, height, x: center.x - width / 2, y: center.y - height / 2 });
}

/** Current zoom relative to "cover" for this frame (uses the width axis). */
export function cropZoom(c: CropRect, imgW: number, imgH: number, frameW: number, frameH: number): number {
  return coverCropSize(imgW, imgH, frameW / frameH).width / c.width;
}

/** True if the crop would stretch the image in this frame (beyond a small tolerance). */
export function isStretched(c: CropRect, imgW: number, imgH: number, frameW: number, frameH: number): boolean {
  const cropAspect = (c.width * imgW) / (c.height * imgH);
  return Math.abs(cropAspect / (frameW / frameH) - 1) > 0.005;
}

/** Re-zoom around the current center. */
export function zoomCrop(c: CropRect, imgW: number, imgH: number, frameW: number, frameH: number, zoom: number): CropRect {
  return makeCrop(imgW, imgH, frameW, frameH, zoom, cropCenter(c));
}

/** Crop whose window starts where a full-image ghost at local (gx, gy) puts it, for frame px scale. */
export function cropFromGhostOffset(c: CropRect, ghostX: number, ghostY: number, ghostW: number, ghostH: number): CropRect {
  return clampCrop({ ...c, x: -ghostX / ghostW, y: -ghostY / ghostH });
}
