/**
 * Global mood overlays drawn above all user layers, inside the same Konva layer so their blend
 * modes composite with the artwork exactly as they will in the export.
 */
import type Konva from 'konva';
import { Rect, Shape } from 'react-konva';
import { LOGICAL_SIZE, type CanvasSettings } from '../../types/project';

const TILE = 256;
let noiseTile: HTMLCanvasElement | null = null;

/** Deterministic mid-grey noise tile (seeded LCG) so grain looks identical on every render/export. */
function getNoiseTile(): HTMLCanvasElement {
  if (noiseTile) return noiseTile;
  const c = document.createElement('canvas');
  c.width = TILE;
  c.height = TILE;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(TILE, TILE);
    let seed = 0x2f6b9a1d;
    for (let i = 0; i < img.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v = 128 + (((seed >>> 24) - 128) * 0.9) | 0;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  noiseTile = c;
  return c;
}

function drawGrain(ctx: Konva.Context): void {
  const native = ctx._context;
  const pattern = native.createPattern(getNoiseTile(), 'repeat');
  if (!pattern) return;
  native.fillStyle = pattern;
  native.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
}

export function MoodOverlay({ canvas }: { canvas: CanvasSettings }) {
  return (
    <>
      {canvas.tint.enabled && canvas.tint.amount > 0 && (
        <Rect
          width={LOGICAL_SIZE}
          height={LOGICAL_SIZE}
          fill={canvas.tint.color}
          opacity={canvas.tint.amount}
          globalCompositeOperation="color"
          listening={false}
        />
      )}
      {canvas.grain.enabled && canvas.grain.amount > 0 && (
        <Shape
          sceneFunc={drawGrain}
          opacity={canvas.grain.amount}
          globalCompositeOperation="overlay"
          listening={false}
        />
      )}
    </>
  );
}
