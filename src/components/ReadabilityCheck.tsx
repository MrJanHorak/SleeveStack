/**
 * "Does it read at 48px?" — per text layer: worst-case contrast against what's behind it, and its
 * size when the cover is shown in Spotify's library list. Background is sampled from the artwork
 * rendered with text glyphs hidden (backings stay, since they are part of the background).
 */
import type Konva from 'konva';
import { LOGICAL_SIZE, type TextLayer } from '../types/project';
import { contrastGrade, luminances, sizeAt, sizeGrade, textContrast, type Grade } from '../utils/legibility';

const SAMPLE_PX = 270;
const MAX_SAMPLES = 4000;

export interface TextReadability {
  id: string;
  name: string;
  contrast: number;
  contrastGrade: Grade;
  px48: number;
  sizeGrade: Grade;
  shadow: boolean;
  backing: boolean;
}

/** Synchronous; hides/restores glyphs within one tick so nothing flickers. */
export function measureReadability(stage: Konva.Stage, texts: readonly TextLayer[]): TextReadability[] {
  const layer = stage.findOne<Konva.Layer>('.artwork');
  const visible = texts.filter((t) => t.visible && t.text.trim());
  if (!layer || !visible.length) return [];
  const glyphs = layer.find('.text-glyph');
  const was = glyphs.map((g) => g.visible());
  let canvas: HTMLCanvasElement;
  try {
    glyphs.forEach((g) => g.visible(false));
    const size = LOGICAL_SIZE * stage.scaleX();
    canvas = layer.toCanvas({ x: stage.x(), y: stage.y(), width: size, height: size, pixelRatio: SAMPLE_PX / size });
  } finally {
    glyphs.forEach((g, i) => g.visible(was[i]));
  }
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  const k = canvas.width / LOGICAL_SIZE;

  return visible.map((t) => {
    // Axis-aligned bounds of the (possibly rotated) text frame, in sample pixels.
    const a = (t.rotation * Math.PI) / 180;
    const hw = (Math.abs(Math.cos(a)) * t.width + Math.abs(Math.sin(a)) * t.height) / 2;
    const hh = (Math.abs(Math.sin(a)) * t.width + Math.abs(Math.cos(a)) * t.height) / 2;
    const x0 = Math.max(0, Math.floor((t.x - hw) * k));
    const y0 = Math.max(0, Math.floor((t.y - hh) * k));
    const x1 = Math.min(canvas.width, Math.ceil((t.x + hw) * k));
    const y1 = Math.min(canvas.height, Math.ceil((t.y + hh) * k));
    let bg: number[] = [];
    if (x1 > x0 && y1 > y0) {
      const n = (x1 - x0) * (y1 - y0);
      bg = luminances(ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data, Math.max(1, Math.floor(n / MAX_SAMPLES)));
    }
    // A gradient is only as readable as its weaker end.
    const contrast = Math.min(textContrast(t.color, bg), t.gradient ? textContrast(t.gradient.to, bg) : Infinity);
    const px48 = sizeAt(t.fontSizePct);
    return {
      id: t.id,
      name: t.name,
      contrast,
      contrastGrade: contrastGrade(contrast),
      px48,
      sizeGrade: sizeGrade(px48),
      shadow: t.shadow,
      backing: t.backing !== 'none',
    };
  });
}

const DOT: Record<Grade, string> = { good: 'bg-[#1ed760]', ok: 'bg-amber-400', poor: 'bg-red-500' };
const WORD: Record<Grade, string> = { good: 'Good', ok: 'OK', poor: 'Low' };

function tipFor(r: TextReadability): string {
  if (r.contrastGrade === 'poor') {
    return `“${r.name}” blends into the background. Try ${r.backing ? 'a different colour' : 'a backing'}${r.shadow ? '' : ', a shadow'} or a lighter/darker colour.`;
  }
  if (r.sizeGrade === 'poor') return `“${r.name}” is ${r.px48.toFixed(1)}px tall in the library list — fine if the picture carries the cover, but it won’t be readable there. Bigger or shorter text helps.`;
  if (r.contrastGrade === 'ok' || r.sizeGrade === 'ok') return `“${r.name}” is readable, but a bit more ${r.contrastGrade === 'ok' ? 'contrast' : 'size'} would help at 48px.`;
  return `“${r.name}” reads well even at 48px.`;
}

export function ReadabilityPanel({ results }: { results: TextReadability[] | null }) {
  if (!results) return null;
  if (!results.length) {
    return <p className="mt-2 px-1 text-[10px] leading-snug text-neutral-500">No text yet — image-only covers work fine too.</p>;
  }
  const rows = [...results].sort((a, b) => b.px48 - a.px48).slice(0, 3);
  return (
    <div className="mt-2.5 rounded-md bg-[#181818] p-2" aria-label="Readability at 48px">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="label">Readability at 48px</span>
        <span className="text-[10px] text-neutral-500">contrast · size</span>
      </div>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 text-[11px]">
            <span className="min-w-0 flex-1 truncate text-neutral-300">{r.name}</span>
            <span className="flex items-center gap-1 text-neutral-400" title={`Worst-case contrast ${r.contrast.toFixed(1)}:1 (4.5+ is good)`}>
              <span className={`h-2 w-2 rounded-full ${DOT[r.contrastGrade]}`} />
              {r.contrast.toFixed(1)}:1
            </span>
            <span className="flex w-14 items-center justify-end gap-1 text-neutral-400" title={`${WORD[r.sizeGrade]}: ${r.px48.toFixed(1)}px tall in the 48px list view (7+ is good)`}>
              <span className={`h-2 w-2 rounded-full ${DOT[r.sizeGrade]}`} />
              {r.px48.toFixed(1)}px
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-[10px] leading-snug text-neutral-400">{tipFor(rows[0])}</p>
    </div>
  );
}
