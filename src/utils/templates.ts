/**
 * Design templates: a full starting design (background, mood, shapes, text styles) plus photo
 * slots. Templates are plain data — no bundled images — and every layer stays editable.
 *
 * Applying a template keeps the user's photos (they fill the slots, top-most first; extras are kept
 * hidden so they don't cover the design), carries the
 * user's existing title/kicker text into the template's text styles, keeps drawings, and replaces
 * shapes and the remaining template text. Pure: text heights come from an injected `fit`.
 */
import { createDrawingLayer, createEmptyProject, createShapeLayer, createTextLayer } from '../state/factories';
import {
  type CanvasSettings,
  type DrawStroke,
  type DrawingLayer,
  type ImageLayer,
  type Layer,
  type Project,
  type ShapeLayer,
  type TextLayer,
} from '../types/project';
import { FONT_CONDENSED, FONT_HAND, FONT_HEAVY, FONT_MONO, FONT_SANS, FONT_SERIF } from './fonts';
import { LAYOUTS, layoutSlots, placeInSlot, type LayoutId, type Slot } from './layouts';

/** A template the user saved from their own design (stored in IndexedDB, never bundled). */
export type UserTemplateId = `user-${string}`;

export type TemplateId = BuiltinTemplateId | UserTemplateId;

export type BuiltinTemplateId =
  | 'mood-chill'
  | 'mood-hype'
  | 'mood-rainy'
  | 'mood-love'
  | 'mood-sunshine'
  | 'mood-dreamy'
  | 'mood-nostalgia'
  | 'mood-focus'
  | 'y2k'
  | 'swiss'
  | 'scrapbook'
  | 'riso'
  | 'newspaper'
  | 'boom-bap'
  | 'punk-zine'
  | 'lofi'
  | 'synthwave'
  | 'jazz-club'
  | 'metal'
  | 'country'
  | 'bubblegum'
  | 'techno'
  | 'classical'
  | 'cassette-neon'
  | 'j-card'
  | 'vinyl-sleeve'
  | 'picture-disc'
  | 'polaroid'
  | 'polaroid-trio'
  | 'contact-sheet'
  | 'film-vertical'
  | 'slide-mount'
  | 'retro-sun'
  | 'birthday'
  | 'wedding'
  | 'holiday'
  | 'halloween'
  | 'new-year'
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
export type TemplateItem =
  | { kind: 'photos' }
  | { kind: 'shape'; props: ShapeProps }
  | { kind: 'text'; role: TextRole; props: TextProps }
  /** Many small marks (confetti, snow, sparkles) as one vector drawing layer. */
  | { kind: 'drawing'; name: string; strokes: DrawStroke[]; props?: Partial<Omit<DrawingLayer, 'id' | 'type' | 'strokes' | 'decoration'>> };

export type TemplateCategory = 'mine' | 'bold' | 'mood' | 'style' | 'music' | 'genre' | 'photo' | 'occasion';

export const TEMPLATE_CATEGORIES: readonly { id: TemplateCategory; label: string }[] = [
  { id: 'photo', label: 'Photo & film' },
  { id: 'bold', label: 'Bold type' },
  { id: 'mood', label: 'Moods' },
  { id: 'style', label: 'Aesthetics' },
  { id: 'music', label: 'Music' },
  { id: 'genre', label: 'Genres' },
  { id: 'occasion', label: 'Occasions' },
];

export interface Template {
  id: TemplateId;
  category: TemplateCategory;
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

const NO_STROKE = { width: 0, color: '#000000' };

/** Point `dy` below (cx, cy) in a frame rotated by `deg`. */
function along(cx: number, cy: number, dy: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return { x: cx - dy * Math.sin(a), y: cy + dy * Math.cos(a) };
}

/** An instant-photo card: white frame with the thick bottom, its photo slot and caption spot. */
function polaroid(cx: number, cy: number, cardW: number, rot: number, fill = '#fbfaf5') {
  const m = Math.round(cardW * 0.06);
  const photo = cardW - 2 * m;
  const bottom = Math.round(cardW * 0.24);
  const cardH = m + photo + bottom;
  const p = along(cx, cy, -cardH / 2 + m + photo / 2, rot);
  const c = along(cx, cy, cardH / 2 - bottom / 2, rot);
  return {
    slot: { x: p.x, y: p.y, width: photo, height: photo, rotation: rot } satisfies Slot,
    card: shape({ name: 'Polaroid', shape: 'rect', x: cx, y: cy, width: cardW, height: cardH, rotation: rot, fill, fillEnabled: true, cornerRadius: 4, shadow: true, stroke: NO_STROKE }),
    top: along(cx, cy, -cardH / 2, rot),
    caption: { x: c.x, y: c.y, width: photo, rotation: rot },
  };
}

/** Deterministic pseudo-random numbers, so a template always looks the same. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const dot = (x: number, y: number, width: number, color: string, opacity = 1): DrawStroke => ({ tool: 'pen', color, width, opacity, points: [x, y, x + 0.01, y] });

/** Small scattered marks (confetti, snow, stars) outside `avoid`, as one drawing layer. */
function scatter(name: string, seed: number, n: number, avoid: (x: number, y: number) => boolean, piece: (x: number, y: number, r: () => number, i: number) => DrawStroke): TemplateItem {
  const r = seeded(seed);
  const strokes: DrawStroke[] = [];
  for (let tries = 0; strokes.length < n && tries < n * 40; tries++) {
    const x = 40 + r() * 1000;
    const y = 40 + r() * 1000;
    if (!avoid(x, y)) strokes.push(piece(x, y, r, strokes.length));
  }
  return { kind: 'drawing', name, strokes };
}

/** An eight-ray sparkle: long straight rays, short diagonals, a bright centre. */
function burst(cx: number, cy: number, radius: number, color: string): DrawStroke[] {
  const rays = [0, 45, 90, 135].map((deg): DrawStroke => {
    const a = (deg * Math.PI) / 180;
    const len = deg % 90 === 0 ? radius : radius * 0.55;
    return { tool: 'pen', color, width: deg % 90 === 0 ? 5 : 4, opacity: 1, points: [cx - Math.cos(a) * len, cy - Math.sin(a) * len, cx + Math.cos(a) * len, cy + Math.sin(a) * len] };
  });
  return [...rays, dot(cx, cy, 16, '#ffffff')];
}

const pen = (points: number[], color: string, width: number, opacity = 1): DrawStroke => ({ tool: 'pen', color, width, opacity, points });
const draw = (name: string, strokes: DrawStroke[]): TemplateItem => ({ kind: 'drawing', name, strokes });

/** A horizontal sine wave from x0 to x1, sampled every 12px. */
function wave(x0: number, x1: number, y: number, amp: number, period: number): number[] {
  const pts: number[] = [];
  for (let x = x0; x <= x1; x += 12) pts.push(x, y + Math.sin(((x - x0) / period) * Math.PI * 2) * amp);
  return pts;
}

/** Points along a circular arc (degrees, 0 = right, clockwise). */
function arc(cx: number, cy: number, r: number, from: number, to: number, steps = 24): number[] {
  const pts: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return pts;
}

/** Alternating up/down spikes between x0 and x1. */
function zigzag(x0: number, x1: number, y: number, amp: number, step: number): number[] {
  const pts: number[] = [];
  for (let x = x0, i = 0; x <= x1; x += step, i++) pts.push(x, y + (i % 2 ? -amp : amp));
  return pts;
}

/** Synthwave floor: horizontals bunching toward the horizon, verticals converging on it. */
function retroGrid(horizon: number, color: string): DrawStroke[] {
  const rows = [8, 22, 42, 70, 108, 160, 228, 318, 430].map((d) => pen([0, horizon + d, S, horizon + d], color, 3, 0.85));
  const cols = [-900, -600, -360, -160, 0, 160, 360, 600, 900].map((dx) => pen([S / 2 + dx * 0.04, horizon, S / 2 + dx * 1.25, S], color, 3, 0.85));
  return [...rows, ...cols];
}

/** Heart outline (the classic parametric heart), `size` px wide. */
function heart(cx: number, cy: number, size: number): number[] {
  const pts: number[] = [];
  const k = size / 34;
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    pts.push(cx + 16 * Math.sin(t) ** 3 * k, cy - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * k);
  }
  return pts;
}

/** Slanted rain streaks over the whole canvas. */
function rain(seed: number, n: number, color: string): DrawStroke[] {
  const r = seeded(seed);
  return Array.from({ length: n }, () => {
    const x = r() * S;
    const y = r() * S;
    return pen([x, y, x - 14, y + 44], color, 3, 0.35 + r() * 0.35);
  });
}

const outside = (cx: number, cy: number, r: number) => (x: number, y: number) => Math.hypot(x - cx, y - cy) < r;

const singlePolaroid = polaroid(540, 565, 720, -4);
const trio = [polaroid(285, 300, 430, -7), polaroid(800, 330, 430, 6), polaroid(555, 790, 430, -2)];
const contactFrames: Slot[] = [190, 540, 890].flatMap((y) => [200, 540, 880].map((x) => ({ x, y, width: 300, height: 200, rotation: 0 })));
const CONFETTI = ['#ffffff', '#2ee6d6', '#ffe14d', '#7b5cff'];
const STAFF_Y = [805, 820, 835, 850, 865];
/** [x, y] note heads sitting on the classical template's staff. */
const NOTES: [number, number][] = [
  [300, 857],
  [380, 842],
  [460, 827],
  [540, 812],
  [640, 835],
  [720, 820],
  [800, 850],
];

const filmFrames: Slot[] = [200, 540, 880].map((x) => ({ x, y: 540, width: 318, height: 300, rotation: 0 }));
const moodSlots = layoutSlots('grid-3').filter((_, i) => i !== 4);
const moodCenter = layoutSlots('grid-3')[4];

export const TEMPLATES: readonly Template[] = [
  {
    id: 'big-type',
    category: 'bold',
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
    category: 'music',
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
    category: 'music',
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
    category: 'photo',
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
    category: 'bold',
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
    category: 'bold',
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
    category: 'photo',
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
    category: 'bold',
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
    category: 'occasion',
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
  {
    id: 'polaroid',
    category: 'photo',
    label: 'Polaroid',
    description: 'One instant photo, taped down',
    canvas: canvas({ background: { kind: 'gradient', from: '#dcbf93', to: '#b4895a', angle: 135 }, grain: { enabled: true, amount: 0.28 } }),
    slots: [singlePolaroid.slot],
    items: [
      singlePolaroid.card,
      PHOTOS,
      shape({ name: 'Tape', shape: 'rect', x: singlePolaroid.top.x, y: singlePolaroid.top.y, width: 240, height: 64, rotation: 3, fill: '#f4ecd0', fillEnabled: true, opacity: 0.82, stroke: NO_STROKE }),
      text('title', { text: 'summer nights', name: 'Caption', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.062, color: '#2a2a2a', align: 'center', ...singlePolaroid.caption }),
    ],
  },
  {
    id: 'polaroid-trio',
    category: 'photo',
    label: 'Polaroid Pile',
    description: 'Three instant photos, tossed on a table',
    canvas: canvas({ background: solid('#1f3b34'), grain: { enabled: true, amount: 0.22 } }),
    slots: trio.map((p) => p.slot),
    items: [
      ...trio.map((p) => p.card),
      PHOTOS,
      text('title', { text: "road trip '26", name: 'Caption', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.045, color: '#2a2a2a', align: 'center', ...trio[2].caption }),
    ],
  },
  {
    id: 'contact-sheet',
    category: 'photo',
    label: 'Contact Sheet',
    description: 'Nine frames with a grease-pencil pick',
    canvas: canvas({ background: solid('#0c0c0c'), grain: { enabled: true, amount: 0.2 } }),
    slots: contactFrames,
    items: [
      ...[190, 540, 890].flatMap((y, row) => [
        shape({ name: `Strip ${row + 1}`, shape: 'rect', x: S / 2, y, width: S, height: 280, fill: '#2a2622', fillEnabled: true, stroke: NO_STROKE }),
        shape({ name: 'Sprockets', shape: 'line', x: S / 2, y: y - 120, width: S, height: 16, stroke: { width: 12, color: '#d8d2c4' }, dashed: true }),
        shape({ name: 'Sprockets', shape: 'line', x: S / 2, y: y + 120, width: S, height: 16, stroke: { width: 12, color: '#d8d2c4' }, dashed: true }),
      ]),
      PHOTOS,
      text('kicker', { text: 'SAFETY FILM 400 ▸ 24 ▸ 25 ▸ 26', name: 'Edge print', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.022, color: '#f2a23a', letterSpacing: 4, align: 'left', x: S / 2, y: 26, width: 1020 }),
      shape({ name: 'Grease pencil', shape: 'ellipse', x: 540, y: 540, width: 380, height: 270, rotation: -4, fillEnabled: false, stroke: { width: 9, color: '#e63946' } }),
      text('title', { text: 'the one', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.06, color: '#e63946', align: 'center', x: 830, y: 712, width: 420, rotation: -5 }),
    ],
  },
  {
    id: 'film-vertical',
    category: 'photo',
    label: 'Film Roll',
    description: 'A vertical strip beside bold type',
    canvas: canvas({ background: solid('#f25c2a'), grain: { enabled: true, amount: 0.25 } }),
    slots: [190, 540, 890].map((y) => ({ x: 270, y, width: 320, height: 300, rotation: 0 })),
    items: [
      shape({ name: 'Film', shape: 'rect', x: 270, y: S / 2, width: 430, height: S, fill: '#151311', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Sprockets left', shape: 'line', x: 85, y: S / 2, width: S, height: 22, rotation: 90, stroke: { width: 20, color: '#f25c2a' }, dashed: true }),
      shape({ name: 'Sprockets right', shape: 'line', x: 455, y: S / 2, width: S, height: 22, rotation: 90, stroke: { width: 20, color: '#f25c2a' }, dashed: true }),
      PHOTOS,
      text('kicker', { text: '36 EXP · ISO 400', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#151311', letterSpacing: 3, align: 'left', x: 790, y: 120, width: 480 }),
      text('title', { text: 'AFTER\nHOURS', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.15, color: '#151311', lineHeight: 0.92, align: 'left', x: 790, y: 860, width: 480 }),
    ],
  },
  {
    id: 'slide-mount',
    category: 'photo',
    label: 'Slide',
    description: 'A 35mm slide on a light table',
    canvas: canvas({ background: { kind: 'gradient', from: '#fff7df', to: '#ffd27a', angle: 90 }, grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 500, width: 620, height: 420, rotation: 0, style: { cornerRadius: 14 } }],
    items: [
      shape({ name: 'Mount', shape: 'rect', x: 540, y: 540, width: 860, height: 860, fill: '#f7f4ec', fillEnabled: true, cornerRadius: 48, shadow: true, stroke: NO_STROKE }),
      shape({ name: 'Window', shape: 'rect', x: 540, y: 500, width: 640, height: 440, fill: '#1d1b18', fillEnabled: true, cornerRadius: 18, stroke: NO_STROKE }),
      PHOTOS,
      text('kicker', { text: 'slides · aug 1998', name: 'Label', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.04, color: '#3b3b3b', align: 'center', x: 540, y: 205, width: 700 }),
      text('title', { text: 'CAPE COD', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.06, color: '#2b2b2b', letterSpacing: 8, align: 'center', x: 540, y: 815, width: 760 }),
      shape({ name: 'Orientation dot', shape: 'ellipse', x: 175, y: 905, width: 30, height: 30, fill: '#e63946', fillEnabled: true, stroke: NO_STROKE }),
    ],
  },
  {
    id: 'retro-sun',
    category: 'bold',
    label: 'Retro Sunset',
    description: 'Your photo as a striped 70s sun',
    canvas: canvas({ background: { kind: 'gradient', from: '#ffb04a', to: '#ff3d77', angle: 90 }, grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 520, width: 560, height: 560, rotation: 0, style: { cornerRadius: 'circle' } }],
    items: [
      PHOTOS,
      ...[
        [640, 12],
        [690, 18],
        [742, 26],
        [797, 34],
      ].map(([y, h]) => shape({ name: 'Sun stripe', shape: 'rect', x: 540, y, width: 620, height: h, fill: '#2b1240', fillEnabled: true, stroke: NO_STROKE })),
      shape({ name: 'Ground', shape: 'rect', x: S / 2, y: 950, width: S, height: 260, fill: '#2b1240', fillEnabled: true, stroke: NO_STROKE }),
      text('kicker', { text: "SUMMER '26 · SIDE A", name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.028, color: '#2b1240', letterSpacing: 6, align: 'center', x: S / 2, y: 120, width: 1000 }),
      text('title', { text: 'GOLDEN HOUR', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.085, color: '#ffb347', letterSpacing: 2, align: 'center', x: S / 2, y: 950, width: 1020 }),
    ],
  },
  {
    id: 'birthday',
    category: 'occasion',
    label: 'Birthday',
    description: 'Confetti, a round photo and big type',
    canvas: canvas({ background: { kind: 'gradient', from: '#ff5fa2', to: '#ffb84d', angle: 135 }, grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 450, width: 520, height: 520, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 18 }, shadow: true } }],
    items: [
      scatter('Confetti', 7, 26, (x, y) => outside(540, 450, 330)(x, y) || y > 760, (x, y, r, i) => {
        if (i % 3 === 0) return dot(x, y, 28, CONFETTI[i % 4]);
        const a = r() * Math.PI;
        return { tool: 'pen', color: CONFETTI[i % 4], width: 15, opacity: 1, points: [x - Math.cos(a) * 18, y - Math.sin(a) * 18, x + Math.cos(a) * 18, y + Math.sin(a) * 18] };
      }),
      PHOTOS,
      text('title', { text: 'BIRTHDAY BANGERS', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.07, color: '#ffffff', align: 'center', x: S / 2, y: 850, width: 1000 }),
      text('kicker', { text: 'TURNING THIRTY', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#ffffff', letterSpacing: 8, align: 'center', x: S / 2, y: 985, width: 900 }),
    ],
  },
  {
    id: 'wedding',
    category: 'occasion',
    label: 'Wedding',
    description: 'Gold frame, arched photo, serif script',
    canvas: canvas({ background: solid('#f6f1e7'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 440, width: 460, height: 620, rotation: 0, style: { cornerRadius: 230 } }],
    items: [
      shape({ name: 'Frame outer', shape: 'rect', x: S / 2, y: S / 2, width: 1000, height: 1000, fillEnabled: false, stroke: { width: 4, color: '#b8962e' } }),
      shape({ name: 'Frame inner', shape: 'rect', x: S / 2, y: S / 2, width: 968, height: 968, fillEnabled: false, stroke: { width: 2, color: '#b8962e' } }),
      PHOTOS,
      shape({ name: 'Ring', shape: 'ellipse', x: 516, y: 800, width: 62, height: 62, fillEnabled: false, stroke: { width: 6, color: '#b8962e' } }),
      shape({ name: 'Ring', shape: 'ellipse', x: 564, y: 800, width: 62, height: 62, fillEnabled: false, stroke: { width: 6, color: '#b8962e' } }),
      text('title', { text: 'Our Song', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.085, color: '#3a3226', align: 'center', x: S / 2, y: 895, width: 900 }),
      text('kicker', { text: 'THE FIRST DANCE · 2026', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.024, color: '#8a7440', letterSpacing: 8, align: 'center', x: S / 2, y: 980, width: 900 }),
    ],
  },
  {
    id: 'holiday',
    category: 'occasion',
    label: 'Holiday',
    description: 'Your photo as a tree ornament',
    canvas: canvas({ background: { kind: 'gradient', from: '#14503b', to: '#06261c', angle: 90 }, grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 500, width: 560, height: 560, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#d9c27a', width: 14 } } }],
    items: [
      scatter('Snow', 11, 40, (x, y) => outside(540, 500, 310)(x, y) || y > 800, (x, y, r) => dot(x, y, 8 + Math.round(r() * 12), '#ffffff', 0.45 + r() * 0.5)),
      shape({ name: 'String', shape: 'line', x: 540, y: 75, width: 150, height: 12, rotation: 90, stroke: { width: 3, color: '#d9c27a' } }),
      shape({ name: 'Hook', shape: 'ellipse', x: 540, y: 158, width: 40, height: 40, fillEnabled: false, stroke: { width: 6, color: '#d9c27a' } }),
      PHOTOS,
      shape({ name: 'Cap', shape: 'rect', x: 540, y: 198, width: 96, height: 56, fill: '#d9c27a', fillEnabled: true, cornerRadius: 8, stroke: NO_STROKE }),
      text('title', { text: 'HOLIDAY HITS', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.09, color: '#f6e7c1', letterSpacing: 2, align: 'center', x: S / 2, y: 880, width: 1020 }),
      text('kicker', { text: 'a cozy mix', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.045, color: '#e8b04b', align: 'center', x: S / 2, y: 985, width: 800 }),
    ],
  },
  {
    id: 'halloween',
    category: 'occasion',
    label: 'Halloween',
    description: 'An orange full moon over dark hills',
    canvas: canvas({ background: { kind: 'gradient', from: '#1a0b2e', to: '#3d1a4d', angle: 90 }, grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 600, y: 430, width: 560, height: 560, rotation: 0, style: { cornerRadius: 'circle', adjustments: { grayscale: true, contrast: 25 } } }],
    items: [
      scatter('Stars', 3, 18, (x, y) => outside(600, 430, 380)(x, y) || y > 700, (x, y, r) => dot(x, y, 5 + Math.round(r() * 7), '#fff4d6', 0.5 + r() * 0.5)),
      shape({ name: 'Moon glow', shape: 'ellipse', x: 600, y: 430, width: 720, height: 720, fill: '#ff8c1a', fillEnabled: true, opacity: 0.22, stroke: NO_STROKE }),
      PHOTOS,
      shape({ name: 'Moon tint', shape: 'ellipse', x: 600, y: 430, width: 560, height: 560, fill: '#ff8c1a', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      shape({ name: 'Hill left', shape: 'ellipse', x: 250, y: 1060, width: 950, height: 420, fill: '#0d0614', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Hill right', shape: 'ellipse', x: 860, y: 1090, width: 1000, height: 400, fill: '#0d0614', fillEnabled: true, stroke: NO_STROKE }),
      text('kicker', { text: 'HALLOWEEN MIX', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#c9a7e0', letterSpacing: 6, align: 'left', x: 300, y: 90, width: 500 }),
      text('title', { text: 'SPOOKY SEASON', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.12, color: '#ff8c1a', letterSpacing: 2, align: 'center', x: S / 2, y: 945, width: 1040 }),
    ],
  },
  {
    id: 'new-year',
    category: 'occasion',
    label: "New Year's Eve",
    description: 'Gold numerals and sparkles, no photo needed',
    canvas: canvas({ background: { kind: 'gradient', from: '#0b1026', to: '#1d2b64', angle: 90 }, grain: { enabled: true, amount: 0.15 } }),
    slots: [],
    items: [
      { kind: 'drawing', name: 'Sparkles', strokes: [...burst(210, 230, 90, '#f5d36b'), ...burst(870, 200, 120, '#ff6fae'), ...burst(860, 830, 70, '#7fd6ff'), ...burst(170, 840, 60, '#f5d36b')] },
      PHOTOS,
      text('body', { text: '2027', name: 'Numerals', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.3, color: '#f5d36b', letterSpacing: -8, lineHeight: 0.9, align: 'center', x: S / 2, y: 500, width: 1040 }),
      text('title', { text: "NEW YEAR'S EVE", name: 'Title', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.05, color: '#ffffff', letterSpacing: 10, align: 'center', x: S / 2, y: 720, width: 1000 }),
      text('kicker', { text: 'COUNTDOWN MIX', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#b8c4ff', letterSpacing: 6, align: 'center', x: S / 2, y: 800, width: 800 }),
    ],
  },
  {
    id: 'cassette-neon',
    category: 'music',
    label: 'Neon Tape',
    description: 'A dark cassette, your photo on the label',
    canvas: canvas({ background: { kind: 'gradient', from: '#ff3cac', to: '#2b86c5', angle: 135 }, grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 400, width: 780, height: 250, rotation: 0, style: { cornerRadius: 16 } }],
    items: [
      shape({ name: 'Cassette', shape: 'rect', x: 540, y: 540, width: 900, height: 580, fill: '#1c1c1c', fillEnabled: true, cornerRadius: 40, shadow: true, stroke: NO_STROKE }),
      PHOTOS,
      shape({ name: 'Window', shape: 'rect', x: 540, y: 615, width: 430, height: 110, fill: '#0d0d0d', fillEnabled: true, cornerRadius: 55, stroke: { width: 4, color: '#4a4a4a' } }),
      shape({ name: 'Reel left', shape: 'ellipse', x: 405, y: 615, width: 78, height: 78, fillEnabled: false, stroke: { width: 10, color: '#f2f2f2' } }),
      shape({ name: 'Reel right', shape: 'ellipse', x: 675, y: 615, width: 78, height: 78, fillEnabled: false, stroke: { width: 10, color: '#f2f2f2' } }),
      shape({ name: 'Head guard', shape: 'rect', x: 540, y: 772, width: 560, height: 100, fill: '#2a2a2a', fillEnabled: true, cornerRadius: 14, stroke: NO_STROKE }),
      ...[
        [125, 290],
        [955, 290],
        [125, 790],
        [955, 790],
      ].map(([x, y]) => shape({ name: 'Screw', shape: 'ellipse', x, y, width: 22, height: 22, fill: '#5a5a5a', fillEnabled: true, stroke: NO_STROKE })),
      text('kicker', { text: 'SIDE B · 90 MIN', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#bdbdbd', letterSpacing: 4, align: 'center', x: 540, y: 772, width: 520 }),
      text('title', { text: 'NEON TAPES', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.08, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 140, width: 1000, shadow: true }),
    ],
  },
  {
    id: 'j-card',
    category: 'music',
    label: 'J-Card',
    description: 'A cassette insert with spine and tracklist',
    canvas: canvas({ background: solid('#2b2b2b'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 610, y: 345, width: 680, height: 500, rotation: 0 }],
    items: [
      shape({ name: 'Card', shape: 'rect', x: 540, y: 540, width: 920, height: 990, fill: '#f5f0e6', fillEnabled: true, cornerRadius: 6, shadow: true, stroke: NO_STROKE }),
      shape({ name: 'Spine', shape: 'rect', x: 150, y: 540, width: 140, height: 990, fill: '#e63946', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      text('title', { text: "SUMMER '26 MIX", name: 'Spine title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.06, color: '#ffffff', letterSpacing: 4, align: 'center', x: 150, y: 540, width: 940, rotation: 270 }),
      text('kicker', { text: '1. opening track\n2. the one you skip\n3. our song\n4. windows down\n5. drive home', name: 'Tracklist', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.034, color: '#2b2b2b', lineHeight: 1.25, align: 'left', x: 610, y: 830, width: 680 }),
    ],
  },
  {
    id: 'vinyl-sleeve',
    category: 'music',
    label: 'Record Sleeve',
    description: 'A record sliding out of your photo sleeve',
    canvas: canvas({ background: solid('#ece4d4'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 400, y: 480, width: 620, height: 620, rotation: 0, style: { shadow: true } }],
    items: [
      shape({ name: 'Record', shape: 'ellipse', x: 720, y: 480, width: 600, height: 600, fill: '#111111', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Grooves', shape: 'ellipse', x: 720, y: 480, width: 500, height: 500, fillEnabled: false, stroke: { width: 3, color: '#2c2c2c' } }),
      shape({ name: 'Grooves', shape: 'ellipse', x: 720, y: 480, width: 380, height: 380, fillEnabled: false, stroke: { width: 3, color: '#2c2c2c' } }),
      shape({ name: 'Label', shape: 'ellipse', x: 720, y: 480, width: 200, height: 200, fill: '#e63946', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Hole', shape: 'ellipse', x: 720, y: 480, width: 22, height: 22, fill: '#ece4d4', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      text('title', { text: 'SLOW JAMS', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.08, color: '#111111', align: 'left', x: 420, y: 895, width: 660 }),
      text('kicker', { text: 'LP · 33⅓ RPM · SIDE ONE', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#555555', letterSpacing: 3, align: 'left', x: 420, y: 985, width: 660 }),
    ],
  },
  {
    id: 'picture-disc',
    category: 'music',
    label: 'Picture Disc',
    description: 'Your photo pressed into the record itself',
    canvas: canvas({ background: solid('#101010'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 540, width: 920, height: 920, rotation: 0, style: { cornerRadius: 'circle' } }],
    items: [
      PHOTOS,
      ...[840, 720, 600].map((d) => shape({ name: 'Groove', shape: 'ellipse', x: 540, y: 540, width: d, height: d, fillEnabled: false, opacity: 0.3, stroke: { width: 3, color: '#000000' } })),
      shape({ name: 'Shine', shape: 'ellipse', x: 540, y: 540, width: 920, height: 920, fillEnabled: false, opacity: 0.35, stroke: { width: 6, color: '#ffffff' } }),
      shape({ name: 'Label', shape: 'ellipse', x: 540, y: 540, width: 260, height: 260, fill: '#f5f0e6', fillEnabled: true, stroke: NO_STROKE }),
      text('title', { text: 'SIDE A', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.034, color: '#111111', align: 'center', x: 540, y: 478, width: 210 }),
      shape({ name: 'Spindle hole', shape: 'ellipse', x: 540, y: 540, width: 24, height: 24, fill: '#101010', fillEnabled: true, stroke: NO_STROKE }),
      text('kicker', { text: '33⅓ RPM', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.018, color: '#555555', letterSpacing: 2, align: 'center', x: 540, y: 600, width: 200 }),
    ],
  },
  {
    id: 'boom-bap',
    category: 'genre',
    label: 'Hip-Hop',
    description: 'Gritty black & white with a yellow block',
    canvas: canvas({ background: solid('#111111'), grain: { enabled: true, amount: 0.3 } }),
    slots: [{ x: S / 2, y: 470, width: S, height: 940, rotation: 0, style: { adjustments: { grayscale: true, contrast: 35, brightness: -0.08 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Top band', shape: 'rect', x: S / 2, y: 50, width: S, height: 100, fill: '#111111', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Title block', shape: 'rect', x: S / 2, y: 930, width: S, height: 300, fill: '#ffd60a', fillEnabled: true, stroke: NO_STROKE }),
      text('kicker', { text: 'THE GOLDEN ERA · VOL. 1', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ffffff', letterSpacing: 4, align: 'left', x: S / 2, y: 52, width: 1000 }),
      text('title', { text: 'BOOM BAP', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.17, color: '#111111', letterSpacing: 2, align: 'left', x: S / 2, y: 925, width: 1000 }),
      shape({ name: 'Sticker', shape: 'ellipse', x: 905, y: 625, width: 220, height: 220, rotation: -12, fill: '#e63946', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      text('body', { text: 'FRESH\nCUTS', name: 'Sticker text', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.04, color: '#ffffff', lineHeight: 0.95, align: 'center', x: 905, y: 625, width: 200, rotation: -12 }),
    ],
  },
  {
    id: 'punk-zine',
    category: 'genre',
    label: 'Punk Zine',
    description: 'Photocopied, taped and scribbled',
    canvas: canvas({ background: solid('#f2e600'), grain: { enabled: true, amount: 0.35 } }),
    slots: [{ x: 540, y: 450, width: 780, height: 600, rotation: -4, style: { adjustments: { grayscale: true, contrast: 50, brightness: 0.05 } } }],
    items: [
      draw('Scribbles', [pen(zigzag(760, 1030, 70, 26, 30), '#111111', 9), pen(zigzag(40, 300, 990, 22, 26), '#111111', 9), pen(arc(150, 140, 70, 0, 330, 20), '#e6007e', 12)]),
      PHOTOS,
      shape({ name: 'Tape', shape: 'rect', x: 190, y: 170, width: 200, height: 56, rotation: -38, fill: '#e8e0c8', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      shape({ name: 'Tape', shape: 'rect', x: 900, y: 730, width: 200, height: 56, rotation: -40, fill: '#e8e0c8', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      shape({ name: 'Title strip', shape: 'rect', x: 500, y: 880, width: 920, height: 150, rotation: 3, fill: '#111111', fillEnabled: true, stroke: NO_STROKE }),
      text('title', { text: 'NO FUTURE MIX', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.11, color: '#f2e600', letterSpacing: 3, align: 'center', x: 500, y: 880, width: 900, rotation: 3 }),
      shape({ name: 'Kicker strip', shape: 'rect', x: 760, y: 1010, width: 520, height: 62, rotation: -2, fill: '#e6007e', fillEnabled: true, stroke: NO_STROKE }),
      text('kicker', { text: 'SIDE A · PLAY LOUD', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#111111', letterSpacing: 2, align: 'center', x: 760, y: 1010, width: 500, rotation: -2 }),
    ],
  },
  {
    id: 'lofi',
    category: 'genre',
    label: 'Lo-fi',
    description: 'Dusky window, crescent moon, soft type',
    canvas: canvas({ background: { kind: 'gradient', from: '#2d1b4e', to: '#f7a6c1', angle: 90 }, grain: { enabled: true, amount: 0.3 } }),
    slots: [{ x: 540, y: 460, width: 600, height: 600, rotation: 0, style: { cornerRadius: 40, stroke: { color: '#f6e7ff', width: 14 }, adjustments: { contrast: -10, saturation: -0.2 } } }],
    items: [
      scatter('Stars', 21, 14, (x, y) => (x > 200 && x < 880) || y > 420, (x, y, r) => dot(x, y, 5 + Math.round(r() * 6), '#fff4d6', 0.6 + r() * 0.4)),
      draw('Moon', [pen(arc(130, 130, 48, 70, 290, 22), '#ffe6a7', 18)]),
      PHOTOS,
      text('title', { text: 'rainy day lofi', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.07, color: '#ffffff', letterSpacing: 3, align: 'center', x: S / 2, y: 880, width: 1000 }),
      text('kicker', { text: '~ beats to slow down to ~', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.04, color: '#2d1b4e', align: 'center', x: S / 2, y: 985, width: 900 }),
    ],
  },
  {
    id: 'synthwave',
    category: 'genre',
    label: 'Synthwave',
    description: 'Striped sun over a neon grid',
    canvas: canvas({ background: solid('#1b0a3c'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 420, width: 460, height: 460, rotation: 0, style: { cornerRadius: 'circle' } }],
    items: [
      PHOTOS,
      ...[
        [500, 8],
        [540, 12],
        [580, 16],
        [622, 20],
      ].map(([y, h]) => shape({ name: 'Sun stripe', shape: 'rect', x: 540, y, width: 480, height: h, fill: '#1b0a3c', fillEnabled: true, stroke: NO_STROKE })),
      shape({ name: 'Ground', shape: 'rect', x: S / 2, y: 865, width: S, height: 430, fill: '#120430', fillEnabled: true, stroke: NO_STROKE }),
      draw('Grid', retroGrid(650, '#ff2a6d')),
      shape({ name: 'Horizon', shape: 'line', x: S / 2, y: 650, width: S, height: 10, stroke: { width: 4, color: '#2de2e6' } }),
      text('title', { text: 'NIGHT DRIVE', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#2de2e6', letterSpacing: 4, align: 'center', x: S / 2, y: 110, width: 1040 }),
      text('kicker', { text: 'RETROWAVE · 1986', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.028, color: '#ff2a6d', letterSpacing: 8, align: 'center', x: S / 2, y: 1035, width: 900 }),
    ],
  },
  {
    id: 'jazz-club',
    category: 'genre',
    label: 'Jazz',
    description: 'Blue duotone with modernist type',
    canvas: canvas({ background: solid('#0f4c81'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 700, y: 600, width: 680, height: 760, rotation: 0, style: { adjustments: { grayscale: true, contrast: 20 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Blue wash', shape: 'rect', x: 700, y: 600, width: 680, height: 760, fill: '#3a7bd5', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      shape({ name: 'Accent', shape: 'rect', x: 150, y: 940, width: 180, height: 180, fill: '#f4a259', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Rule', shape: 'line', x: 280, y: 140, width: 480, height: 10, stroke: { width: 3, color: '#ffffff' } }),
      text('kicker', { text: 'QUARTET · VOL. 2', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.024, color: '#ffffff', letterSpacing: 6, align: 'left', x: 280, y: 95, width: 480 }),
      text('title', { text: 'late\nnight\njazz', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.12, color: '#ffffff', lineHeight: 0.92, align: 'left', x: 290, y: 370, width: 520 }),
    ],
  },
  {
    id: 'metal',
    category: 'genre',
    label: 'Metal',
    description: 'Dark photo, blood-red serif, sharp edges',
    canvas: canvas({ background: solid('#0a0a0a'), grain: { enabled: true, amount: 0.4 } }),
    slots: [{ x: S / 2, y: S / 2, width: S, height: S, rotation: 0, style: { adjustments: { grayscale: true, contrast: 50, brightness: -0.35 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Frame', shape: 'rect', x: S / 2, y: S / 2, width: 1020, height: 1020, fillEnabled: false, stroke: { width: 3, color: '#b00000' } }),
      draw('Spikes', [
        pen(zigzag(90, 450, 330, 22, 30), '#b00000', 6),
        pen(zigzag(630, 990, 330, 22, 30), '#b00000', 6),
        pen([540, 260, 540, 420], '#b00000', 8),
        pen([495, 300, 585, 300], '#b00000', 8),
      ]),
      text('title', { text: 'ABYSS', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.17, color: '#d00000', letterSpacing: 18, align: 'center', x: S / 2, y: 150, width: 1040 }),
      text('kicker', { text: 'HEAVY ROTATION', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#bbbbbb', letterSpacing: 12, align: 'center', x: S / 2, y: 1010, width: 900 }),
    ],
  },
  {
    id: 'country',
    category: 'genre',
    label: 'Country',
    description: 'Sunburst, round photo, warm serif',
    canvas: canvas({ background: { kind: 'gradient', from: '#efdcae', to: '#d4a373', angle: 90 }, grain: { enabled: true, amount: 0.25 } }),
    slots: [{ x: 540, y: 450, width: 480, height: 480, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#5b3a1e', width: 12 } } }],
    items: [
      draw(
        'Sunburst',
        Array.from({ length: 24 }, (_, i) => {
          const a = (i * 15 * Math.PI) / 180;
          return pen([540 + Math.cos(a) * 290, 450 + Math.sin(a) * 290, 540 + Math.cos(a) * 760, 450 + Math.sin(a) * 760], '#f8ead0', 24, 0.65);
        }),
      ),
      PHOTOS,
      shape({ name: 'Rule left', shape: 'line', x: 230, y: 775, width: 200, height: 10, stroke: { width: 3, color: '#5b3a1e' } }),
      shape({ name: 'Rule right', shape: 'line', x: 850, y: 775, width: 200, height: 10, stroke: { width: 3, color: '#5b3a1e' } }),
      text('kicker', { text: 'EST. 2026', name: 'Badge', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.026, color: '#5b3a1e', letterSpacing: 6, align: 'center', x: 540, y: 775, width: 360 }),
      text('title', { text: 'BACK ROADS', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.1, color: '#5b3a1e', letterSpacing: 4, align: 'center', x: S / 2, y: 880, width: 1040 }),
      text('body', { text: 'songs for the long drive', name: 'Tagline', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.04, color: '#7f4f24', align: 'center', x: S / 2, y: 985, width: 900 }),
    ],
  },
  {
    id: 'bubblegum',
    category: 'genre',
    label: 'Pop',
    description: 'Bubblegum pink, squiggles, tilted photo',
    canvas: canvas({ background: solid('#ff4fa3'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 570, y: 440, width: 560, height: 560, rotation: 4, style: { cornerRadius: 40, stroke: { color: '#ffffff', width: 20 }, shadow: true } }],
    items: [
      draw('Squiggles', [
        pen(wave(40, 300, 90, 18, 70), '#ffe14d', 14),
        pen(wave(800, 1040, 130, 18, 70), '#3ee6ff', 14),
        pen(wave(40, 260, 650, 16, 60), '#3ee6ff', 14),
        pen(wave(860, 1040, 760, 16, 60), '#ffe14d', 14),
      ]),
      scatter('Dots', 5, 14, (x, y) => outside(570, 440, 380)(x, y) || y > 720, (x, y, r) => dot(x, y, 14 + Math.round(r() * 10), '#ffffff', 0.9)),
      PHOTOS,
      text('title', { text: 'POP\nPARTY', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.14, color: '#ffffff', lineHeight: 0.9, align: 'left', x: 390, y: 880, width: 720, rotation: -4, shadow: true }),
      text('kicker', { text: 'SING-ALONG HITS', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.028, color: '#ffe14d', letterSpacing: 4, align: 'right', x: 790, y: 1020, width: 520 }),
    ],
  },
  {
    id: 'techno',
    category: 'genre',
    label: 'Techno',
    description: 'Acid green waveform on black',
    canvas: canvas({ background: solid('#050505'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 340, width: 520, height: 520, rotation: 0, style: { adjustments: { grayscale: true, contrast: 40 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Acid wash', shape: 'rect', x: 540, y: 340, width: 520, height: 520, fill: '#00ff9c', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      draw(
        'Waveform',
        Array.from({ length: 61 }, (_, i) => {
          const x = 60 + i * 16;
          const h = 24 + 150 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.11));
          return pen([x, 760 - h / 2, x, 760 + h / 2], '#00ff9c', 8);
        }),
      ),
      text('title', { text: 'TECHNO', name: 'Title', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.1, color: '#ffffff', letterSpacing: 30, align: 'center', x: S / 2, y: 930, width: 1040 }),
      text('kicker', { text: '130 BPM · WAREHOUSE', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.024, color: '#00ff9c', letterSpacing: 6, align: 'center', x: S / 2, y: 1020, width: 900 }),
    ],
  },
  {
    id: 'classical',
    category: 'genre',
    label: 'Classical',
    description: 'Oval portrait, serif italic and a stave',
    canvas: canvas({ background: solid('#f4efe6'), grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 390, width: 420, height: 540, rotation: 0, style: { cornerRadius: 210, stroke: { color: '#2b2b2b', width: 3 } } }],
    items: [
      shape({ name: 'Rule top', shape: 'line', x: S / 2, y: 70, width: 880, height: 10, stroke: { width: 2, color: '#8a7a5a' } }),
      PHOTOS,
      text('title', { text: 'Nocturnes', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.085, color: '#2b2b2b', align: 'center', x: S / 2, y: 725, width: 1000 }),
      draw('Stave', [
        ...STAFF_Y.map((y) => pen([140, y, 940, y], '#2b2b2b', 2)),
        ...NOTES.map(([x, y]) => dot(x, y, 22, '#2b2b2b')),
        ...NOTES.map(([x, y]) => pen([x + 10, y, x + 10, y - 60], '#2b2b2b', 3)),
      ]),
      text('kicker', { text: 'FOR QUIET EVENINGS', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#8a7a5a', letterSpacing: 10, align: 'center', x: S / 2, y: 960, width: 900 }),
      shape({ name: 'Rule bottom', shape: 'line', x: S / 2, y: 1010, width: 880, height: 10, stroke: { width: 2, color: '#8a7a5a' } }),
    ],
  },
  {
    id: 'mood-chill',
    category: 'mood',
    label: 'Chill',
    description: 'Soft sky blue, gentle waves',
    canvas: canvas({ background: { kind: 'gradient', from: '#a1c4fd', to: '#c2e9fb', angle: 90 }, grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 470, width: 560, height: 560, rotation: 0, style: { cornerRadius: 120, stroke: { color: '#ffffff', width: 10 }, adjustments: { saturation: -0.15 } } }],
    items: [
      draw('Waves', [95, 125, 155].map((y) => pen(wave(220, 860, y, 9, 160), '#ffffff', 7, 0.75))),
      PHOTOS,
      text('title', { text: 'chill vibes', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.1, color: '#ffffff', letterSpacing: 6, align: 'center', x: S / 2, y: 870, width: 1040, shadow: true }),
      text('kicker', { text: 'slow mornings · soft songs', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.024, color: '#3d5a80', letterSpacing: 3, align: 'center', x: S / 2, y: 975, width: 900 }),
    ],
  },
  {
    id: 'mood-hype',
    category: 'mood',
    label: 'Hype',
    description: 'Loud yellow, a lightning bolt, max energy',
    canvas: canvas({ background: solid('#ffe600'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 520, y: 450, width: 700, height: 700, rotation: -8, style: { stroke: { color: '#111111', width: 16 }, adjustments: { contrast: 40, saturation: 0.3 } } }],
    items: [
      PHOTOS,
      draw('Bolt', [pen([900, 60, 820, 230], '#111111', 26), pen([820, 230, 905, 230], '#111111', 26), pen([905, 230, 800, 410], '#111111', 26)]),
      text('kicker', { text: 'GYM · RUN · GO', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#111111', letterSpacing: 4, align: 'left', x: 300, y: 60, width: 520 }),
      text('title', { text: 'HYPE MODE', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.16, color: '#111111', letterSpacing: 2, align: 'center', x: S / 2, y: 955, width: 1060, rotation: -4 }),
    ],
  },
  {
    id: 'mood-rainy',
    category: 'mood',
    label: 'Rainy Day',
    description: 'Blue-grey, rain streaks, quiet serif',
    canvas: canvas({ background: { kind: 'gradient', from: '#5d6d7e', to: '#2c3e50', angle: 90 }, grain: { enabled: true, amount: 0.25 } }),
    slots: [{ x: 540, y: 460, width: 640, height: 640, rotation: 0, style: { cornerRadius: 8, adjustments: { grayscale: true, contrast: -10 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Blue wash', shape: 'rect', x: 540, y: 460, width: 640, height: 640, cornerRadius: 8, fill: '#7fa7d1', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      draw('Rain', rain(17, 70, '#dfe9f3')),
      text('title', { text: 'rainy thoughts', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.085, color: '#eef3f8', align: 'center', x: S / 2, y: 885, width: 1000 }),
      text('kicker', { text: 'FOR GREY AFTERNOONS', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.024, color: '#b8c7d6', letterSpacing: 8, align: 'center', x: S / 2, y: 980, width: 900 }),
    ],
  },
  {
    id: 'mood-love',
    category: 'mood',
    label: 'Love',
    description: 'Blush pink, hand-drawn hearts',
    canvas: canvas({ background: solid('#ffd6e0'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 450, width: 520, height: 520, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ff4d6d', width: 12 } } }],
    items: [
      draw('Hearts', [
        pen(heart(170, 170, 110), '#ff4d6d', 10),
        pen(heart(910, 150, 80), '#ff8fab', 9),
        pen(heart(150, 690, 70), '#ff8fab', 9),
        pen(heart(925, 660, 120), '#ff4d6d', 10),
        pen(heart(860, 400, 50), '#c9184a', 8),
      ]),
      PHOTOS,
      text('title', { text: 'lovesick', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.11, color: '#c9184a', align: 'center', x: S / 2, y: 865, width: 1000 }),
      text('kicker', { text: 'songs about you', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.045, color: '#ff4d6d', align: 'center', x: S / 2, y: 980, width: 900 }),
    ],
  },
  {
    id: 'mood-sunshine',
    category: 'mood',
    label: 'Sunshine',
    description: 'Your photo as a sun, rays all around',
    canvas: canvas({ background: { kind: 'gradient', from: '#ffe66d', to: '#ffb703', angle: 90 }, grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 440, width: 500, height: 500, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 14 } } }],
    items: [
      draw(
        'Rays',
        Array.from({ length: 16 }, (_, i) => {
          const a = ((i * 22.5 + 11) * Math.PI) / 180;
          return pen([540 + Math.cos(a) * 300, 440 + Math.sin(a) * 300, 540 + Math.cos(a) * 375, 440 + Math.sin(a) * 375], '#fb8500', 22);
        }),
      ),
      PHOTOS,
      text('title', { text: 'GOOD DAYS', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.1, color: '#9a3412', letterSpacing: 4, align: 'center', x: S / 2, y: 885, width: 1040 }),
      text('kicker', { text: 'sunny side up', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.045, color: '#c2410c', align: 'center', x: S / 2, y: 985, width: 900 }),
    ],
  },
  {
    id: 'mood-dreamy',
    category: 'mood',
    label: 'Dreamy',
    description: 'Lilac haze, an arched photo, sparkles',
    canvas: canvas({ background: { kind: 'gradient', from: '#cdb4db', to: '#ffafcc', angle: 135 }, grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 440, width: 460, height: 600, rotation: 0, style: { cornerRadius: 230, stroke: { color: '#ffffff', width: 8 }, adjustments: { saturation: -0.2, brightness: 0.05 } } }],
    items: [
      shape({ name: 'Haze', shape: 'ellipse', x: 280, y: 300, width: 620, height: 620, fill: '#ffffff', fillEnabled: true, opacity: 0.22, stroke: NO_STROKE }),
      shape({ name: 'Haze', shape: 'ellipse', x: 820, y: 640, width: 520, height: 520, fill: '#ffffff', fillEnabled: true, opacity: 0.18, stroke: NO_STROKE }),
      PHOTOS,
      draw('Sparkles', [...burst(190, 190, 45, '#ffffff'), ...burst(890, 230, 34, '#ffffff'), ...burst(170, 690, 30, '#ffffff'), ...burst(900, 640, 40, '#ffffff')]),
      text('title', { text: 'daydream', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.1, color: '#5a3e85', align: 'center', x: S / 2, y: 875, width: 1000 }),
      text('kicker', { text: 'float away for a while', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.04, color: '#7b5ea7', align: 'center', x: S / 2, y: 980, width: 900 }),
    ],
  },
  {
    id: 'mood-nostalgia',
    category: 'mood',
    label: 'Nostalgia',
    description: 'Faded print with an orange date stamp',
    canvas: canvas({ background: solid('#e9dcc5'), grain: { enabled: true, amount: 0.35 }, tint: { enabled: true, color: '#b07d48', amount: 0.25 } }),
    slots: [{ x: 540, y: 420, width: 700, height: 520, rotation: 2, style: { stroke: { color: '#f7f1e3', width: 26 }, shadow: true, adjustments: { saturation: -0.4, contrast: -10 } } }],
    items: [
      PHOTOS,
      text('body', { text: "'98 8 14", name: 'Date stamp', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.04, color: '#ff7b00', align: 'right', x: 745, y: 625, width: 300, rotation: 2 }),
      text('title', { text: 'the good old days', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.068, color: '#4a3728', align: 'center', x: S / 2, y: 860, width: 1000 }),
      text('kicker', { text: 'MEMORY LANE', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.024, color: '#7a6450', letterSpacing: 10, align: 'center', x: S / 2, y: 975, width: 900 }),
    ],
  },
  {
    id: 'mood-focus',
    category: 'mood',
    label: 'Focus',
    description: 'Graph paper calm, mono type',
    canvas: canvas({ background: solid('#f1f1ee') }),
    slots: [{ x: 540, y: 405, width: 450, height: 450, rotation: 0, style: { adjustments: { grayscale: true } } }],
    items: [
      draw('Grid', [...Array.from({ length: 11 }, (_, i) => pen([90 + i * 90, 0, 90 + i * 90, S], '#dcdcd6', 2)), ...Array.from({ length: 11 }, (_, i) => pen([0, 90 + i * 90, S, 90 + i * 90], '#dcdcd6', 2))]),
      PHOTOS,
      text('title', { text: 'focus mode', name: 'Title', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.075, color: '#111111', letterSpacing: 4, align: 'center', x: S / 2, y: 765, width: 1000 }),
      text('kicker', { text: 'no lyrics · 2 hours', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.026, color: '#777777', letterSpacing: 2, align: 'center', x: S / 2, y: 850, width: 900 }),
      shape({ name: 'Dot', shape: 'ellipse', x: 540, y: 965, width: 26, height: 26, fill: '#111111', fillEnabled: true, stroke: NO_STROKE }),
    ],
  },
  {
    id: 'y2k',
    category: 'style',
    label: 'Y2K',
    description: 'Holographic pastels, glossy frame, star sparkles',
    canvas: canvas({ background: { kind: 'gradient', from: '#a8edea', to: '#fed6e3', angle: 45 }, grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 450, width: 560, height: 560, rotation: 0, style: { cornerRadius: 80, stroke: { color: '#ffffff', width: 16 }, shadow: true, adjustments: { saturation: 0.2 } } }],
    items: [
      scatter('Bubbles', 9, 14, (x, y) => outside(540, 450, 380)(x, y) || y > 760, (x, y, r) => dot(x, y, 14 + Math.round(r() * 16), '#ffffff', 0.7)),
      PHOTOS,
      draw('Stars', [...burst(170, 170, 80, '#ffffff'), ...burst(910, 230, 60, '#c77dff'), ...burst(900, 690, 46, '#ffffff'), ...burst(160, 700, 40, '#ff4fa3')]),
      text('title', { text: 'CYBER CRUSH', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.09, color: '#7b2cbf', letterSpacing: 2, align: 'center', x: S / 2, y: 880, width: 1060 }),
      text('kicker', { text: '2000s pop · burned CD', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ff4fa3', letterSpacing: 3, align: 'center', x: S / 2, y: 980, width: 900 }),
    ],
  },
  {
    id: 'swiss',
    category: 'style',
    label: 'Swiss Poster',
    description: 'Red circle, grid, big numerals',
    canvas: canvas({ background: solid('#f2f2f2') }),
    slots: [{ x: 300, y: 520, width: 440, height: 600, rotation: 0, style: { adjustments: { grayscale: true, contrast: 20 } } }],
    items: [
      shape({ name: 'Circle', shape: 'ellipse', x: 760, y: 360, width: 560, height: 560, fill: '#e63027', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      shape({ name: 'Rule', shape: 'line', x: 300, y: 190, width: 440, height: 10, stroke: { width: 3, color: '#111111' } }),
      text('kicker', { text: 'VOL. 01 — 2026', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.022, color: '#e63027', letterSpacing: 4, align: 'left', x: 300, y: 150, width: 440 }),
      text('body', { text: '01', name: 'Numerals', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.26, color: '#111111', letterSpacing: -8, lineHeight: 0.9, align: 'right', x: 820, y: 770, width: 420 }),
      text('title', { text: 'SOUND\nSTUDIES', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.06, color: '#111111', lineHeight: 1, align: 'left', x: 330, y: 950, width: 500 }),
    ],
  },
  {
    id: 'scrapbook',
    category: 'style',
    label: 'Scrapbook',
    description: 'Four taped photos, paper scraps, doodles',
    canvas: canvas({ background: solid('#efe6d8'), grain: { enabled: true, amount: 0.3 } }),
    slots: [
      { x: 300, y: 290, width: 380, height: 300, rotation: -6, style: { stroke: { color: '#ffffff', width: 14 }, shadow: true } },
      { x: 780, y: 300, width: 340, height: 340, rotation: 5, style: { stroke: { color: '#ffffff', width: 14 }, shadow: true } },
      { x: 290, y: 740, width: 340, height: 340, rotation: 4, style: { stroke: { color: '#ffffff', width: 14 }, shadow: true } },
      { x: 770, y: 750, width: 380, height: 300, rotation: -3, style: { stroke: { color: '#ffffff', width: 14 }, shadow: true } },
    ],
    items: [
      shape({ name: 'Scrap', shape: 'rect', x: 330, y: 300, width: 440, height: 360, rotation: 4, fill: '#fcd5ce', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Scrap', shape: 'rect', x: 760, y: 730, width: 440, height: 360, rotation: -7, fill: '#d8e2dc', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      ...[
        [300, 135, -10],
        [780, 125, 8],
        [290, 565, 6],
        [770, 600, -6],
      ].map(([x, y, rotation]) => shape({ name: 'Tape', shape: 'rect', x, y, width: 150, height: 44, rotation, fill: '#f4ecd0', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE })),
      shape({ name: 'Label', shape: 'rect', x: 540, y: 525, width: 500, height: 110, rotation: -3, fill: '#fffaf0', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      text('title', { text: 'our summer', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.06, color: '#3d405b', align: 'center', x: 540, y: 525, width: 480, rotation: -3 }),
      draw('Doodles', [pen(heart(560, 125, 50), '#e07a5f', 7), pen(heart(980, 520, 40), '#e07a5f', 6)]),
      text('kicker', { text: 'a collection of little things', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'normal', fontSizePct: 0.034, color: '#3d405b', align: 'center', x: S / 2, y: 1020, width: 900 }),
    ],
  },
  {
    id: 'riso',
    category: 'style',
    label: 'Risograph',
    description: 'Two-ink overprint, pink and blue',
    canvas: canvas({ background: solid('#f4efe4'), grain: { enabled: true, amount: 0.45 } }),
    slots: [{ x: 500, y: 450, width: 600, height: 600, rotation: 0, style: { adjustments: { grayscale: true, contrast: 30 } } }],
    items: [
      shape({ name: 'Blue circle', shape: 'ellipse', x: 690, y: 560, width: 560, height: 560, fill: '#0078bf', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      shape({ name: 'Pink ink', shape: 'rect', x: 500, y: 450, width: 600, height: 600, fill: '#ff48b0', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      text('kicker', { text: '2-colour edition', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ff48b0', letterSpacing: 2, align: 'left', x: 450, y: 80, width: 700 }),
      text('title', { text: 'PRINT\nCLUB', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.15, color: '#0078bf', lineHeight: 0.92, align: 'left', x: 560, y: 900, width: 920, blendMode: 'multiply' }),
    ],
  },
  {
    id: 'newspaper',
    category: 'style',
    label: 'Newspaper',
    description: 'Masthead, headline, columns of type',
    canvas: canvas({ background: solid('#f3efe6'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 520, width: 1000, height: 540, rotation: 0, style: { adjustments: { grayscale: true, contrast: 15 } } }],
    items: [
      text('title', { text: 'THE DAILY MIX', name: 'Masthead', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.085, color: '#111111', letterSpacing: 2, align: 'center', x: S / 2, y: 105, width: 1040 }),
      shape({ name: 'Rule', shape: 'line', x: S / 2, y: 175, width: 1000, height: 10, stroke: { width: 4, color: '#111111' } }),
      shape({ name: 'Rule', shape: 'line', x: S / 2, y: 225, width: 1000, height: 10, stroke: { width: 2, color: '#111111' } }),
      text('kicker', { text: 'VOL. XII · SUNDAY EDITION · 2026', name: 'Dateline', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.018, color: '#111111', letterSpacing: 3, align: 'center', x: S / 2, y: 200, width: 1000 }),
      PHOTOS,
      text('body', { text: 'EXTRA! NEW SONGS DROP', name: 'Headline', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.06, color: '#111111', align: 'left', x: S / 2, y: 862, width: 1000 }),
      draw(
        'Columns',
        [0, 1].flatMap((col) => Array.from({ length: 5 }, (_, i) => pen([40 + col * 520, 935 + i * 24, (i === 4 ? 340 : 500) + col * 520, 935 + i * 24], '#9a958c', 7))),
      ),
    ],
  },
];

let userTemplates: readonly Template[] = [];

/** The user's saved templates, so slots and lookups work for them like built-in ones. */
export function setUserTemplates(list: readonly Template[]): void {
  userTemplates = list;
}

export function templateById(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id) ?? userTemplates.find((t) => t.id === id);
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
  const t = templateById(id);
  if (t) return t.slots;
  // A deleted saved template (or anything unknown) simply has no slots.
  return LAYOUTS.some((l) => l.id === id) ? layoutSlots(id as LayoutId) : [];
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
  // The user's own drawings stay; a previous template's confetti/snow/sparkles is replaced.
  const drawings = doc.layers.filter((l) => l.type === 'drawing' && !l.decoration);

  // Carry the user's words over: top-most text → title, next → kicker.
  const carried: Partial<Record<TextRole, string>> = {};
  if (texts[0]) carried.title = texts[0].text;
  else if (doc.name && doc.name !== createEmptyProject().name) carried.title = doc.name;
  if (texts[1]) carried.kicker = texts[1].text;
  const used = Math.min(texts.length, (['title', 'kicker'] as const).filter((r) => template.items.some((i) => i.kind === 'text' && i.role === r)).length);
  // Extra text stays (bottom-first) but hidden, like extra photos, so it can't clash with the design.
  const keptTexts = texts.slice(used).reverse().map((l) => ({ ...l, visible: false }));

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
    } else if (item.kind === 'drawing') {
      layers.push({ ...createDrawingLayer(), ...item.props, name: item.name, strokes: item.strokes, decoration: true });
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
