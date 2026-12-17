/**
 * Design templates: a full starting design (background, mood, shapes, text styles) plus photo
 * slots. Templates are plain data — no bundled images — and every layer stays editable.
 *
 * Applying a template keeps the user's photos (they fill the slots, top-most first; extras are kept
 * hidden so they don't cover the design), carries the
 * user's existing title/kicker text into the template's text styles, keeps drawings, and replaces
 * shapes and the remaining template text. Pure: text heights come from an injected `fit`.
 */
import { createEmptyProject, createShapeLayer, createTextLayer } from '../state/factories';
import {
  type CanvasSettings,
  type ImageLayer,
  type Layer,
  type Project,
  type ShapeLayer,
  type TextLayer,
} from '../types/project';
import { FONT_CONDENSED, FONT_HEAVY, FONT_MONO, FONT_SANS, FONT_SERIF } from './fonts';
import { layoutSlots, placeInSlot, type LayoutId, type Slot } from './layouts';

export type TemplateId =
  | 'big-type'
  | 'mixtape'
  | 'vinyl'
  | 'film-strip'
  | 'duotone'
  | 'magazine'
  | 'moodboard'
  | 'minimal'
  | 'year';

/** Anything whose slots can guide placement: a photo layout or a design template. */
export type SlotLayoutId = LayoutId | TemplateId;

export type TextRole = 'title' | 'kicker' | 'body';
type TextProps = Partial<Omit<TextLayer, 'id' | 'type'>>;
type ShapeProps = Partial<Omit<ShapeLayer, 'id' | 'type'>>;

/** Bottom-first stack. `photos` marks where the user's photos go. */
export type TemplateItem = { kind: 'photos' } | { kind: 'shape'; props: ShapeProps } | { kind: 'text'; role: TextRole; props: TextProps };

export interface Template {
  id: TemplateId;
  label: string;
  description: string;
  canvas: CanvasSettings;
  slots: Slot[];
  items: TemplateItem[];
}

const S = 1080;
const base = createEmptyProject().canvas;
const canvas = (patch: Partial<CanvasSettings>): CanvasSettings => ({ ...base, ...patch });
const solid = (color: string) => ({ kind: 'solid' as const, color });
const text = (role: TextRole, props: TextProps): TemplateItem => ({ kind: 'text', role, props: { shadow: false, ...props } });
const shape = (props: ShapeProps): TemplateItem => ({ kind: 'shape', props });
const PHOTOS: TemplateItem = { kind: 'photos' };

const filmFrames: Slot[] = [200, 540, 880].map((x) => ({ x, y: 540, width: 318, height: 300, rotation: 0 }));
const moodSlots = layoutSlots('grid-3').filter((_, i) => i !== 4);
const moodCenter = layoutSlots('grid-3')[4];

export const TEMPLATES: readonly Template[] = [
  {
    id: 'big-type',
    label: 'Big Type',
    description: 'One photo, a huge title',
    canvas: canvas({ background: solid('#111111'), grain: { enabled: true, amount: 0.18 } }),
    slots: [{ x: S / 2, y: S / 2, width: S, height: S, rotation: 0, style: { adjustments: { brightness: -0.12, contrast: 10 } } }],
    items: [
      PHOTOS,
      text('kicker', { text: 'THE PLAYLIST', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.034, letterSpacing: 8, align: 'left', x: S / 2, y: 120, width: 1000 }),
      text('title', { text: 'NIGHT\nSHIFT', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.21, letterSpacing: -4, lineHeight: 0.9, align: 'left', x: S / 2, y: 800, width: 1000 }),
    ],
  },
  {
    id: 'mixtape',
    label: 'Mixtape',
    description: 'Cassette label with tape stripes',
    canvas: canvas({ background: { kind: 'gradient', from: '#f4e9d8', to: '#e3cfae', angle: 90 }, grain: { enabled: true, amount: 0.22 } }),
    slots: [{ x: S / 2, y: 330, width: 920, height: 480, rotation: 0, style: { cornerRadius: 22 } }],
    items: [
      PHOTOS,
      shape({ name: 'Tape window', shape: 'rect', x: S / 2, y: 330, width: 520, height: 150, fillEnabled: true, fill: '#1c1c1c', cornerRadius: 75, stroke: { width: 10, color: '#fffaf0' } }),
      shape({ name: 'Reel left', shape: 'ellipse', x: 370, y: 330, width: 104, height: 104, fillEnabled: false, stroke: { width: 14, color: '#fffaf0' } }),
      shape({ name: 'Reel right', shape: 'ellipse', x: 710, y: 330, width: 104, height: 104, fillEnabled: false, stroke: { width: 14, color: '#fffaf0' } }),
      shape({ name: 'Label', shape: 'rect', x: S / 2, y: 815, width: 920, height: 330, fillEnabled: true, fill: '#fffaf0', cornerRadius: 22, stroke: { width: 4, color: '#2b2b2b' } }),
      shape({ name: 'Stripe orange', shape: 'rect', x: S / 2, y: 690, width: 920, height: 26, fillEnabled: true, fill: '#ff6a3d', stroke: { width: 0, color: '#000000' } }),
      shape({ name: 'Stripe teal', shape: 'rect', x: S / 2, y: 722, width: 920, height: 26, fillEnabled: true, fill: '#2a9d8f', stroke: { width: 0, color: '#000000' } }),
      shape({ name: 'Writing line', shape: 'line', x: S / 2, y: 930, width: 840, height: 12, stroke: { width: 3, color: '#2b2b2b' }, dashed: true }),
      text('title', { text: 'ROAD TRIP MIX', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.07, color: '#2b2b2b', align: 'left', x: S / 2, y: 820, width: 840 }),
      text('kicker', { text: 'SIDE A · 45 MIN', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.03, color: '#2b2b2b', align: 'left', x: S / 2, y: 900, width: 840 }),
    ],
  },
  {
    id: 'vinyl',
    label: 'Vinyl',
    description: 'Your photo as the record label',
    canvas: canvas({ background: solid('#e9e3d6'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 640, y: S / 2, width: 400, height: 400, rotation: 0, style: { cornerRadius: 'circle' } }],
    items: [
      shape({ name: 'Record', shape: 'ellipse', x: 640, y: S / 2, width: 900, height: 900, fillEnabled: true, fill: '#121212', stroke: { width: 0, color: '#000000' } }),
      shape({ name: 'Groove outer', shape: 'ellipse', x: 640, y: S / 2, width: 780, height: 780, fillEnabled: false, stroke: { width: 3, color: '#2c2c2c' } }),
      shape({ name: 'Groove inner', shape: 'ellipse', x: 640, y: S / 2, width: 620, height: 620, fillEnabled: false, stroke: { width: 3, color: '#2c2c2c' } }),
      PHOTOS,
      shape({ name: 'Spindle hole', shape: 'ellipse', x: 640, y: S / 2, width: 28, height: 28, fillEnabled: true, fill: '#e9e3d6', stroke: { width: 0, color: '#000000' } }),
      text('title', { text: 'SLOW SUNDAY', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.07, color: '#121212', align: 'center', x: 95, y: S / 2, width: 900, rotation: 270 }),
    ],
  },
  {
    id: 'film-strip',
    label: 'Film Strip',
    description: 'Three frames on a negative',
    canvas: canvas({ background: solid('#ece6da'), grain: { enabled: true, amount: 0.3 } }),
    slots: filmFrames,
    items: [
      shape({ name: 'Film', shape: 'rect', x: S / 2, y: S / 2, width: S, height: 440, fillEnabled: true, fill: '#151311', stroke: { width: 0, color: '#000000' } }),
      shape({ name: 'Sprockets top', shape: 'line', x: S / 2, y: 352, width: S, height: 22, stroke: { width: 20, color: '#ece6da' }, dashed: true }),
      shape({ name: 'Sprockets bottom', shape: 'line', x: S / 2, y: 728, width: S, height: 22, stroke: { width: 20, color: '#ece6da' }, dashed: true }),
      PHOTOS,
      text('kicker', { text: 'ROLL 01 · 36 EXP', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.03, color: '#151311', letterSpacing: 2, align: 'left', x: S / 2, y: 200, width: 960 }),
      text('title', { text: 'SUMMER 35MM', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.085, color: '#151311', letterSpacing: 4, align: 'left', x: S / 2, y: 875, width: 960 }),
    ],
  },
  {
    id: 'duotone',
    label: 'Duotone',
    description: 'Black & white photo, bold colour wash',
    canvas: canvas({ background: solid('#1d1aa8'), tint: { enabled: true, color: '#ff2e88', amount: 0.6 }, grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: S / 2, y: S / 2, width: S, height: S, rotation: 0, style: { adjustments: { grayscale: true, contrast: 30 } } }],
    items: [
      PHOTOS,
      text('kicker', { text: 'DUOTONE MIX', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.032, letterSpacing: 4, align: 'left', x: S / 2, y: 100, width: 1000 }),
      text('title', { text: 'PINK NOISE', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.2, lineHeight: 0.95, align: 'left', x: S / 2, y: 900, width: 1000 }),
    ],
  },
  {
    id: 'magazine',
    label: 'Magazine',
    description: 'Masthead, cover lines and a badge',
    canvas: canvas({ background: solid('#222222') }),
    slots: [{ x: S / 2, y: S / 2, width: S, height: S, rotation: 0 }],
    items: [
      PHOTOS,
      text('title', { text: 'PLAYLIST', name: 'Masthead', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.18, letterSpacing: -3, align: 'center', x: S / 2, y: 140, width: 1040, shadow: true }),
      text('kicker', { text: 'THE SOUNDS\nOF SUMMER', name: 'Cover line', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.05, lineHeight: 1.05, align: 'left', x: 300, y: 880, width: 520, shadow: true }),
      shape({ name: 'Badge', shape: 'ellipse', x: 880, y: 720, width: 230, height: 230, fillEnabled: true, fill: '#e63946', stroke: { width: 0, color: '#000000' } }),
      text('body', { text: 'VOL.\n12', name: 'Badge text', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.05, lineHeight: 0.95, align: 'center', x: 880, y: 720, width: 200, rotation: 8 }),
    ],
  },
  {
    id: 'moodboard',
    label: 'Moodboard',
    description: '8 photos around a title tile',
    canvas: canvas({ background: solid('#111111') }),
    slots: moodSlots,
    items: [
      PHOTOS,
      shape({ name: 'Title tile', shape: 'rect', x: moodCenter.x, y: moodCenter.y, width: moodCenter.width, height: moodCenter.height, fillEnabled: true, fill: '#1ed760', stroke: { width: 0, color: '#000000' } }),
      text('title', { text: 'GOOD\nVIBES', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.06, color: '#111111', lineHeight: 1, align: 'center', x: moodCenter.x, y: moodCenter.y, width: moodCenter.width - 30 }),
    ],
  },
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Gradient and type, no photo needed',
    canvas: canvas({ background: { kind: 'gradient', from: '#2b1055', to: '#d53369', angle: 45 }, grain: { enabled: true, amount: 0.2 } }),
    slots: [],
    items: [
      PHOTOS,
      text('title', { text: 'deep focus', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.075, letterSpacing: 6, align: 'center', x: S / 2, y: 500, width: 960 }),
      shape({ name: 'Rule', shape: 'line', x: S / 2, y: 585, width: 120, height: 10, stroke: { width: 3, color: '#ffffff' } }),
      text('kicker', { text: 'a playlist', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.026, color: '#f3d9e6', letterSpacing: 4, align: 'center', x: S / 2, y: 640, width: 600 }),
    ],
  },
  {
    id: 'year',
    label: 'Year in Review',
    description: 'Giant numerals over a photo row',
    canvas: canvas({ background: solid('#f2efe9'), grain: { enabled: true, amount: 0.15 } }),
    slots: [150, 413, 667, 930].map((x) => ({ x, y: 905, width: 240, height: 240, rotation: 0, style: { cornerRadius: 10 } })),
    items: [
      text('body', { text: '2026', name: 'Numerals', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.36, color: '#111111', letterSpacing: -12, lineHeight: 0.85, align: 'center', x: S / 2, y: 390, width: 1060 }),
      text('title', { text: 'YEAR IN REVIEW', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.045, color: '#111111', letterSpacing: 10, align: 'center', x: S / 2, y: 660, width: 1000 }),
      PHOTOS,
    ],
  },
];

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id);
}

/**
 * Where newly imported photos belong in the stack for an active template: just above the top-most
 * photo, or (no photos yet) above the template layers that sit under the photos. Undefined = on top.
 */
export function photoInsertIndex(id: SlotLayoutId, layers: readonly Layer[]): number | undefined {
  const t = templateById(id);
  if (!t) return undefined;
  const topImage = layers.findLastIndex((l) => l.type === 'image');
  if (topImage >= 0) return topImage + 1;
  return Math.min(layers.length, t.items.findIndex((i) => i.kind === 'photos'));
}

/** Slots for a photo layout or a template. */
export function slotsFor(id: SlotLayoutId): Slot[] {
  return templateById(id)?.slots ?? layoutSlots(id as LayoutId);
}

export interface BuiltTemplate {
  canvas: CanvasSettings;
  layers: Layer[];
  /** Index in `layers` where photo slots sit (for previews of an empty doc). */
  photoIndex: number;
}

/**
 * Build the layer stack for `template` applied to `doc`. `fit` returns the frame height that fits a
 * text layer's wrapped text (real measuring in the app, an estimate in tests/previews).
 */
export function buildTemplate(template: Template, doc: Project, fit: (t: TextLayer) => number): BuiltTemplate {
  const topFirst = [...doc.layers].reverse();
  const images = topFirst.filter((l): l is ImageLayer => l.type === 'image');
  const texts = topFirst.filter((l): l is TextLayer => l.type === 'text');
  const drawings = doc.layers.filter((l) => l.type === 'drawing');

  // Carry the user's words over: top-most text → title, next → kicker.
  const carried: Partial<Record<TextRole, string>> = {};
  if (texts[0]) carried.title = texts[0].text;
  else if (doc.name && doc.name !== createEmptyProject().name) carried.title = doc.name;
  if (texts[1]) carried.kicker = texts[1].text;
  const used = Math.min(texts.length, (['title', 'kicker'] as const).filter((r) => template.items.some((i) => i.kind === 'text' && i.role === r)).length);
  const keptTexts = texts.slice(used).reverse(); // extra user text stays, bottom-first

  // Photos fill slots top-most first; extras keep their frames but are hidden, below the placed ones.
  const placed = images.slice(0, template.slots.length).map((l, i) => ({ ...l, visible: true, ...placeInSlot(l, doc.assets[l.assetId], template.slots[i]) }));
  const extra = images.slice(template.slots.length).map((l) => ({ ...l, visible: false }));
  const photos: Layer[] = [...extra.reverse(), ...placed.reverse()];

  const layers: Layer[] = [];
  let photoIndex = 0;
  for (const item of template.items) {
    if (item.kind === 'photos') {
      photoIndex = layers.length;
      layers.push(...photos);
    } else if (item.kind === 'shape') {
      layers.push(createShapeLayer(item.props));
    } else {
      const t = createTextLayer({ ...item.props, text: carried[item.role] ?? item.props.text ?? 'PLAYLIST' });
      layers.push({ ...t, height: fit(t) });
    }
  }
  layers.push(...keptTexts, ...drawings);
  return { canvas: template.canvas, layers, photoIndex };
}

/** Rough wrapped-text height for previews and tests (no DOM). */
export function estimateTextHeight(t: TextLayer): number {
  const fs = t.fontSizePct * S;
  const charW = fs * 0.6 + t.letterSpacing;
  const perLine = Math.max(1, Math.floor(t.width / Math.max(1, charW)));
  const lines = t.text.split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0);
  return Math.ceil(lines * fs * t.lineHeight);
}
