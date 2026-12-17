import type Konva from 'konva';
import { memo, useMemo } from 'react';
import { Group, Image as KImage, Rect } from 'react-konva';
import { useAsset } from '../../state/assetCache';
import type { Adjustments, ImageLayer } from '../../types/project';
import type { NodeHandlers } from './types';

/** CSS filter string for the native canvas `ctx.filter` (empty = no adjustments). */
export function adjustmentFilter(a: Adjustments): string {
  const parts: string[] = [];
  if (a.brightness) parts.push(`brightness(${(1 + a.brightness).toFixed(3)})`);
  if (a.contrast) parts.push(`contrast(${(1 + a.contrast / 100).toFixed(3)})`);
  if (a.saturation) parts.push(`saturate(${(1 + a.saturation).toFixed(3)})`);
  if (a.grayscale) parts.push('grayscale(1)');
  return parts.join(' ');
}

/**
 * Draw with high-quality smoothing (Konva defaults to 'low' when downscaling) and apply
 * adjustments via the native canvas filter. Because the filter runs at draw time, exports at any
 * pixelRatio get full-resolution adjustments without node caching.
 */
function makeImageScene(filter: string) {
  return (ctx: Konva.Context, shape: Konva.Shape): void => {
    const native = ctx._context;
    native.imageSmoothingQuality = 'high';
    const prev = native.filter;
    if (filter) native.filter = filter;
    (shape as Konva.Image)._sceneFunc(ctx);
    if (filter) native.filter = prev;
  };
}

export const ImageNode = memo(function ImageNode({ layer, handlers: h, cropping }: { layer: ImageLayer; handlers: NodeHandlers; cropping: boolean }) {
  const asset = useAsset(layer.assetId);
  const { width: w, height: hgt, crop } = layer;
  const radius = Math.min(layer.cornerRadius, w / 2, hgt / 2);
  const img = asset?.image;
  const filter = adjustmentFilter(layer.adjustments);
  const sceneFunc = useMemo(() => makeImageScene(filter), [filter]);

  const clipFunc =
    radius > 0
      ? (ctx: Konva.Context) => {
          ctx.beginPath();
          ctx.roundRect(0, 0, w, hgt, radius);
          ctx.closePath();
        }
      : undefined;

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
      listening={!layer.locked && !cropping}
      draggable={!layer.locked && !cropping}
      onMouseDown={(e) => h.onSelect(layer.id, e)}
      onTap={(e) => h.onSelect(layer.id, e)}
      onDblClick={(e) => h.onDblClick(layer.id, e)}
      onDblTap={(e) => h.onDblClick(layer.id, e)}
      onDragMove={(e) => h.onDragMove(layer.id, e)}
      onDragEnd={(e) => h.onDragEnd(layer.id, e)}
      onTransformEnd={(e) => h.onTransformEnd(layer.id, e)}
    >
      {layer.shadow && (
        <Rect
          width={w}
          height={hgt}
          cornerRadius={radius}
          fill="#000"
          shadowColor="#000"
          shadowBlur={Math.max(w, hgt) * 0.06}
          shadowOffsetY={Math.max(w, hgt) * 0.025}
          shadowOpacity={0.55}
          listening={false}
        />
      )}
      <Group clipFunc={clipFunc}>
        {img ? (
          <KImage
            image={img}
            sceneFunc={sceneFunc}
            crop={{
              x: crop.x * img.width,
              y: crop.y * img.height,
              width: crop.width * img.width,
              height: crop.height * img.height,
            }}
            width={w}
            height={hgt}
            x={layer.flipX ? w : 0}
            y={layer.flipY ? hgt : 0}
            scaleX={layer.flipX ? -1 : 1}
            scaleY={layer.flipY ? -1 : 1}
            globalCompositeOperation={layer.blendMode}
          />
        ) : (
          // Placeholder while the bitmap decodes / is restored from IndexedDB.
          <Rect width={w} height={hgt} fill="#2a2e34" />
        )}
      </Group>
      {layer.stroke.width > 0 && (
        <Rect
          x={layer.stroke.width / 2}
          y={layer.stroke.width / 2}
          width={w - layer.stroke.width}
          height={hgt - layer.stroke.width}
          cornerRadius={Math.max(0, radius - layer.stroke.width / 2)}
          stroke={layer.stroke.color}
          strokeWidth={layer.stroke.width}
          listening={false}
        />
      )}
    </Group>
  );
});
