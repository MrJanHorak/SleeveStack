import { describe, expect, it } from 'vitest';
import { boxTargets, canvasTargets, computeSnap, mergeTargets, snapResize } from './snapping';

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

describe('snapResize', () => {
  const targets = { v: [0, 540, 1080], h: [0, 540, 1080] };
  it('snaps only the dragged edge', () => {
    const r = snapResize({ x: 100, y: 100, width: 435, height: 200 }, 'middle-right', targets, 10, false);
    expect(r.box).toEqual({ x: 100, y: 100, width: 440, height: 200 });
    expect(r.guides).toEqual([{ orientation: 'v', pos: 540 }]);
  });
  it('moves the origin when the left edge snaps', () => {
    const r = snapResize({ x: 6, y: 100, width: 200, height: 200 }, 'middle-left', targets, 10, false);
    expect(r.box).toEqual({ x: 0, y: 100, width: 206, height: 200 });
  });
  it('keeps the aspect ratio on corner handles, pinned at the opposite corner', () => {
    const r = snapResize({ x: 100, y: 100, width: 436, height: 218 }, 'bottom-right', targets, 10, true);
    expect(r.box.width).toBe(440);
    expect(r.box.height).toBe(220);
    expect(r.box.x).toBe(100);
    expect(r.box.y).toBe(100);
    const tl = snapResize({ x: 4, y: 300, width: 200, height: 100 }, 'top-left', targets, 10, true);
    expect(tl.box).toEqual({ x: 0, y: 298, width: 204, height: 102 });
  });
  it('leaves the box alone when nothing is close', () => {
    const b = { x: 100, y: 100, width: 200, height: 200 };
    expect(snapResize(b, 'bottom-right', targets, 10, false)).toEqual({ box: b, guides: [] });
  });
});
