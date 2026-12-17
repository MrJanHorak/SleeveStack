import { memo } from 'react';
import { Ellipse, Group, Line, Rect } from 'react-konva';
import type { ShapeLayer } from '../../types/project';
import type { NodeHandlers } from './types';

/** Rect / ellipse / horizontal line filling the layer frame. */
export const ShapeNode = memo(function ShapeNode({ layer, handlers: h }: { layer: ShapeLayer; handlers: NodeHandlers }) {
  const { width: w, height: hgt, stroke } = layer;
  const dash = layer.dashed ? [Math.max(2, stroke.width) * 1.6, Math.max(2, stroke.width) * 1.4] : undefined;
  const paint = {
    fill: layer.fillEnabled ? layer.fill : undefined,
    fillEnabled: layer.fillEnabled,
    stroke: stroke.width > 0 ? stroke.color : undefined,
    strokeWidth: stroke.width,
    strokeEnabled: stroke.width > 0,
    dash,
    shadowEnabled: layer.shadow,
    shadowColor: '#000',
    shadowBlur: Math.max(w, hgt) * 0.05,
    shadowOffsetY: Math.max(w, hgt) * 0.02,
    shadowOpacity: 0.45,
    globalCompositeOperation: layer.blendMode,
    perfectDrawEnabled: false,
  };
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
      listening={!layer.locked}
      draggable={!layer.locked}
      onMouseDown={(e) => h.onSelect(layer.id, e)}
      onTap={(e) => h.onSelect(layer.id, e)}
      onDblClick={(e) => h.onDblClick(layer.id, e)}
      onDblTap={(e) => h.onDblClick(layer.id, e)}
      onDragMove={(e) => h.onDragMove(layer.id, e)}
      onDragEnd={(e) => h.onDragEnd(layer.id, e)}
      onTransformEnd={(e) => h.onTransformEnd(layer.id, e)}
    >
      {layer.shape === 'rect' && <Rect width={w} height={hgt} cornerRadius={Math.min(layer.cornerRadius, w / 2, hgt / 2)} {...paint} />}
      {layer.shape === 'ellipse' && <Ellipse x={w / 2} y={hgt / 2} radiusX={w / 2} radiusY={hgt / 2} {...paint} />}
      {layer.shape === 'line' && (
        <>
          {/* Thin lines are hard to grab: a transparent full-frame hit area. */}
          <Rect width={w} height={hgt} fill="transparent" />
          <Line points={[0, hgt / 2, w, hgt / 2]} lineCap={layer.dashed ? 'butt' : 'round'} {...paint} stroke={stroke.color} strokeEnabled />
        </>
      )}
    </Group>
  );
});
