import { describe, expect, it } from 'vitest';
import { depthOf, isOpenShape, shapePoints, sidesOf } from './shapeGeometry';

const bounds = (pts: number[]) => {
  const xs = pts.filter((_, i) => i % 2 === 0);
  const ys = pts.filter((_, i) => i % 2 === 1);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
};

describe('shapePoints', () => {
  it('native kinds have no point list', () => {
    expect(shapePoints('rect', 100, 100)).toBeNull();
    expect(shapePoints('ellipse', 100, 100)).toBeNull();
    expect(shapePoints('line', 100, 100)).toBeNull();
  });

  it('a 5-point star has 10 vertices, the first at the top centre', () => {
    const pts = shapePoints('star', 200, 100) ?? [];
    expect(pts).toHaveLength(20);
    expect(pts[0]).toBeCloseTo(100);
    expect(pts[1]).toBeCloseTo(0);
  });

  it('polygon honours sides and clamps them', () => {
    expect(shapePoints('polygon', 100, 100, 8)).toHaveLength(16);
    expect(shapePoints('polygon', 100, 100, 1)).toHaveLength(6);
    expect(sidesOf('polygon', 99)).toBe(12);
  });

  it('heart and wave fill the frame exactly', () => {
    expect(bounds(shapePoints('heart', 300, 240) ?? [])).toEqual([0, 300, 0, 240]);
    const wave = bounds(shapePoints('wave', 400, 80, 2) ?? []);
    expect(wave[0]).toBe(0);
    expect(wave[1]).toBe(400);
    expect(wave[2]).toBeCloseTo(0);
    expect(wave[3]).toBeCloseTo(80);
  });

  it('a half arc spans the top of the frame', () => {
    const pts = shapePoints('arc', 200, 200, undefined, 0.5) ?? [];
    expect(pts[0]).toBeCloseTo(0);
    expect(pts[1]).toBeCloseTo(100);
    expect(pts[pts.length - 2]).toBeCloseTo(200);
    expect(bounds(pts)[2]).toBeCloseTo(0);
    expect(depthOf('arc', 5)).toBe(1);
  });

  it('open kinds are stroke-only', () => {
    expect(isOpenShape('wave')).toBe(true);
    expect(isOpenShape('star')).toBe(false);
  });
});
