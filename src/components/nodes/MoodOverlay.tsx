/**
 * Global mood overlays drawn above all user layers, inside the same Konva layer so their blend
 * modes composite with the artwork exactly as they will in the export.
 */
import type Konva from 'konva';
import { Rect, Shape } from 'react-konva';
import { LOGICAL_SIZE, type CanvasEffects, type CanvasSettings } from '../../types/project';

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

const S = LOGICAL_SIZE;

/** Seeded RNG so dust/scratches are identical on screen, in previews and in exports. */
function rng(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 2 ** 32;
  };
}

/** Light leak: two overlapping warm glows from one side, screened onto the artwork. */
function drawLeak(side: CanvasEffects['leak']['side'], color: string) {
  return (ctx: Konva.Context): void => {
    const n = ctx._context;
    const along = side === 'left' || side === 'right';
    const edge = side === 'left' || side === 'top' ? 0 : S;
    const spots: [number, number, number][] = [
      [0.28, S * 0.75, 1],
      [0.72, S * 0.45, 0.7],
    ];
    for (const [t, r, a] of spots) {
      const x = along ? edge : S * t;
      const y = along ? S * t : edge;
      const g = n.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      n.globalAlpha = a;
      n.fillStyle = g;
      n.fillRect(0, 0, S, S);
    }
    n.globalAlpha = 1;
  };
}

function drawVignette(ctx: Konva.Context): void {
  const n = ctx._context;
  const g = n.createRadialGradient(S / 2, S / 2, S * 0.28, S / 2, S / 2, S * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,1)');
  n.fillStyle = g;
  n.fillRect(0, 0, S, S);
}

function drawScanlines(ctx: Konva.Context): void {
  const n = ctx._context;
  n.fillStyle = '#000';
  for (let y = 0; y < S; y += 6) n.fillRect(0, y, S, 2.5);
}

const HALFTONE_STEP = 12;
let halftonePath: Path2D | null = null;
/** A 45°-rotated dot screen (vector, so it stays crisp at any export size). */
function drawHalftone(ctx: Konva.Context): void {
  if (!halftonePath) {
    const p = new Path2D();
    const r = HALFTONE_STEP * 0.32;
    for (let y = -S * 0.5; y < S * 1.5; y += HALFTONE_STEP) {
      for (let x = -S * 0.5; x < S * 1.5; x += HALFTONE_STEP) {
        p.moveTo(x + r, y);
        p.arc(x, y, r, 0, Math.PI * 2);
      }
    }
    halftonePath = p;
  }
  const n = ctx._context;
  n.save();
  n.beginPath();
  n.rect(0, 0, S, S);
  n.clip();
  n.translate(S / 2, S / 2);
  n.rotate(Math.PI / 4);
  n.translate(-S / 2, -S / 2);
  n.fillStyle = '#000';
  n.fill(halftonePath);
  n.restore();
}

/** Film dust: light specks, a few hairs and long vertical scratches (vector, seeded). */
function drawDust(ctx: Konva.Context): void {
  const n = ctx._context;
  const r = rng(0x5eed);
  n.fillStyle = '#fff';
  for (let i = 0; i < 160; i++) {
    n.beginPath();
    n.arc(r() * S, r() * S, 0.8 + r() * r() * 3.5, 0, Math.PI * 2);
    n.fill();
  }
  n.strokeStyle = '#fff';
  n.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const x = r() * S;
    const y = r() * S;
    n.lineWidth = 1 + r();
    n.beginPath();
    n.moveTo(x, y);
    n.quadraticCurveTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 40, x + (r() - 0.5) * 50, y + (r() - 0.5) * 50);
    n.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const x = r() * S;
    n.lineWidth = 1.2;
    n.globalAlpha = 0.6;
    n.beginPath();
    n.moveTo(x, r() * S * 0.3);
    n.lineTo(x + (r() - 0.5) * 12, S * (0.6 + r() * 0.4));
    n.stroke();
  }
  n.globalAlpha = 1;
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
      <EffectsOverlay fx={canvas.effects} />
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

function EffectsOverlay({ fx }: { fx: CanvasEffects }) {
  return (
    <>
      {fx.leak.amount > 0 && (
        <Shape sceneFunc={drawLeak(fx.leak.side, fx.leak.color)} opacity={fx.leak.amount} globalCompositeOperation="screen" listening={false} />
      )}
      {fx.halftone > 0 && <Shape sceneFunc={drawHalftone} opacity={fx.halftone * 0.55} globalCompositeOperation="soft-light" listening={false} />}
      {fx.vignette > 0 && <Shape sceneFunc={drawVignette} opacity={fx.vignette * 0.85} listening={false} />}
      {fx.scanlines > 0 && <Shape sceneFunc={drawScanlines} opacity={fx.scanlines * 0.4} globalCompositeOperation="multiply" listening={false} />}
      {fx.dust > 0 && <Shape sceneFunc={drawDust} opacity={fx.dust * 0.85} listening={false} />}
    </>
  );
}
