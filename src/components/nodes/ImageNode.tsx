import type Konva from 'konva';
import { Group, Image as KImage, Rect } from 'react-konva';
import { useAsset } from '../../state/assetCache';
import type { ImageLayer } from '../../types/project';
import type { LayerNodeHandlers } from './types';

/** Konva draws downscaled bitmaps with 'low' smoothing by default; force high quality. */
function hqImageScene(ctx: Konva.Context, shape: Konva.Shape): void {
  ctx._context.imageSmoothingQuality = 'high';
  (shape as Konva.Image)._sceneFunc(ctx);
}

export function ImageNode({ layer, onSelect, onDragEnd, onTransformEnd, onDblClick }: { layer: ImageLayer } & LayerNodeHandlers) {
  const asset = useAsset(layer.assetId);
  const { width: w, height: h, crop } = layer;
  const radius = Math.min(layer.cornerRadius, w / 2, h / 2);
  const img = asset?.image;

  const clipFunc =
    radius > 0
      ? (ctx: Konva.Context) => {
          ctx.beginPath();
          ctx.roundRect(0, 0, w, h, radius);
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
      offsetY={h / 2}
      rotation={layer.rotation}
      opacity={layer.opacity}
      visible={layer.visible}
      listening={!layer.locked}
      draggable={!layer.locked}
      onMouseDown={onSelect}
      onTap={onSelect}
      onDblClick={onDblClick}
      onDblTap={onDblClick}
      onDragEnd={onDragEnd}
      onTransformEnd={onTransformEnd}
    >
      {layer.shadow && (
        <Rect
          width={w}
          height={h}
          cornerRadius={radius}
          fill="#000"
          shadowColor="#000"
          shadowBlur={Math.max(w, h) * 0.06}
          shadowOffsetY={Math.max(w, h) * 0.025}
          shadowOpacity={0.55}
          listening={false}
        />
      )}
      <Group clipFunc={clipFunc}>
        {img ? (
          <KImage
            image={img}
            sceneFunc={hqImageScene}
            crop={{
              x: crop.x * img.width,
              y: crop.y * img.height,
              width: crop.width * img.width,
              height: crop.height * img.height,
            }}
            width={w}
            height={h}
            x={layer.flipX ? w : 0}
            y={layer.flipY ? h : 0}
            scaleX={layer.flipX ? -1 : 1}
            scaleY={layer.flipY ? -1 : 1}
            globalCompositeOperation={layer.blendMode}
          />
        ) : (
          // Placeholder while the bitmap decodes / is restored from IndexedDB.
          <Rect width={w} height={h} fill="#2a2e34" />
        )}
      </Group>
      {layer.stroke.width > 0 && (
        <Rect
          x={layer.stroke.width / 2}
          y={layer.stroke.width / 2}
          width={w - layer.stroke.width}
          height={h - layer.stroke.width}
          cornerRadius={Math.max(0, radius - layer.stroke.width / 2)}
          stroke={layer.stroke.color}
          strokeWidth={layer.stroke.width}
          listening={false}
        />
      )}
    </Group>
  );
}
