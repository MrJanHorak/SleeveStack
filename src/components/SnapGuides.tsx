import { useEffect, useState } from 'react';
import { Line } from 'react-konva';
import { LOGICAL_SIZE } from '../types/project';
import type { Guide } from '../utils/snapping';

/**
 * Alignment guide lines. Owns its own state so a drag only re-renders these lines,
 * not the whole stage. The stage receives a setter through `register`.
 */
export function SnapGuides({ register, scale }: { register: (set: (g: Guide[]) => void) => void; scale: number }) {
  const [guides, setGuides] = useState<Guide[]>([]);
  useEffect(() => register(setGuides), [register]);
  return (
    <>
      {guides.map((g) => (
        <Line
          key={`${g.orientation}${g.pos}`}
          points={g.orientation === 'v' ? [g.pos, 0, g.pos, LOGICAL_SIZE] : [0, g.pos, LOGICAL_SIZE, g.pos]}
          stroke="#ff3dbb"
          strokeWidth={1 / scale}
          listening={false}
        />
      ))}
    </>
  );
}
