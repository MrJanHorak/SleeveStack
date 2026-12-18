/** Pure linear-gradient geometry shared by the background, shapes and text. */

export interface Point {
  x: number;
  y: number;
}

/**
 * Start / end points of a linear gradient across a w×h box (origin top-left) at `angle` degrees
 * (0 = left→right, 90 = top→bottom). The line is projected onto the box's half-diagonal, so the
 * first and last colours reach the corners.
 */
export function linearGradientPoints(w: number, h: number, angle: number): { start: Point; end: Point } {
  const r = (angle * Math.PI) / 180;
  const cx = w / 2;
  const cy = h / 2;
  const len = Math.abs(Math.cos(r)) * cx + Math.abs(Math.sin(r)) * cy;
  const dx = Math.cos(r) * len;
  const dy = Math.sin(r) * len;
  return { start: { x: cx - dx, y: cy - dy }, end: { x: cx + dx, y: cy + dy } };
}
