import type { ShapeKind } from '../types/project';
import { isOpenShape, shapePoints } from '../utils/shapeGeometry';

export const SHAPE_KINDS: { kind: ShapeKind; label: string }[] = [
  { kind: 'rect', label: 'Rectangle' },
  { kind: 'ellipse', label: 'Ellipse' },
  { kind: 'line', label: 'Line' },
  { kind: 'star', label: 'Star' },
  { kind: 'heart', label: 'Heart' },
  { kind: 'polygon', label: 'Polygon' },
  { kind: 'wave', label: 'Wave' },
  { kind: 'arc', label: 'Arc' },
];

/** Small outline icon for a shape kind, drawn from the same geometry as the canvas. */
export function ShapeIcon({ kind, size = 18 }: { kind: ShapeKind; size?: number }) {
  const s = 16;
  const pts = shapePoints(kind, s, kind === 'wave' ? 8 : s, kind === 'wave' ? 2 : undefined);
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  return (
    <svg width={size} height={size} viewBox="-2 -2 20 20" aria-hidden="true">
      {kind === 'rect' && <rect x={1} y={3} width={14} height={10} rx={1.5} {...common} />}
      {kind === 'ellipse' && <ellipse cx={8} cy={8} rx={7} ry={6} {...common} />}
      {kind === 'line' && <line x1={1} y1={8} x2={15} y2={8} {...common} />}
      {pts &&
        (isOpenShape(kind) ? (
          <polyline points={pts.join(' ')} transform={kind === 'wave' ? 'translate(0 4)' : undefined} {...common} />
        ) : (
          <polygon points={pts.join(' ')} {...common} />
        ))}
    </svg>
  );
}
