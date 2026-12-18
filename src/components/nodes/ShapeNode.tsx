import { memo } from 'react';
import { Ellipse, Group, Line, Rect } from 'react-konva';
import type { ShapeLayer } from '../../types/project';
import { isOpenShape, shapePoints } from '../../utils/shapeGeometry';
import { linearGradientPoints } from '../../utils/gradient';
import type { NodeHandlers } from './types';

/** Rect / ellipse / line / point shapes (star, heart, polygon, wave, arc) filling the layer frame. */
export const ShapeNode = memo(function ShapeNode({ layer, handlers: h }: { layer: ShapeLayer; handlers: NodeHandlers }) {
  const { width: w, height: hgt, stroke } = layer;
  const dash = layer.dashed ? [Math.max(2, stroke.width) * 1.6, Math.max(2, stroke.width) * 1.4] : undefined;
  const pts = shapePoints(layer.shape, w, hgt, layer.sides, layer.depth);
  const open = isOpenShape(layer.shape);
  const grad = layer.gradient && layer.fillEnabled && !open ? layer.gradient : null;
  const gp = grad ? linearGradientPoints(w, hgt, grad.angle) : null;
  const paint = {
    fill: layer.fillEnabled && !grad ? layer.fill : undefined,
    fillEnabled: layer.fillEnabled,
    ...(grad && gp ? { fillPriority: 'linear-gradient', fillLinearGradientStartPoint: gp.start, fillLinearGradientEndPoint: gp.end, fillLinearGradientColorStops: [0, layer.fill, 1, grad.to] } : {}),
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
      {layer.shape === 'ellipse' && (
        <Ellipse
          x={w / 2}
          y={hgt / 2}
          radiusX={w / 2}
          radiusY={hgt / 2}
          {...paint}
          {...(gp ? { fillLinearGradientStartPoint: { x: gp.start.x - w / 2, y: gp.start.y - hgt / 2 }, fillLinearGradientEndPoint: { x: gp.end.x - w / 2, y: gp.end.y - hgt / 2 } } : {})}
        />
      )}
      {pts && !open && <Line points={pts} closed lineJoin={layer.shape === 'star' || layer.shape === 'polygon' ? 'miter' : 'round'} {...paint} />}
      {pts && open && (
        <>
          <Rect width={w} height={hgt} fill="transparent" />
          <Line points={pts} lineCap={layer.dashed ? 'butt' : 'round'} lineJoin="round" {...paint} fill={undefined} fillEnabled={false} stroke={stroke.color} strokeEnabled />
        </>
      )}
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
