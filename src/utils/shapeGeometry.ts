import type { ShapeKind } from '../types/project';

/** Stroke-only shapes: no fill, the outline is the shape. */
export const OPEN_SHAPES: readonly ShapeKind[] = ['line', 'wave', 'arc'];
export const isOpenShape = (kind: ShapeKind): boolean => OPEN_SHAPES.includes(kind);

/** Kinds drawn as a point list (everything except rect / ellipse / line). */
export const POINT_SHAPES: readonly ShapeKind[] = ['star', 'polygon', 'heart', 'wave', 'arc'];

/** Defaults and ranges of the per-kind `sides` / `depth` parameters. */
export const SHAPE_SIDES: Partial<Record<ShapeKind, { min: number; max: number; def: number }>> = {
  star: { min: 3, max: 12, def: 5 },
  polygon: { min: 3, max: 12, def: 6 },
  wave: { min: 1, max: 12, def: 3 },
};
export const SHAPE_DEPTH: Partial<Record<ShapeKind, { min: number; max: number; def: number }>> = {
  star: { min: 0.15, max: 0.9, def: 0.45 },
  arc: { min: 0.05, max: 1, def: 0.5 },
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function sidesOf(kind: ShapeKind, sides: number | undefined): number {
  const r = SHAPE_SIDES[kind];
  return r ? Math.round(clamp(sides ?? r.def, r.min, r.max)) : 0;
}
export function depthOf(kind: ShapeKind, depth: number | undefined): number {
  const r = SHAPE_DEPTH[kind];
  return r ? clamp(depth ?? r.def, r.min, r.max) : 0;
}

const round = (v: number) => Math.round(v * 100) / 100;

/**
 * Flat [x0,y0,x1,y1…] points for a shape filling a w×h frame (origin top-left), or null for
 * kinds Konva draws natively. Closed shapes repeat nothing: the renderer closes them.
 */
export function shapePoints(kind: ShapeKind, w: number, h: number, sides?: number, depth?: number): number[] | null {
  const cx = w / 2;
  const cy = h / 2;
  const out: number[] = [];
  const push = (x: number, y: number) => out.push(round(x), round(y));
  switch (kind) {
    case 'star':
    case 'polygon': {
      const n = sidesOf(kind, sides);
      const inner = kind === 'star' ? depthOf(kind, depth) : 1;
      const count = kind === 'star' ? n * 2 : n;
      for (let i = 0; i < count; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / count;
        const r = kind === 'star' && i % 2 === 1 ? inner : 1;
        push(cx + Math.cos(a) * cx * r, cy + Math.sin(a) * cy * r);
      }
      return out;
    }
    case 'heart': {
      // Classic parametric heart, normalised to the frame.
      const raw: [number, number][] = [];
      for (let i = 0; i < 72; i++) {
        const t = (i / 72) * 2 * Math.PI;
        raw.push([16 * Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
      }
      const xs = raw.map((p) => p[0]);
      const ys = raw.map((p) => p[1]);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      for (const [x, y] of raw) push(((x - x0) / (x1 - x0)) * w, ((y - y0) / (y1 - y0)) * h);
      return out;
    }
    case 'wave': {
      const n = sidesOf(kind, sides);
      const steps = n * 24;
      for (let i = 0; i <= steps; i++) push((i / steps) * w, cy - Math.sin((i / steps) * n * 2 * Math.PI) * cy);
      return out;
    }
    case 'arc': {
      const sweep = depthOf(kind, depth) * 2 * Math.PI;
      const steps = Math.max(8, Math.round((sweep / (2 * Math.PI)) * 96));
      const start = -Math.PI / 2 - sweep / 2;
      for (let i = 0; i <= steps; i++) {
        const a = start + (i / steps) * sweep;
        push(cx + Math.cos(a) * cx, cy + Math.sin(a) * cy);
      }
      return out;
    }
    default:
      return null;
  }
}

/** Patch for switching a shape layer to another kind, so the frame and stroke suit the new kind. */
export function shapeKindPatch(l: { width: number; height: number; shape: ShapeKind; stroke: { width: number; color: string } }, kind: ShapeKind) {
  const thick = { ...l.stroke, width: Math.max(6, l.stroke.width) };
  if (kind === 'line') return { shape: kind, height: Math.max(12, l.stroke.width * 2), stroke: { ...l.stroke, width: Math.max(4, l.stroke.width) } };
  if (kind === 'wave') return { shape: kind, height: Math.max(24, Math.round(l.width / 4)), stroke: thick };
  const flat = l.shape === 'line' || l.shape === 'wave';
  return { shape: kind, height: flat ? l.width : l.height, stroke: isOpenShape(kind) ? thick : l.stroke };
}
