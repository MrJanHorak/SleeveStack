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
  type ImageLayer,
  type Layer,
  type Project,
  type ShapeLayer,
  type TextLayer,
} from '../types/project';
import { FONT_CONDENSED, FONT_HAND, FONT_HEAVY, FONT_MONO, FONT_SANS, FONT_SERIF } from './fonts';
import { layoutSlots, placeInSlot, type LayoutId, type Slot } from './layouts';

export type TemplateId =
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
  | { kind: 'drawing'; name: string; strokes: DrawStroke[] };

export type TemplateCategory = 'bold' | 'music' | 'photo' | 'occasion';

export const TEMPLATE_CATEGORIES: readonly { id: TemplateCategory; label: string }[] = [
  { id: 'photo', label: 'Photo & film' },
  { id: 'bold', label: 'Bold type' },
  { id: 'music', label: 'Music' },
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

const outside = (cx: number, cy: number, r: number) => (x: number, y: number) => Math.hypot(x - cx, y - cy) < r;

const singlePolaroid = polaroid(540, 565, 720, -4);
const trio = [polaroid(285, 300, 430, -7), polaroid(800, 330, 430, 6), polaroid(555, 790, 430, -2)];
const contactFrames: Slot[] = [190, 540, 890].flatMap((y) => [200, 540, 880].map((x) => ({ x, y, width: 300, height: 200, rotation: 0 })));
const CONFETTI = ['#ffffff', '#2ee6d6', '#ffe14d', '#7b5cff'];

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
      layers.push({ ...createDrawingLayer(), name: item.name, strokes: item.strokes, decoration: true });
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
