/**
 * Pure readability math for the "does it read at 48px?" check: WCAG contrast between a text colour
 * and the luminances sampled behind it, and how big the text ends up at Spotify's list size.
 */
export type Grade = 'good' | 'ok' | 'poor';

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG relative luminance of an sRGB colour (0..255 channels). */
export function relativeLuminance(r: number, g: number, b: number): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(l1: number, l2: number): number {
  const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

/** p in 0..1 of an unsorted list (copied). */
export function percentile(values: readonly number[], p: number): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round(p * (s.length - 1))))];
}

/** Luminance of each pixel in an RGBA buffer, skipping transparent ones. */
export function luminances(rgba: ArrayLike<number>, step = 1): number[] {
  const out: number[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4 * step) {
    if (rgba[i + 3] < 8) continue;
    out.push(relativeLuminance(rgba[i], rgba[i + 1], rgba[i + 2]));
  }
  return out;
}

/** Worst-case contrast of the text against the busy parts of its background (10th/90th pct). */
export function textContrast(textColor: string, background: readonly number[]): number {
  const rgb = hexToRgb(textColor);
  if (!rgb || !background.length) return 21;
  const t = relativeLuminance(...rgb);
  return Math.min(contrastRatio(t, percentile(background, 0.1)), contrastRatio(t, percentile(background, 0.9)));
}

export const LIST_PX = 48;

export function contrastGrade(ratio: number): Grade {
  return ratio >= 4.5 ? 'good' : ratio >= 3 ? 'ok' : 'poor';
}

/** Font size in screen px when the cover is shown at `px` (font size is a % of the canvas height). */
export function sizeAt(fontSizePct: number, px = LIST_PX): number {
  return fontSizePct * px;
}

export function sizeGrade(pxAt48: number): Grade {
  return pxAt48 >= 7 ? 'good' : pxAt48 >= 4.5 ? 'ok' : 'poor';
}
