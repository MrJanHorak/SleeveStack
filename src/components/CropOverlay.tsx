/**
 * Crop mode (lives in the ui-chrome layer, so it never exports).
 * Shows the full source image ghosted around the frame. Drag pans the photo inside the frame,
 * wheel zooms. The frame itself never moves or resizes, so the photo is never stretched.
 * Every change is a transient update; Done/Enter commits the gesture, Esc reverts it.
 */
import type Konva from 'konva';
import type { Dispatch } from 'react';
import { Group, Image as KImage, Rect } from 'react-konva';
import { useAsset } from '../state/assetCache';
import type { EditorAction } from '../state/editorStore';
import type { ImageLayer } from '../types/project';
import { cropFromGhostOffset, cropZoom, zoomCrop } from '../utils/cropMath';

export const CROP_GHOST_NAME = 'crop-ghost';

export function CropOverlay({ layer, scale, dispatch }: { layer: ImageLayer; scale: number; dispatch: Dispatch<EditorAction> }) {
  const asset = useAsset(layer.assetId);
  if (!asset) return null;
  const { width: w, height: h, crop: c } = layer;
  const imgW = asset.image.width;
  const imgH = asset.image.height;
  // Size of the whole source image in frame px, and where it sits relative to the frame.
  const gw = w / c.width;
  const gh = h / c.height;
  const setCrop = (crop: ImageLayer['crop']) => dispatch({ type: 'updateLayer', id: layer.id, patch: { crop }, commit: false });

  const onDragMove = (e: Konva.KonvaEventObject<DragEvent>) => {
    const n = e.target;
    const next = cropFromGhostOffset(c, n.x(), n.y(), gw, gh);
    n.position({ x: -next.x * gw, y: -next.y * gh }); // clamp: photo always covers the frame
    setCrop(next);
  };

  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const z = cropZoom(c, imgW, imgH, w, h) * (e.evt.deltaY < 0 ? 1.08 : 1 / 1.08);
    setCrop(zoomCrop(c, imgW, imgH, w, h, z));
  };

  return (
    <Group x={layer.x} y={layer.y} offsetX={w / 2} offsetY={h / 2} rotation={layer.rotation}>
      <Group x={layer.flipX ? w : 0} y={layer.flipY ? h : 0} scaleX={layer.flipX ? -1 : 1} scaleY={layer.flipY ? -1 : 1}>
        <KImage
          name={CROP_GHOST_NAME}
          image={asset.image}
          x={-c.x * gw}
          y={-c.y * gh}
          width={gw}
          height={gh}
          opacity={0.38}
          draggable
          onDragMove={onDragMove}
          onWheel={onWheel}
          onDblClick={() => dispatch({ type: 'exitCrop', apply: true })}
          onMouseEnter={(e) => e.target.getStage()?.container().style.setProperty('cursor', 'move')}
          onMouseLeave={(e) => e.target.getStage()?.container().style.setProperty('cursor', 'default')}
        />
      </Group>
      <Rect width={w} height={h} stroke="#1ed760" strokeWidth={2 / scale} dash={[8 / scale, 5 / scale]} listening={false} />
    </Group>
  );
}
