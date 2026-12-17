import { describe, expect, it } from 'vitest';
import { clampCrop, coverCropSize, cropZoom, isStretched, makeCrop, zoomCrop } from './cropMath';

describe('cropMath', () => {
  it('cover crop of a landscape image into a square frame trims the sides', () => {
    expect(coverCropSize(2000, 1000, 1)).toEqual({ width: 0.5, height: 1 });
    const c = makeCrop(2000, 1000, 500, 500);
    expect(c).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
    expect(isStretched(c, 2000, 1000, 500, 500)).toBe(false);
  });

  it('cover crop of a portrait image into a landscape frame trims top/bottom', () => {
    const c = makeCrop(1000, 2000, 400, 200);
    expect(c.width).toBe(1);
    expect(c.height).toBeCloseTo(0.25);
    expect(isStretched(c, 1000, 2000, 400, 200)).toBe(false);
  });

  it('zoom keeps the center and aspect, and is clamped to image bounds', () => {
    const c = makeCrop(2000, 1000, 500, 500, 2, { x: 0.9, y: 0.1 });
    expect(c.width).toBeCloseTo(0.25);
    expect(c.x + c.width).toBeLessThanOrEqual(1);
    expect(c.y).toBe(0);
    expect(cropZoom(c, 2000, 1000, 500, 500)).toBeCloseTo(2);
    const z = zoomCrop(c, 2000, 1000, 500, 500, 1);
    expect(z.width).toBeCloseTo(0.5);
    expect(isStretched(z, 2000, 1000, 500, 500)).toBe(false);
  });

  it('detects stretching and clamps out-of-bounds pans', () => {
    expect(isStretched({ x: 0, y: 0, width: 1, height: 1 }, 2000, 1000, 500, 500)).toBe(true);
    expect(clampCrop({ x: -0.3, y: 0.9, width: 0.5, height: 0.5 })).toEqual({ x: 0, y: 0.5, width: 0.5, height: 0.5 });
  });
});
