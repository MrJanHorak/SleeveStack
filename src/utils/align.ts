/**
 * Pure align / distribute math for one or more layers (logical 1080 space).
 * Bounds are the axis-aligned box of each (possibly rotated) frame; layers move by their centre.
 * A single layer aligns to the canvas; several align to their combined bounds.
 */
import { LOGICAL_SIZE, type Layer, type LayerId } from '../types/project';

export type AlignOp = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';
export type DistributeAxis = 'horizontal' | 'vertical';

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

type Frame = Pick<Layer, 'id' | 'x' | 'y' | 'width' | 'height' | 'rotation'>;
export type MovePatch = { id: LayerId; patch: { x: number } | { y: number } };

/** Axis-aligned bounds of a rotated frame centred at (x, y). */
export function frameBounds(l: Frame): Bounds {
  const r = (l.rotation * Math.PI) / 180;
  const c = Math.abs(Math.cos(r));
  const s = Math.abs(Math.sin(r));
  const hw = (l.width * c + l.height * s) / 2;
  const hh = (l.width * s + l.height * c) / 2;
  return { left: l.x - hw, right: l.x + hw, top: l.y - hh, bottom: l.y + hh };
}

export function unionBounds(list: Bounds[]): Bounds {
  return list.reduce((a, b) => ({
    left: Math.min(a.left, b.left),
    top: Math.min(a.top, b.top),
    right: Math.max(a.right, b.right),
    bottom: Math.max(a.bottom, b.bottom),
  }));
}

const CANVAS: Bounds = { left: 0, top: 0, right: LOGICAL_SIZE, bottom: LOGICAL_SIZE };
const round = (v: number) => Math.round(v * 100) / 100;

/** Patches that line the layers up; layers already in place are left out. */
export function alignPatches(layers: readonly Frame[], op: AlignOp): MovePatch[] {
  if (layers.length === 0) return [];
  const boxes = layers.map(frameBounds);
  const ref = layers.length === 1 ? CANVAS : unionBounds(boxes);
  const out: MovePatch[] = [];
  layers.forEach((l, i) => {
    const b = boxes[i];
    if (op === 'left' || op === 'hcenter' || op === 'right') {
      const dx = op === 'left' ? ref.left - b.left : op === 'right' ? ref.right - b.right : (ref.left + ref.right) / 2 - (b.left + b.right) / 2;
      if (Math.abs(dx) > 1e-6) out.push({ id: l.id, patch: { x: round(l.x + dx) } });
    } else {
      const dy = op === 'top' ? ref.top - b.top : op === 'bottom' ? ref.bottom - b.bottom : (ref.top + ref.bottom) / 2 - (b.top + b.bottom) / 2;
      if (Math.abs(dy) > 1e-6) out.push({ id: l.id, patch: { y: round(l.y + dy) } });
    }
  });
  return out;
}

/**
 * Equal gaps between neighbours along an axis (3+ layers). The outermost two stay put;
 * layers are ordered by their centre.
 */
export function distributePatches(layers: readonly Frame[], axis: DistributeAxis): MovePatch[] {
  if (layers.length < 3) return [];
  const h = axis === 'horizontal';
  const items = layers
    .map((l) => {
      const b = frameBounds(l);
      return { l, lo: h ? b.left : b.top, size: h ? b.right - b.left : b.bottom - b.top, c: h ? l.x : l.y };
    })
    .sort((a, b) => a.c - b.c);
  const first = items[0];
  const last = items[items.length - 1];
  const span = last.lo + last.size - first.lo;
  const total = items.reduce((sum, it) => sum + it.size, 0);
  const gap = (span - total) / (items.length - 1);
  const out: MovePatch[] = [];
  let cursor = first.lo + first.size + gap;
  for (const it of items.slice(1, -1)) {
    const d = cursor - it.lo;
    if (Math.abs(d) > 1e-6) out.push({ id: it.l.id, patch: h ? { x: round(it.l.x + d) } : { y: round(it.l.y + d) } });
    cursor += it.size + gap;
  }
  return out;
}
