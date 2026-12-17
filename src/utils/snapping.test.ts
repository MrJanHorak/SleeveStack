import { describe, expect, it } from 'vitest';
import { boxTargets, canvasTargets, computeSnap, mergeTargets } from './snapping';

describe('computeSnap', () => {
  const canvas = canvasTargets(1080, false);

  it('snaps a box center to the canvas center', () => {
    const r = computeSnap({ x: 437, y: 100, width: 200, height: 100 }, canvas, 6);
    expect(r.dx).toBe(3); // center 537 → 540
    expect(r.guides).toContainEqual({ orientation: 'v', pos: 540 });
  });

  it('snaps edges to canvas edges and ignores far targets', () => {
    const r = computeSnap({ x: 4, y: 300, width: 100, height: 100 }, canvas, 6);
    expect(r.dx).toBe(-4);
    expect(r.dy).toBe(0);
    expect(r.guides).toHaveLength(1);
  });

  it('snaps to other objects and picks the closest candidate', () => {
    const t = mergeTargets(canvas, boxTargets([{ x: 700, y: 700, width: 100, height: 100 }]));
    const r = computeSnap({ x: 803, y: 802, width: 50, height: 50 }, t, 6);
    expect(r.dx).toBe(-3); // left edge 803 → other's right edge 800
    expect(r.dy).toBe(-2);
  });

  it('includes safe-zone lines when enabled', () => {
    expect(canvasTargets(1000, true).v).toContain(90);
  });
});
