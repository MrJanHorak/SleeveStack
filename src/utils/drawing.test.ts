import { describe, expect, it } from 'vitest';
import type { DrawStroke } from '../types/project';
import { MAX_POINTS_PER_STROKE, appendPoint, distToSegment, eraseAt, finalizePoints, strokeHit, toDrawingSpace, viewBoxScale, recolorStrokes, setMaxStrokeWidth, strokeColors } from './drawing';

const stroke = (points: number[], width = 10): DrawStroke => ({ tool: 'pen', color: '#ffffff', width, opacity: 1, points });

describe('drawing helpers', () => {
  it('skips points closer than the minimum distance and rounds coordinates', () => {
    let p = appendPoint([], 10.123, 20.987, 2);
    expect(p).toEqual([10.1, 21]);
    const same = appendPoint(p, 11, 21, 2);
    expect(same).toBe(p);
    p = appendPoint(p, 15, 21, 2);
    expect(p).toEqual([10.1, 21, 15, 21]);
  });

  it('caps very long strokes', () => {
    const full = new Array<number>(MAX_POINTS_PER_STROKE).fill(0);
    expect(appendPoint(full, 999, 999, 0)).toBe(full);
  });

  it('turns a single tap into a drawable dot', () => {
    expect(finalizePoints([5, 5])).toHaveLength(4);
    expect(finalizePoints([1, 2, 3, 4])).toEqual([1, 2, 3, 4]);
  });

  it('measures distance to a segment, clamped at the ends', () => {
    expect(distToSegment(5, 3, 0, 0, 10, 0)).toBe(3);
    expect(distToSegment(-4, 3, 0, 0, 10, 0)).toBe(5);
    expect(distToSegment(1, 1, 2, 2, 2, 2)).toBeCloseTo(Math.SQRT2);
  });

  it('hit-tests strokes including their width', () => {
    const s = stroke([0, 0, 100, 0], 10);
    expect(strokeHit(s, 50, 8, 4)).toBe(true); // 8 <= 4 + 5
    expect(strokeHit(s, 50, 12, 4)).toBe(false);
  });

  it('erases only touched strokes and preserves identity when nothing is hit', () => {
    const a = stroke([0, 0, 100, 0]);
    const b = stroke([0, 200, 100, 200]);
    const strokes = [a, b];
    expect(eraseAt(strokes, 50, 2, 5)).toEqual([b]);
    expect(eraseAt(strokes, 50, 100, 5)).toBe(strokes);
  });

  it('computes the viewBox scale of a resized drawing', () => {
    expect(viewBoxScale({ width: 540, height: 540, viewBox: { width: 1080, height: 1080 } })).toBe(0.5);
  });

  it('maps canvas points into a moved, rotated, resized drawing', () => {
    const layer = { x: 540, y: 540, width: 540, height: 540, rotation: 0, viewBox: { width: 1080, height: 1080 } };
    expect(toDrawingSpace(layer, 540, 540)).toEqual({ x: 540, y: 540 });
    expect(toDrawingSpace(layer, 270, 270)).toEqual({ x: 0, y: 0 });
    const rotated = { ...layer, width: 1080, height: 1080, rotation: 90 };
    const p = toDrawingSpace(rotated, 540, 340); // 200 px above centre → rotated -90° → left of centre
    expect(p.x).toBeCloseTo(340);
    expect(p.y).toBeCloseTo(540);
  });
});

describe('ink edits', () => {
  const st = (color: string, width: number) => ({ tool: 'pen' as const, color, width, opacity: 1, points: [0, 0, 1, 1] });
  it('lists colours once, in first-use order', () => {
    expect(strokeColors([st('#FF0000', 2), st('#00ff00', 2), st('#ff0000', 4)])).toEqual(['#ff0000', '#00ff00']);
  });
  it('recolours only matching strokes', () => {
    const out = recolorStrokes([st('#FF0000', 2), st('#00ff00', 2)], '#ff0000', '#123456');
    expect(out.map((s) => s.color)).toEqual(['#123456', '#00ff00']);
  });
  it('scales widths proportionally to a new maximum', () => {
    expect(setMaxStrokeWidth([st('#000', 2), st('#000', 8)], 16).map((s) => s.width)).toEqual([4, 16]);
  });
});
