/** Local/system font stacks only — no web-font CDN requests. (No Konva import: safe in Node tests.) */
export const FONT_SANS = 'Inter, "Helvetica Neue", Arial, system-ui, sans-serif';
export const FONT_HEAVY = '"Arial Black", "Helvetica Neue", Arial, sans-serif';
export const FONT_CONDENSED = 'Impact, "Arial Narrow", "Helvetica Neue", sans-serif';
export const FONT_SERIF = 'Georgia, "Times New Roman", serif';
export const FONT_MONO = '"SF Mono", Consolas, "Courier New", monospace';
/** Handwriting-style system fonts (Windows / macOS / fallbacks). */
export const FONT_HAND = '"Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive';

export const FONT_OPTIONS: readonly { label: string; value: string }[] = [
  { label: 'Sans (Inter / Helvetica)', value: FONT_SANS },
  { label: 'Heavy (Arial Black)', value: FONT_HEAVY },
  { label: 'Condensed (Impact)', value: FONT_CONDENSED },
  { label: 'Serif (Georgia)', value: FONT_SERIF },
  { label: 'Mono', value: FONT_MONO },
  { label: 'Handwritten', value: FONT_HAND },
];
