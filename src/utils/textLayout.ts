/**
 * Text measurement for text layers (uses an off-stage Konva.Text so wrapping matches rendering).
 * Sizes are logical px; font size is a fraction of canvas height so it scales with export size.
 */
import Konva from 'konva';
import { LOGICAL_SIZE, type TextLayer } from '../types/project';

/** Local/system font stacks only — no web-font CDN requests. */
export const FONT_OPTIONS: readonly { label: string; value: string }[] = [
  { label: 'Sans (Inter / Helvetica)', value: 'Inter, "Helvetica Neue", Arial, system-ui, sans-serif' },
  { label: 'Heavy (Arial Black)', value: '"Arial Black", "Helvetica Neue", Arial, sans-serif' },
  { label: 'Condensed (Impact)', value: 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif' },
  { label: 'Serif (Georgia)', value: 'Georgia, "Times New Roman", serif' },
  { label: 'Mono', value: '"SF Mono", Consolas, "Courier New", monospace' },
];

export const fontSizePx = (l: Pick<TextLayer, 'fontSizePct'>) => l.fontSizePct * LOGICAL_SIZE;

let probe: Konva.Text | null = null;

export interface TextMetrics {
  /** Widest wrapped line. */
  lineWidth: number;
  /** Height of all wrapped lines. */
  height: number;
}

export function measureText(l: TextLayer): TextMetrics {
  probe ??= new Konva.Text({ wrap: 'word', padding: 0 });
  probe.setAttrs({
    text: l.text || ' ',
    width: l.width,
    fontSize: fontSizePx(l),
    fontFamily: l.fontFamily,
    fontStyle: l.fontStyle,
    letterSpacing: l.letterSpacing,
    lineHeight: l.lineHeight,
    align: l.align,
  });
  return { lineWidth: Math.min(l.width, probe.getTextWidth()), height: probe.height() };
}

/** Frame height that exactly fits the wrapped text. */
export function fittedHeight(l: TextLayer): number {
  return Math.max(8, Math.ceil(measureText(l).height));
}

/** Padding around text for pill/strip backings, in logical px. */
export function backingPadding(l: TextLayer): { x: number; y: number } {
  const fs = fontSizePx(l);
  return { x: fs * 0.4, y: fs * 0.18 };
}
