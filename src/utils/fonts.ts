/**
 * Font stacks. The first family of each is bundled with the app (open-licence, SIL OFL 1.1,
 * via @fontsource — see src/bundledFonts.ts), so a design looks the same on every device with
 * no web-font requests. System fonts follow as fallbacks. (No Konva import: safe in Node tests.)
 */
export const FONT_SANS = '"Inter Variable", Inter, "Helvetica Neue", Arial, system-ui, sans-serif';
export const FONT_HEAVY = '"Archivo Black", "Arial Black", "Helvetica Neue", Arial, sans-serif';
export const FONT_CONDENSED = 'Anton, Impact, "Arial Narrow", "Helvetica Neue", sans-serif';
export const FONT_SERIF = '"Lora Variable", Georgia, "Times New Roman", serif';
export const FONT_MONO = '"JetBrains Mono Variable", "SF Mono", Consolas, "Courier New", monospace';
/** Handwriting style. */
export const FONT_HAND = 'Kalam, "Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive';

export const FONT_OPTIONS: readonly { label: string; value: string }[] = [
  { label: 'Sans (Inter)', value: FONT_SANS },
  { label: 'Heavy (Archivo Black)', value: FONT_HEAVY },
  { label: 'Condensed (Anton)', value: FONT_CONDENSED },
  { label: 'Serif (Lora)', value: FONT_SERIF },
  { label: 'Mono (JetBrains Mono)', value: FONT_MONO },
  { label: 'Handwritten (Kalam)', value: FONT_HAND },
];

/** System-only stacks used before fonts were bundled → their bundled replacement. */
const LEGACY_STACKS: Readonly<Record<string, string>> = {
  'Inter, "Helvetica Neue", Arial, system-ui, sans-serif': FONT_SANS,
  '"Arial Black", "Helvetica Neue", Arial, sans-serif': FONT_HEAVY,
  'Impact, "Arial Narrow", "Helvetica Neue", sans-serif': FONT_CONDENSED,
  'Georgia, "Times New Roman", serif': FONT_SERIF,
  '"SF Mono", Consolas, "Courier New", monospace': FONT_MONO,
  '"Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive': FONT_HAND,
};

/** Upgrade an older project's font stack to the bundled one (unknown stacks pass through). */
export const migrateFontFamily = (family: string): string => LEGACY_STACKS[family] ?? family;

/** Bundled families with the weights/styles templates use, for preloading before canvas drawing. */
export const BUNDLED_FACES: readonly string[] = [
  '400 16px "Inter Variable"',
  '700 16px "Inter Variable"',
  'italic 400 16px "Inter Variable"',
  'italic 700 16px "Inter Variable"',
  '400 16px "Archivo Black"',
  '400 16px Anton',
  '400 16px "Lora Variable"',
  '700 16px "Lora Variable"',
  'italic 400 16px "Lora Variable"',
  'italic 700 16px "Lora Variable"',
  '400 16px "JetBrains Mono Variable"',
  '700 16px "JetBrains Mono Variable"',
  '400 16px Kalam',
  '700 16px Kalam',
];
