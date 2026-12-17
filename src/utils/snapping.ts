/** Pure alignment snapping in logical coordinates. */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Guide {
  orientation: 'v' | 'h';
  /** Logical px along the perpendicular axis. */
  pos: number;
}

export interface SnapTargets {
  v: number[];
  h: number[];
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: Guide[];
}

export const SAFE_ZONE_INSET = 0.09;

export function canvasTargets(size: number, includeSafeZone: boolean): SnapTargets {
  const lines = [0, size / 2, size];
  if (includeSafeZone) lines.push(size * SAFE_ZONE_INSET, size * (1 - SAFE_ZONE_INSET));
  return { v: [...lines], h: [...lines] };
}

export function boxTargets(boxes: Box[]): SnapTargets {
  return {
    v: boxes.flatMap((b) => [b.x, b.x + b.width / 2, b.x + b.width]),
    h: boxes.flatMap((b) => [b.y, b.y + b.height / 2, b.y + b.height]),
  };
}

export function mergeTargets(...all: SnapTargets[]): SnapTargets {
  return { v: all.flatMap((t) => t.v), h: all.flatMap((t) => t.h) };
}

function bestOnAxis(edges: number[], targets: number[], threshold: number): { delta: number; pos: number } | null {
  let best: { delta: number; pos: number } | null = null;
  for (const t of targets) {
    for (const e of edges) {
      const d = t - e;
      if (Math.abs(d) <= threshold && (!best || Math.abs(d) < Math.abs(best.delta))) best = { delta: d, pos: t };
    }
  }
  return best;
}

/** Snap a moving box's edges/center to the nearest target on each axis within `threshold`. */
export function computeSnap(moving: Box, targets: SnapTargets, threshold: number): SnapResult {
  const v = bestOnAxis([moving.x, moving.x + moving.width / 2, moving.x + moving.width], targets.v, threshold);
  const h = bestOnAxis([moving.y, moving.y + moving.height / 2, moving.y + moving.height], targets.h, threshold);
  const guides: Guide[] = [];
  if (v) guides.push({ orientation: 'v', pos: v.pos });
  if (h) guides.push({ orientation: 'h', pos: h.pos });
  return { dx: v?.delta ?? 0, dy: h?.delta ?? 0, guides };
}
