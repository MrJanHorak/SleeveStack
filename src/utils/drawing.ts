/** Pure freehand-drawing helpers (no DOM/Konva). Coordinates are in a drawing's viewBox space. */
import type { DrawStroke, DrawingLayer } from '../types/project';

export const MAX_STROKES = 5000;
export const MIN_BRUSH = 1;
export const MAX_BRUSH = 160;
export const MAX_POINTS_PER_STROKE = 20_000; // flat numbers, i.e. 10k points
/** Per drawing layer, flat numbers. Keeps autosave and history snapshots reasonable. */
export const MAX_TOTAL_POINTS = 1_000_000;

/** Scale from viewBox units to logical px (average of both axes; drawings scale uniformly by default). */
export function viewBoxScale(layer: Pick<DrawingLayer, 'width' | 'height' | 'viewBox'>): number {
  return (layer.width / layer.viewBox.width + layer.height / layer.viewBox.height) / 2;
}

const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Append a point unless it is closer than `minDist` to the previous one (keeps JSON small and
 * lines smooth). Returns a new array, or the same array if the point was skipped.
 */
export function appendPoint(points: readonly number[], x: number, y: number, minDist: number): number[] {
  const n = points.length;
  if (n >= MAX_POINTS_PER_STROKE) return points as number[];
  if (n >= 2) {
    const dx = x - points[n - 2];
    const dy = y - points[n - 1];
    if (dx * dx + dy * dy < minDist * minDist) return points as number[];
  }
  return [...points, round1(x), round1(y)];
}

/** Konva needs ≥ 2 points to draw a line; a single tap becomes a dot. */
export function finalizePoints(points: readonly number[]): number[] {
  return points.length === 2 ? [points[0], points[1], points[0] + 0.1, points[1] + 0.1] : [...points];
}

export function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** True if a circle of `radius` at (x, y) touches the stroke's painted area. */
export function strokeHit(stroke: DrawStroke, x: number, y: number, radius: number): boolean {
  const reach = radius + stroke.width / 2;
  const p = stroke.points;
  if (p.length === 2) return Math.hypot(x - p[0], y - p[1]) <= reach;
  for (let i = 0; i + 3 < p.length; i += 2) {
    if (distToSegment(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]) <= reach) return true;
  }
  return false;
}

/** Stroke eraser: removes whole strokes touched by the eraser. Returns the same array if none hit. */
export function eraseAt(strokes: readonly DrawStroke[], x: number, y: number, radius: number): DrawStroke[] {
  const kept = strokes.filter((s) => !strokeHit(s, x, y, radius));
  return kept.length === strokes.length ? (strokes as DrawStroke[]) : kept;
}

/** Logical canvas point → a drawing layer's viewBox space (undoes position, rotation and frame scale). */
export function toDrawingSpace(
  layer: Pick<DrawingLayer, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'viewBox'>,
  px: number,
  py: number,
): { x: number; y: number } {
  const r = (-layer.rotation * Math.PI) / 180;
  const dx = px - layer.x;
  const dy = py - layer.y;
  const lx = dx * Math.cos(r) - dy * Math.sin(r) + layer.width / 2;
  const ly = dx * Math.sin(r) + dy * Math.cos(r) + layer.height / 2;
  return { x: (lx * layer.viewBox.width) / layer.width, y: (ly * layer.viewBox.height) / layer.height };
}

/** Distinct ink colours in a drawing, in order of first use (lower-cased, at most `max`). */
export function strokeColors(strokes: readonly DrawStroke[], max = 6): string[] {
  return [...new Set(strokes.map((s) => s.color.toLowerCase()))].slice(0, max);
}

/** Repaint every stroke of colour `from` (case-insensitive) with `to`. */
export function recolorStrokes(strokes: readonly DrawStroke[], from: string, to: string): DrawStroke[] {
  const f = from.toLowerCase();
  return strokes.map((s) => (s.color.toLowerCase() === f ? { ...s, color: to } : s));
}

/** Scale all stroke widths so the widest becomes `maxWidth`, keeping their proportions. */
export function setMaxStrokeWidth(strokes: readonly DrawStroke[], maxWidth: number): DrawStroke[] {
  const current = Math.max(0, ...strokes.map((s) => s.width));
  if (!current || maxWidth <= 0) return [...strokes];
  const k = maxWidth / current;
  return strokes.map((s) => ({ ...s, width: Math.max(0.5, s.width * k) }));
}
