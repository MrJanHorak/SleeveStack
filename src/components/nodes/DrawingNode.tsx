import { memo } from 'react';
import { Group, Line } from 'react-konva';
import type { DrawStroke, DrawingLayer } from '../../types/project';
import type { NodeHandlers } from './types';

/** Shared stroke props so the live stroke (DrawOverlay) renders exactly like a committed one. */
export function strokeProps(s: Pick<DrawStroke, 'tool' | 'color' | 'width' | 'opacity'>) {
  return {
    stroke: s.color,
    strokeWidth: s.width,
    opacity: s.opacity,
    lineCap: s.tool === 'marker' ? ('square' as const) : ('round' as const),
    lineJoin: 'round' as const,
    tension: 0.35,
    perfectDrawEnabled: false,
  };
}

/**
 * Vector drawing layer: a transparent frame holding strokes in its own viewBox. Resizing the frame
 * scales the strokes (scale lives on the inner group only; the document never stores scale).
 * Only the painted strokes are hit-testable, so a full-canvas drawing doesn't block clicks below.
 */
export const DrawingNode = memo(function DrawingNode({
  layer,
  handlers: h,
  drawing,
}: {
  layer: DrawingLayer;
  handlers: NodeHandlers;
  /** In draw mode the overlay owns the pointer; the node only renders. */
  drawing: boolean;
}) {
  const { width: w, height: hgt, viewBox: vb } = layer;
  const interactive = !layer.locked && !drawing;
  return (
    <Group
      id={layer.id}
      name="layer"
      x={layer.x}
      y={layer.y}
      offsetX={w / 2}
      offsetY={hgt / 2}
      rotation={layer.rotation}
      opacity={layer.opacity}
      visible={layer.visible}
      listening={interactive}
      draggable={interactive}
      onMouseDown={(e) => h.onSelect(layer.id, e)}
      onTap={(e) => h.onSelect(layer.id, e)}
      onDblClick={(e) => h.onDblClick(layer.id, e)}
      onDblTap={(e) => h.onDblClick(layer.id, e)}
      onDragMove={(e) => h.onDragMove(layer.id, e)}
      onDragEnd={(e) => h.onDragEnd(layer.id, e)}
      onTransformEnd={(e) => h.onTransformEnd(layer.id, e)}
    >
      <Group scaleX={w / vb.width} scaleY={hgt / vb.height}>
        {layer.strokes.map((s, i) => (
          <Line
            key={i}
            points={s.points}
            {...strokeProps(s)}
            globalCompositeOperation={layer.blendMode}
            hitStrokeWidth={s.width + 16}
          />
        ))}
      </Group>
    </Group>
  );
});
