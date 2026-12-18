/**
 * Series export: one design, many covers. Each non-empty line of the list becomes one cover with
 * that line as the chosen text layer's text. `{n}` is the cover's number, `{nn}` the same number
 * zero-padded to two digits, `{total}` the number of covers.
 */
import { zipSync } from 'fflate';
import type { ExportOptions, Layer, TextLayer } from '../types/project';

export const MAX_SERIES = 50;

/** Lines → cover texts (trimmed, blanks dropped, capped at MAX_SERIES). One line = one cover. */
export function seriesLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, MAX_SERIES);
}

export function fillNumber(line: string, index: number, total: number): string {
  const n = index + 1;
  return line
    .replaceAll('{nn}', String(n).padStart(Math.max(2, String(total).length), '0'))
    .replaceAll('{n}', String(n))
    .replaceAll('{total}', String(total));
}

/** Sensible starting list: numbered volumes of the layer's current text. */
export function defaultSeries(text: string): string {
  const base = text.replace(/\s*\n\s*/g, ' ').trim() || 'Cover';
  return [1, 2, 3].map((n) => `${base} ${n}`).join('\n');
}

/** The text layer a series most likely varies: the one named Title, else the biggest visible one. */
export function defaultSeriesLayer(layers: readonly Layer[]): TextLayer | null {
  const texts = layers.filter((l): l is TextLayer => l.type === 'text');
  const title = texts.find((l) => l.name.toLowerCase() === 'title');
  if (title) return title;
  const visible = texts.filter((l) => l.visible);
  return [...(visible.length ? visible : texts)].sort((a, b) => b.fontSizePct - a.fontSizePct)[0] ?? null;
}

const slug = (s: string, max: number) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, max)
    .replace(/-$/, '');

/** `01-summer-vibes.jpg`: numbered so files sort in series order. */
export function seriesFileName(index: number, total: number, text: string, opts: ExportOptions): string {
  const num = String(index + 1).padStart(Math.max(2, String(total).length), '0');
  const name = slug(text, 40);
  return `${num}${name ? `-${name}` : ''}.${opts.format === 'jpeg' ? 'jpg' : 'png'}`;
}

export function seriesZipName(projectName: string, opts: ExportOptions): string {
  return `${slug(projectName, 60) || 'cover'}-series-${opts.size}.zip`;
}

/** Images are already compressed: store them (level 0) so zipping is instant. */
export function zipCovers(files: { name: string; bytes: Uint8Array }[]): Blob {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (const f of files) entries[f.name] = [f.bytes, { level: 0 }];
  return new Blob([zipSync(entries)], { type: 'application/zip' });
}
