import type Konva from 'konva';
import { memo, useMemo } from 'react';
import { Group, Image as KImage, Rect } from 'react-konva';
import { useAsset } from '../../state/assetCache';
import type { Adjustments, ImageLayer } from '../../types/project';
import type { NodeHandlers } from './types';

/** CSS filter string for the native canvas `ctx.filter` (empty = no adjustments). Blur is added at draw time. */
export function adjustmentFilter(a: Adjustments): string {
  const parts: string[] = [];
  if (a.brightness) parts.push(`brightness(${(1 + a.brightness).toFixed(3)})`);
  if (a.contrast) parts.push(`contrast(${(1 + a.contrast / 100).toFixed(3)})`);
  if (a.saturation) parts.push(`saturate(${(1 + a.saturation).toFixed(3)})`);
  if (a.grayscale) parts.push('grayscale(1)');
  if (a.sepia) parts.push(`sepia(${a.sepia.toFixed(3)})`);
  if (a.hue) parts.push(`hue-rotate(${Math.round(a.hue)}deg)`);
  return parts.join(' ');
}

/** Safari < 18 has no `ctx.filter`: blur/glow are skipped there rather than drawn wrong. */
const FILTER_SUPPORTED = typeof document !== 'undefined' && typeof document.createElement('canvas').getContext('2d')?.filter === 'string';

interface SceneFx {
  filter: string;
  blur: number;
  vignette: number;
  glow: number;
}

/**
 * Draw with high-quality smoothing (Konva defaults to 'low' when downscaling) and apply
 * adjustments via the native canvas filter. Because the filter runs at draw time, exports at any
 * pixelRatio get full-resolution adjustments without node caching. Filter lengths (blur) are in
 * device pixels, so they are scaled by the current transform to stay the same in logical space.
 */
function makeImageScene({ filter, blur, vignette, glow }: SceneFx) {
  return (ctx: Konva.Context, shape: Konva.Shape): void => {
    const native = ctx._context;
    const image = shape as Konva.Image;
    const w = image.width();
    const h = image.height();
    native.imageSmoothingQuality = 'high';
    const m = native.getTransform();
    const px = Math.hypot(m.a, m.b);
    const soft = FILTER_SUPPORTED && blur > 0;
    const bloom = FILTER_SUPPORTED && glow > 0;
    native.save();
    if (soft || bloom) {
      native.beginPath();
      native.rect(0, 0, w, h);
      native.clip();
    }
    const base = [filter, soft ? `blur(${(blur * px).toFixed(2)}px)` : ''].filter(Boolean).join(' ');
    if (base) native.filter = base;
    if (soft) {
      // Overdraw a little so the blur doesn't pull transparent edges into the frame.
      const pad = blur * 2;
      native.translate(-pad, -pad);
      native.scale((w + pad * 2) / w, (h + pad * 2) / h);
      image._sceneFunc(ctx);
    } else {
      image._sceneFunc(ctx);
    }
    native.restore();
    if (bloom) {
      native.save();
      native.beginPath();
      native.rect(0, 0, w, h);
      native.clip();
      native.globalCompositeOperation = 'screen';
      native.globalAlpha *= Math.min(1, glow * 0.9);
      native.filter = `${filter} blur(${(Math.max(w, h) * 0.035 * px).toFixed(2)}px) brightness(1.25)`;
      image._sceneFunc(ctx);
      native.restore();
    }
    if (vignette > 0) {
      native.save();
      native.filter = 'none';
      native.globalCompositeOperation = 'source-over';
      const r = Math.hypot(w, h) / 2;
      const g = native.createRadialGradient(w / 2, h / 2, r * 0.35, w / 2, h / 2, r);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(0,0,0,${Math.min(0.9, vignette * 0.9).toFixed(3)})`);
      native.fillStyle = g;
      native.fillRect(0, 0, w, h);
      native.restore();
    }
  };
}

export const ImageNode = memo(function ImageNode({ layer, handlers: h, cropping }: { layer: ImageLayer; handlers: NodeHandlers; cropping: boolean }) {
  const asset = useAsset(layer.assetId);
  const { width: w, height: hgt, crop } = layer;
  const radius = Math.min(layer.cornerRadius, w / 2, hgt / 2);
  const img = asset?.image;
  const adj = layer.adjustments;
  const filter = adjustmentFilter(adj);
  const sceneFunc = useMemo(() => makeImageScene({ filter, blur: adj.blur, vignette: adj.vignette, glow: adj.glow }), [filter, adj.blur, adj.vignette, adj.glow]);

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
