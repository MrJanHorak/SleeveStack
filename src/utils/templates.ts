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
  type CanvasEffects,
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
  | 'season-spring'
  | 'season-pool'
  | 'season-beach'
  | 'season-autumn'
  | 'season-winter'
  | 'sport-gym'
  | 'sport-run'
  | 'sport-gameday'
  | 'sport-court'
  | 'sport-yoga'
  | 'travel-passport'
  | 'travel-postcard'
  | 'travel-boarding'
  | 'travel-map'
  | 'travel-camping'
  | 'study-desk'
  | 'study-notebook'
  | 'study-chalk'
  | 'study-sticky'
  | 'kids-crayon'
  | 'kids-lullaby'
  | 'kids-dino'
  | 'kids-space'
  | 'kids-rainbow'
  | 'kids-abc'
  | 'kids-ocean'
  | 'podcast-classic'
  | 'podcast-wave'
  | 'podcast-duo'
  | 'podcast-crime'
  | 'podcast-news'
  | 'book-classic'
  | 'book-thriller'
  | 'book-romance'
  | 'book-fantasy'
  | 'diner-50s'
  | 'psych-60s'
  | 'mod-60s'
  | 'groovy-70s'
  | 'disco-70s'
  | 'memphis-80s'
  | 'vhs-80s'
  | 'grunge-90s'
  | 'rave-90s'
  | 'emo-00s'
  | 'burned-cd'
  | 'indie-10s'
  | 'vaporwave'
  | 'rnb'
  | 'soul'
  | 'reggae'
  | 'kpop'
  | 'house'
  | 'folk'
  | 'reggaeton'
  | 'blues'
  | 'alt-rock'
  | 'dnb'
  | 'ambient'
  | 'afrobeats'
  | 'gospel'
  | 'funk'
  | 'trap'
  | 'shoegaze'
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

export type TemplateCategory = 'mine' | 'bold' | 'mood' | 'style' | 'music' | 'genre' | 'decade' | 'photo' | 'occasion' | 'kids' | 'spoken' | 'season' | 'sport' | 'travel' | 'study';

export const TEMPLATE_CATEGORIES: readonly { id: TemplateCategory; label: string }[] = [
  { id: 'photo', label: 'Photo & film' },
  { id: 'bold', label: 'Bold type' },
  { id: 'mood', label: 'Moods' },
  { id: 'style', label: 'Aesthetics' },
  { id: 'music', label: 'Music' },
  { id: 'genre', label: 'Genres' },
  { id: 'decade', label: 'Decades' },
  { id: 'occasion', label: 'Occasions' },
  { id: 'season', label: 'Seasons' },
  { id: 'kids', label: 'Kids' },
  { id: 'spoken', label: 'Podcasts & books' },
  { id: 'sport', label: 'Workout & sports' },
  { id: 'travel', label: 'Travel' },
  { id: 'study', label: 'Study & focus' },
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
const fx = (patch: Partial<CanvasEffects>): CanvasEffects => ({ ...structuredClone(base.effects), ...patch });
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

/** Closed 5-point star outline. */
function star(cx: number, cy: number, r: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  return pts;
}

/** A pressed-flower sprig: a stem from (x, y) at `deg` with paired leaves. */
function sprig(x: number, y: number, len: number, deg: number, color: string): DrawStroke[] {
  const a = (deg * Math.PI) / 180;
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const out: DrawStroke[] = [pen([x, y, x + dx * len, y + dy * len], color, 5)];
  for (let t = 0.25; t < 1; t += 0.18) {
    const px = x + dx * len * t;
    const py = y + dy * len * t;
    const leaf = 34 * (1.1 - t * 0.5);
    for (const side of [-1, 1]) {
      const la = a + side * 0.75;
      out.push(pen([px, py, px + Math.cos(la) * leaf * 0.6 + dx * 6, py + Math.sin(la) * leaf * 0.6 + dy * 6, px + Math.cos(la) * leaf, py + Math.sin(la) * leaf], color, 9));
    }
  }
  return out;
}

/** A cartoon cloud outline `w` px wide, centred on (cx, cy). */
function cloud(cx: number, cy: number, w: number): number[] {
  const r = w / 4;
  const pts = [...arc(cx - r * 1.2, cy, r * 0.8, 180, 300, 10), ...arc(cx, cy - r * 0.35, r * 1.05, 210, 330, 12), ...arc(cx + r * 1.2, cy, r * 0.8, 240, 360, 10)];
  return [...pts, cx + r * 2, cy, cx - r * 2, cy, pts[0], pts[1]];
}

/** A simple fish outline facing left, body radius `size`. */
function fish(x: number, y: number, size: number): number[] {
  const body = arc(x, y, size, 35, 325, 20);
  return [...body, x + size * 1.6, y - size * 0.6, x + size * 1.6, y + size * 0.6, body[0], body[1]];
}

/** Studio microphone on a stand: a rounded capsule plus drawn grille and stand. */
function microphone(cx: number, cy: number, color: string): TemplateItem[] {
  return [
    shape({ name: 'Microphone', shape: 'rect', x: cx, y: cy, width: 110, height: 180, cornerRadius: 55, fill: color, fillEnabled: true, stroke: NO_STROKE }),
    draw('Mic stand', [
      pen([cx - 30, cy - 40, cx + 30, cy - 40], '#ffffff', 5, 0.6),
      pen([cx - 34, cy - 5, cx + 34, cy - 5], '#ffffff', 5, 0.6),
      pen([cx - 30, cy + 30, cx + 30, cy + 30], '#ffffff', 5, 0.6),
      pen(arc(cx, cy + 10, 85, 0, 180, 20), color, 12),
      pen([cx, cy + 95, cx, cy + 180], color, 12),
      pen([cx - 65, cy + 180, cx + 65, cy + 180], color, 14),
    ]),
  ];
}

/** Five round petals and a yellow centre (vector dots). */
function flower(cx: number, cy: number, r: number, color: string): DrawStroke[] {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = ((i * 72 - 90) * Math.PI) / 180;
    return dot(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9, r * 1.2, color);
  });
  return [...petals, dot(cx, cy, r * 0.8, '#ffd166')];
}

/** Six-armed snowflake: three crossing strokes with a small V near each tip. */
function snowflake(cx: number, cy: number, r: number, color: string): DrawStroke[] {
  const out: DrawStroke[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k * 60 * Math.PI) / 180;
    const tx = cx + Math.cos(a) * r;
    const ty = cy + Math.sin(a) * r;
    if (k < 3) out.push(pen([cx - Math.cos(a) * r, cy - Math.sin(a) * r, tx, ty], color, 5));
    const bx = cx + Math.cos(a) * r * 0.62;
    const by = cy + Math.sin(a) * r * 0.62;
    const b = r * 0.3;
    out.push(pen([bx + Math.cos(a + 0.8) * b, by + Math.sin(a + 0.8) * b, bx, by, bx + Math.cos(a - 0.8) * b, by + Math.sin(a - 0.8) * b], color, 4));
  }
  return out;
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
    canvas: canvas({ background: solid('#e9dcc5'), grain: { enabled: true, amount: 0.35 }, tint: { enabled: true, color: '#b07d48', amount: 0.25 }, effects: fx({ leak: { amount: 0.35, color: '#ff8a3d', side: 'left' }, dust: 0.2 }) }),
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
  // ---------------------------------------------------------------- Decades
  {
    id: 'diner-50s',
    category: 'decade',
    label: '50s Diner',
    description: 'Cream and teal, boomerangs, starbursts',
    canvas: canvas({ background: solid('#f3e9d2'), grain: { enabled: true, amount: 0.2 }, effects: fx({ dust: 0.25 }) }),
    slots: [{ x: 540, y: 460, width: 540, height: 540, rotation: 0, style: { cornerRadius: 40, stroke: { color: '#fffaf0', width: 18 }, shadow: true, adjustments: { sepia: 0.25, saturation: -0.1 } } }],
    items: [
      shape({ name: 'Boomerang', shape: 'ellipse', x: 190, y: 170, width: 300, height: 100, rotation: -25, fill: '#3fb8af', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Boomerang', shape: 'ellipse', x: 900, y: 760, width: 260, height: 90, rotation: 30, fill: '#ff8c94', fillEnabled: true, stroke: NO_STROKE }),
      draw('Starbursts', [...burst(930, 150, 70, '#e94f37'), ...burst(140, 760, 50, '#3fb8af'), ...burst(960, 420, 30, '#e94f37')]),
      PHOTOS,
      text('title', { text: 'Rock & Roll', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#e94f37', align: 'center', x: S / 2, y: 875, width: 1040 }),
      text('kicker', { text: 'JUKEBOX FAVOURITES · 1955', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.024, color: '#2a9d8f', letterSpacing: 6, align: 'center', x: S / 2, y: 975, width: 1000 }),
    ],
  },
  {
    id: 'psych-60s',
    category: 'decade',
    label: '60s Psychedelic',
    description: 'Op-art rings in flower-power colours',
    canvas: canvas({ background: solid('#ff7f11'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 450, width: 500, height: 500, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 10 }, adjustments: { hue: 20, saturation: 0.3 } } }],
    items: [
      ...['#ff1b8d', '#ffd400', '#7b2cbf', '#00bbf9', '#ff1b8d', '#ffd400'].map((fill, i) =>
        shape({ name: 'Ring', shape: 'ellipse', x: 540, y: 450, width: 1500 - i * 160, height: 1500 - i * 160, fill, fillEnabled: true, stroke: NO_STROKE }),
      ),
      PHOTOS,
      text('title', { text: 'FAR OUT', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.13, color: '#ffffff', align: 'center', x: S / 2, y: 875, width: 1040, shadow: true }),
      text('kicker', { text: 'flower power · 1967', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.045, color: '#ffffff', align: 'center', x: S / 2, y: 1000, width: 900, shadow: true }),
    ],
  },
  {
    id: 'mod-60s',
    category: 'decade',
    label: '60s Mod',
    description: 'Target roundel, black & white, sharp type',
    canvas: canvas({ background: solid('#f5f1e6'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 700, y: 560, width: 520, height: 520, rotation: 0, style: { stroke: { color: '#111111', width: 10 }, adjustments: { grayscale: true, contrast: 20 } } }],
    items: [
      shape({ name: 'Roundel', shape: 'ellipse', x: 300, y: 320, width: 480, height: 480, fill: '#1d3fbb', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Roundel', shape: 'ellipse', x: 300, y: 320, width: 330, height: 330, fill: '#ffffff', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Roundel', shape: 'ellipse', x: 300, y: 320, width: 180, height: 180, fill: '#d62828', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      text('title', { text: 'MOD', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.16, color: '#111111', align: 'center', x: 245, y: 850, width: 460 }),
      text('kicker', { text: 'NORTHERN SOUL · SKA · BEAT', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.022, color: '#1d3fbb', letterSpacing: 3, align: 'center', x: S / 2, y: 1010, width: 1000 }),
    ],
  },
  {
    id: 'groovy-70s',
    category: 'decade',
    label: '70s Groovy',
    description: 'Stacked rainbow, warm faded photo',
    canvas: canvas({ background: solid('#f4e1c1'), grain: { enabled: true, amount: 0.3 }, effects: fx({ dust: 0.15 }) }),
    slots: [{ x: 690, y: 390, width: 500, height: 500, rotation: 0, style: { cornerRadius: 120, adjustments: { sepia: 0.35, saturation: -0.1 } } }],
    items: [
      draw('Rainbow', ['#8c3b1f', '#d9631e', '#f19a24', '#f5c542'].map((c, i) => pen(arc(0, S, 500 - i * 60, 270, 360, 40), c, 62))),
      PHOTOS,
      text('title', { text: 'Groovy', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.13, color: '#8c3b1f', align: 'center', x: 720, y: 815, width: 680 }),
      text('kicker', { text: 'GOOD TIMES · 1974', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.026, color: '#d9631e', letterSpacing: 6, align: 'center', x: 720, y: 920, width: 680 }),
    ],
  },
  {
    id: 'disco-70s',
    category: 'decade',
    label: 'Disco',
    description: 'Glowing mirror ball, gold and pink',
    canvas: canvas({ background: { kind: 'gradient', from: '#2b0548', to: '#0b0118', angle: 90 }, effects: fx({ vignette: 0.4, leak: { amount: 0.35, color: '#ff3ea5', side: 'top' } }) }),
    slots: [{ x: 540, y: 380, width: 440, height: 440, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#e6e6f0', width: 8 }, adjustments: { glow: 0.5, contrast: 15 } } }],
    items: [
      draw(
        'Light beams',
        Array.from({ length: 12 }, (_, i) => {
          const a = ((i * 30 + 15) * Math.PI) / 180;
          return pen([540 + Math.cos(a) * 260, 380 + Math.sin(a) * 260, 540 + Math.cos(a) * 760, 380 + Math.sin(a) * 760], i % 2 ? '#ff3ea5' : '#f5c542', 10, 0.35);
        }),
      ),
      shape({ name: 'String', shape: 'line', x: 540, y: 80, width: 160, height: 10, rotation: 90, stroke: { width: 4, color: '#d0d0d8' } }),
      PHOTOS,
      draw('Sparkles', [...burst(200, 200, 40, '#f5c542'), ...burst(880, 240, 30, '#ffffff'), ...burst(860, 620, 45, '#f5c542'), ...burst(220, 600, 28, '#ffffff')]),
      text('title', { text: 'DISCO FEVER', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#f5c542', align: 'center', x: S / 2, y: 780, width: 1040, shadow: true }),
      text('kicker', { text: 'saturday night · 1977', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.045, color: '#ff7cc3', align: 'center', x: S / 2, y: 900, width: 900 }),
    ],
  },
  {
    id: 'memphis-80s',
    category: 'decade',
    label: '80s Memphis',
    description: 'Squiggles, triangles, pastel blocks',
    canvas: canvas({ background: solid('#fdf0d5') }),
    slots: [{ x: 560, y: 450, width: 520, height: 520, rotation: -4, style: { stroke: { color: '#111111', width: 12 }, shadow: true, adjustments: { saturation: 0.2 } } }],
    items: [
      shape({ name: 'Circle', shape: 'ellipse', x: 230, y: 230, width: 380, height: 380, fill: '#ff8fab', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Block', shape: 'rect', x: 860, y: 680, width: 320, height: 320, rotation: 18, fill: '#7bdff2', fillEnabled: true, stroke: NO_STROKE }),
      draw('Squiggles', [
        pen(wave(620, 1040, 110, 22, 90), '#111111', 12),
        pen(zigzag(40, 360, 760, 26, 40), '#ffbe0b', 12),
        pen([70, 980, 130, 980, 100, 928, 70, 980], '#111111', 8),
        pen([960, 360, 1030, 360, 995, 300, 960, 360], '#f72585', 8),
        pen(arc(150, 560, 50, 180, 360), '#3a86ff', 10),
      ]),
      scatter('Confetti', 80, 30, (x, y) => (x > 280 && x < 840 && y > 170 && y < 730) || y > 820, (x, y, r, i) => dot(x, y, 10 + Math.round(r() * 8), ['#111111', '#f72585', '#3a86ff', '#ffbe0b'][i % 4])),
      PHOTOS,
      text('title', { text: 'TOTALLY RAD', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.09, color: '#111111', align: 'center', x: S / 2, y: 875, width: 1040 }),
      text('kicker', { text: 'mixtape vol. 1 · 1985', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#f72585', align: 'center', x: S / 2, y: 970, width: 900 }),
    ],
  },
  {
    id: 'vhs-80s',
    category: 'decade',
    label: 'VHS Tape',
    description: 'Scanlines, on-screen display, rainbow stripes',
    canvas: canvas({ background: solid('#101010'), grain: { enabled: true, amount: 0.25 }, effects: fx({ scanlines: 0.6, vignette: 0.4 }) }),
    slots: [{ x: 540, y: 390, width: 1000, height: 620, rotation: 0, style: { adjustments: { blur: 1.5, saturation: 0.25, hue: -8, contrast: 10 } } }],
    items: [
      PHOTOS,
      text('body', { text: '▶ PLAY', name: 'OSD', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.045, color: '#ffffff', align: 'left', x: 260, y: 150, width: 420, shadow: true }),
      text('body', { text: 'SP 0:00:00', name: 'OSD counter', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.032, color: '#ffffff', align: 'right', x: 800, y: 640, width: 420, shadow: true }),
      ...['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'].map((fill, i) =>
        shape({ name: 'Stripe', shape: 'rect', x: S / 2, y: 755 + i * 16, width: S, height: 14, fill, fillEnabled: true, stroke: NO_STROKE }),
      ),
      text('title', { text: 'LATE NIGHT TAPES', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.1, color: '#ffffff', letterSpacing: 2, align: 'center', x: S / 2, y: 920, width: 1040 }),
      text('kicker', { text: 'T-120 · SP · HI-FI STEREO', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.024, color: '#bbbbbb', letterSpacing: 4, align: 'center', x: S / 2, y: 1015, width: 1000 }),
    ],
  },
  {
    id: 'grunge-90s',
    category: 'decade',
    label: '90s Grunge',
    description: 'Photocopied, taped, scribbled on',
    canvas: canvas({ background: solid('#d9d4c7'), grain: { enabled: true, amount: 0.4 }, effects: fx({ dust: 0.7, halftone: 0.35 }) }),
    slots: [{ x: 540, y: 430, width: 780, height: 600, rotation: -2, style: { adjustments: { grayscale: true, contrast: 50, brightness: -0.05 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Tape', shape: 'rect', x: 180, y: 140, width: 180, height: 50, rotation: -30, fill: '#efe6c8', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      shape({ name: 'Tape', shape: 'rect', x: 905, y: 720, width: 180, height: 50, rotation: -25, fill: '#efe6c8', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      draw('Scribble', [pen(zigzag(760, 1000, 115, 18, 22), '#c1121f', 7), pen(arc(150, 700, 60, 0, 330), '#c1121f', 7)]),
      shape({ name: 'Label', shape: 'rect', x: 540, y: 875, width: 800, height: 130, rotation: 1.5, fill: '#111111', fillEnabled: true, stroke: NO_STROKE }),
      text('title', { text: 'TEEN ANGST', name: 'Title', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.085, color: '#f2f0ea', letterSpacing: 4, align: 'center', x: 540, y: 875, width: 780, rotation: 1.5 }),
      text('kicker', { text: 'side A · 1994', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#c1121f', align: 'center', x: 800, y: 1000, width: 440, rotation: -4 }),
    ],
  },
  {
    id: 'rave-90s',
    category: 'decade',
    label: '90s Rave',
    description: 'Acid green flyer, zigzags, all night',
    canvas: canvas({ background: solid('#0d0d0d'), grain: { enabled: true, amount: 0.2 }, effects: fx({ halftone: 0.2 }) }),
    slots: [{ x: 540, y: 480, width: 560, height: 560, rotation: 0, style: { stroke: { color: '#c6ff00', width: 10 }, adjustments: { hue: 90, saturation: 0.5, contrast: 30 } } }],
    items: [
      draw('Zigzags', [pen(zigzag(-20, 1100, 70, 24, 40), '#c6ff00', 10), pen(zigzag(-20, 1100, 1050, 24, 40), '#ff2bd6', 10)]),
      draw('Bursts', [...burst(140, 260, 60, '#ff2bd6'), ...burst(940, 640, 70, '#c6ff00'), ...burst(950, 240, 36, '#ffffff')]),
      PHOTOS,
      text('title', { text: 'ACID HOUSE', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.13, color: '#c6ff00', letterSpacing: 4, align: 'center', x: S / 2, y: 880, width: 1060 }),
      text('kicker', { text: 'DJs · LIVE PA · TILL 6AM', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ff2bd6', letterSpacing: 4, align: 'center', x: S / 2, y: 985, width: 1000 }),
    ],
  },
  {
    id: 'emo-00s',
    category: 'decade',
    label: '2000s Emo',
    description: 'Black and hot pink, stars, scene sparkle',
    canvas: canvas({ background: solid('#0a0a0a'), grain: { enabled: true, amount: 0.3 }, effects: fx({ vignette: 0.5 }) }),
    slots: [{ x: 540, y: 440, width: 560, height: 560, rotation: 3, style: { stroke: { color: '#ff2e88', width: 12 }, adjustments: { grayscale: true, contrast: 30 } } }],
    items: [
      draw('Stars', [
        pen(star(150, 170, 70), '#ff2e88', 8),
        pen(star(930, 230, 50), '#ffffff', 7),
        pen(star(130, 720, 45), '#ffffff', 7),
        pen(star(945, 690, 80), '#ff2e88', 8),
        ...burst(900, 440, 30, '#ffffff'),
        ...burst(200, 470, 24, '#ff2e88'),
      ]),
      PHOTOS,
      text('title', { text: 'xoxo, heartbreak', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.07, color: '#ff2e88', align: 'center', x: S / 2, y: 860, width: 1040 }),
      text('kicker', { text: 'RAWR · MY PLAYLIST 2006', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 965, width: 1000 }),
    ],
  },
  {
    id: 'burned-cd',
    category: 'decade',
    label: 'Burned CD',
    description: 'A marker-labelled CD-R and a taped photo',
    canvas: canvas({ background: solid('#e9edf2'), grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 250, y: 270, width: 380, height: 380, rotation: -8, style: { stroke: { color: '#ffffff', width: 14 }, shadow: true } }],
    items: [
      shape({ name: 'Disc', shape: 'ellipse', x: 640, y: 630, width: 860, height: 860, fill: '#d7dde4', fillEnabled: true, shadow: true, stroke: { width: 4, color: '#b8c0c9' } }),
      draw('Sheen', [pen(arc(640, 630, 330, 200, 250), '#ffd6f0', 40, 0.6), pen(arc(640, 630, 330, 20, 70), '#c8f1ff', 40, 0.6), pen(arc(640, 630, 260, 205, 245), '#fff3c4', 30, 0.6)]),
      shape({ name: 'Hub', shape: 'ellipse', x: 640, y: 630, width: 300, height: 300, fill: '#eef1f4', fillEnabled: true, stroke: { width: 3, color: '#c3cad2' } }),
      shape({ name: 'Hole', shape: 'ellipse', x: 640, y: 630, width: 120, height: 120, fill: '#e9edf2', fillEnabled: true, stroke: { width: 3, color: '#c3cad2' } }),
      PHOTOS,
      shape({ name: 'Tape', shape: 'rect', x: 250, y: 85, width: 150, height: 44, rotation: -8, fill: '#f4ecd0', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      text('title', { text: 'summer mix 03', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.06, color: '#1d3557', align: 'center', x: 640, y: 870, width: 640, rotation: -6 }),
      text('kicker', { text: 'DO NOT SCRATCH!!', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.034, color: '#d62828', align: 'center', x: 660, y: 945, width: 520, rotation: -6 }),
    ],
  },
  {
    id: 'indie-10s',
    category: 'decade',
    label: '2010s Indie',
    description: 'Hazy full-bleed photo, thin triangle',
    canvas: canvas({ background: solid('#f2ede4'), grain: { enabled: true, amount: 0.25 }, effects: fx({ leak: { amount: 0.5, color: '#ff9e5e', side: 'right' } }) }),
    slots: [{ x: 540, y: 540, width: 1080, height: 1080, rotation: 0, style: { adjustments: { glow: 0.4, sepia: 0.2, saturation: -0.2, brightness: 0.05 } } }],
    items: [
      PHOTOS,
      draw('Triangle', [pen([540, 260, 760, 640, 320, 640, 540, 260], '#ffffff', 5)]),
      text('title', { text: 'WILD HEARTS', name: 'Title', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.045, color: '#ffffff', letterSpacing: 20, align: 'center', x: S / 2, y: 820, width: 1000, shadow: true }),
      text('kicker', { text: 'a playlist', name: 'Kicker', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.035, color: '#ffffff', align: 'center', x: S / 2, y: 895, width: 800, shadow: true }),
    ],
  },
  {
    id: 'vaporwave',
    category: 'decade',
    label: 'Vaporwave',
    description: 'Pastel gradient, a retro window, grid floor',
    canvas: canvas({ background: { kind: 'gradient', from: '#ff71ce', to: '#01cdfe', angle: 90 }, effects: fx({ scanlines: 0.3 }) }),
    slots: [{ x: 540, y: 430, width: 460, height: 420, rotation: 0, style: { stroke: { color: '#ffffff', width: 6 }, adjustments: { hue: -30, saturation: 0.2 } } }],
    items: [
      shape({ name: 'Sun', shape: 'ellipse', x: 540, y: 470, width: 620, height: 620, fill: '#fffb96', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      draw('Grid', retroGrid(700, '#ffffff')),
      PHOTOS,
      shape({ name: 'Window bar', shape: 'rect', x: 540, y: 203, width: 460, height: 34, fill: '#c0c0c0', fillEnabled: true, stroke: { width: 3, color: '#ffffff' } }),
      text('body', { text: 'aesthetic.exe', name: 'Window title', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.02, color: '#111111', align: 'left', x: 520, y: 203, width: 400 }),
      text('title', { text: 'V A P O R', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.09, color: '#ffffff', letterSpacing: 6, align: 'center', x: S / 2, y: 820, width: 1040, shadow: true }),
      text('kicker', { text: '夢 · 1995', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.03, color: '#ffffff', letterSpacing: 10, align: 'center', x: S / 2, y: 930, width: 800, shadow: true }),
    ],
  },
  // ---------------------------------------------------------------- More genres
  {
    id: 'rnb',
    category: 'genre',
    label: 'R&B',
    description: 'Satin purple, golden arch, slow jams',
    canvas: canvas({ background: { kind: 'gradient', from: '#3a0d4f', to: '#120318', angle: 135 }, grain: { enabled: true, amount: 0.12 }, effects: fx({ vignette: 0.35 }) }),
    slots: [{ x: 540, y: 470, width: 560, height: 740, rotation: 0, style: { cornerRadius: 280, stroke: { color: '#d4af37', width: 5 }, adjustments: { glow: 0.35, sepia: 0.1 } } }],
    items: [
      PHOTOS,
      text('title', { text: 'after hours', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.09, color: '#f3d9a4', align: 'center', x: S / 2, y: 930, width: 1000 }),
      text('kicker', { text: 'SLOW JAMS · R&B', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#d4af37', letterSpacing: 10, align: 'center', x: S / 2, y: 1025, width: 900 }),
    ],
  },
  {
    id: 'soul',
    category: 'genre',
    label: 'Soul',
    description: 'Warm stripes and a vintage record label feel',
    canvas: canvas({ background: solid('#e8d9b5'), grain: { enabled: true, amount: 0.3 }, effects: fx({ dust: 0.3 }) }),
    slots: [{ x: 540, y: 420, width: 560, height: 560, rotation: 0, style: { adjustments: { sepia: 0.4, contrast: 10 } } }],
    items: [
      ...(
        [
          [60, '#c4581d'],
          [115, '#e89f2c'],
          [170, '#7a2e0e'],
          [910, '#7a2e0e'],
          [965, '#e89f2c'],
          [1020, '#c4581d'],
        ] as const
      ).map(([x, fill]) => shape({ name: 'Stripe', shape: 'rect', x, y: S / 2, width: 40, height: S, fill, fillEnabled: true, stroke: NO_STROKE })),
      PHOTOS,
      text('title', { text: 'Sweet Soul', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.095, color: '#7a2e0e', align: 'center', x: S / 2, y: 840, width: 700 }),
      text('kicker', { text: 'STEREO · 33⅓ RPM', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#c4581d', letterSpacing: 4, align: 'center', x: S / 2, y: 945, width: 700 }),
    ],
  },
  {
    id: 'reggae',
    category: 'genre',
    label: 'Reggae',
    description: 'Red, gold and green bands, round photo',
    canvas: canvas({ background: solid('#121212'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 470, width: 520, height: 520, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#121212', width: 14 } } }],
    items: [
      ...['#d62828', '#fcbf49', '#1b8a3a'].map((fill, i) => shape({ name: 'Band', shape: 'rect', x: S / 2, y: 180 + i * 360, width: S, height: 360, fill, fillEnabled: true, stroke: NO_STROKE })),
      PHOTOS,
      text('title', { text: 'IRIE VIBES', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.1, color: '#ffffff', align: 'center', x: S / 2, y: 880, width: 1040, shadow: true }),
      text('kicker', { text: 'roots · dub · rocksteady', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#ffffff', align: 'center', x: S / 2, y: 990, width: 900, shadow: true }),
    ],
  },
  {
    id: 'kpop',
    category: 'genre',
    label: 'K-pop',
    description: 'Candy gradient, photocard frame, stickers',
    canvas: canvas({ background: { kind: 'gradient', from: '#ff9ad5', to: '#9ad0ff', angle: 45 } }),
    slots: [{ x: 540, y: 450, width: 500, height: 640, rotation: 0, style: { cornerRadius: 40, stroke: { color: '#ffffff', width: 14 }, shadow: true, adjustments: { glow: 0.2, brightness: 0.05 } } }],
    items: [
      PHOTOS,
      draw('Stickers', [pen(heart(860, 170, 90), '#ff2d95', 10), pen(heart(200, 700, 70), '#ffffff', 9), pen(star(190, 200, 55), '#ffffff', 8), ...burst(880, 620, 40, '#ffffff'), ...burst(150, 430, 26, '#ff2d95')]),
      text('body', { text: '사랑해', name: 'Sticker text', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.04, color: '#ff2d95', align: 'center', x: 870, y: 400, width: 260, rotation: 10 }),
      text('title', { text: 'BIAS LIST', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#ffffff', align: 'center', x: S / 2, y: 885, width: 1040, shadow: true }),
      text('kicker', { text: 'comeback season ♡', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#7b2cbf', align: 'center', x: S / 2, y: 990, width: 900 }),
    ],
  },
  {
    id: 'house',
    category: 'genre',
    label: 'House / EDM',
    description: 'Neon equalizer under a glowing photo',
    canvas: canvas({ background: solid('#05010f'), effects: fx({ vignette: 0.3 }) }),
    slots: [{ x: 540, y: 340, width: 500, height: 500, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#00f5ff', width: 8 }, adjustments: { glow: 0.4, contrast: 15 } } }],
    items: [
      draw(
        'Equalizer',
        Array.from({ length: 19 }, (_, i) => {
          const h = 40 + Math.abs(Math.sin(i * 1.7) * 120) + (i % 3) * 12;
          return pen([42 + i * 55, 1030, 42 + i * 55, 1030 - h], i % 2 ? '#ff2bd6' : '#00f5ff', 30);
        }),
      ),
      PHOTOS,
      text('title', { text: 'PEAK TIME', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.11, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 685, width: 1040, shadow: true }),
      text('kicker', { text: 'house · techno · til sunrise', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ff2bd6', letterSpacing: 3, align: 'center', x: S / 2, y: 780, width: 1000 }),
    ],
  },
  {
    id: 'folk',
    category: 'genre',
    label: 'Indie Folk',
    description: 'Paper, pressed-flower sprigs, soft serif',
    canvas: canvas({ background: solid('#efe8d8'), grain: { enabled: true, amount: 0.3 }, effects: fx({ leak: { amount: 0.2, color: '#ffb86b', side: 'left' } }) }),
    slots: [{ x: 540, y: 420, width: 580, height: 580, rotation: 0, style: { adjustments: { sepia: 0.2, saturation: -0.2 } } }],
    items: [
      PHOTOS,
      draw('Sprigs', [...sprig(120, 1030, 260, -70, '#5f6f52'), ...sprig(960, 1030, 230, -110, '#5f6f52'), ...sprig(930, 110, 160, 120, '#8a9a5b')]),
      text('title', { text: 'campfire songs', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.08, color: '#3d4a3d', align: 'center', x: S / 2, y: 840, width: 1000 }),
      text('kicker', { text: 'ACOUSTIC · FOLK · AMERICANA', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#7a6a53', letterSpacing: 6, align: 'center', x: S / 2, y: 935, width: 900 }),
    ],
  },
  {
    id: 'reggaeton',
    category: 'genre',
    label: 'Reggaeton',
    description: 'Hot pink to orange, tilted photo, big type',
    canvas: canvas({ background: { kind: 'gradient', from: '#ff006e', to: '#ffbe0b', angle: 90 }, grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 560, y: 440, width: 620, height: 620, rotation: 6, style: { stroke: { color: '#111111', width: 14 }, adjustments: { contrast: 20, saturation: 0.2 } } }],
    items: [
      PHOTOS,
      draw('Sparks', [...burst(150, 170, 60, '#ffffff'), ...burst(950, 760, 50, '#ffffff')]),
      text('title', { text: 'FUEGO', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.16, color: '#111111', align: 'center', x: S / 2, y: 880, width: 1040, rotation: -4 }),
      text('kicker', { text: 'REGGAETÓN · DEMBOW · LATIN', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ffffff', letterSpacing: 3, align: 'center', x: S / 2, y: 1010, width: 1000 }),
    ],
  },
  {
    id: 'blues',
    category: 'genre',
    label: 'Blues',
    description: 'Midnight blue wash over black & white',
    canvas: canvas({ background: solid('#0b2545'), grain: { enabled: true, amount: 0.25 }, effects: fx({ vignette: 0.4, dust: 0.2 }) }),
    slots: [{ x: 540, y: 410, width: 700, height: 680, rotation: 0, style: { adjustments: { grayscale: true, contrast: 20 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Blue wash', shape: 'rect', x: 540, y: 410, width: 700, height: 680, fill: '#3e7cb1', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      text('title', { text: 'Midnight Blues', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.085, color: '#e0ecf7', align: 'center', x: S / 2, y: 875, width: 1000 }),
      text('kicker', { text: 'DELTA · CHICAGO · ELECTRIC', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#8db3d9', letterSpacing: 8, align: 'center', x: S / 2, y: 975, width: 1000 }),
    ],
  },
  {
    id: 'alt-rock',
    category: 'genre',
    label: 'Alt Rock',
    description: 'Gritty photo over a red block',
    canvas: canvas({ background: solid('#1a1a1a'), grain: { enabled: true, amount: 0.3 }, effects: fx({ halftone: 0.25 }) }),
    slots: [{ x: 540, y: 380, width: 1080, height: 760, rotation: 0, style: { adjustments: { grayscale: true, contrast: 40 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Red block', shape: 'rect', x: S / 2, y: 920, width: S, height: 320, fill: '#e63946', fillEnabled: true, stroke: NO_STROKE }),
      text('title', { text: 'LOUD QUIET LOUD', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.1, color: '#111111', letterSpacing: 2, align: 'center', x: S / 2, y: 885, width: 1040 }),
      text('kicker', { text: 'ALT · INDIE ROCK · 90s–NOW', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#111111', letterSpacing: 4, align: 'center', x: S / 2, y: 990, width: 1000 }),
    ],
  },
  {
    id: 'dnb',
    category: 'genre',
    label: 'Drum & Bass',
    description: 'Toxic green, speed lines, 174 BPM',
    canvas: canvas({ background: solid('#0a0f0d'), effects: fx({ scanlines: 0.25 }) }),
    slots: [{ x: 560, y: 420, width: 620, height: 620, rotation: 0, style: { adjustments: { grayscale: true, contrast: 40 } } }],
    items: [
      draw('Speed lines', Array.from({ length: 14 }, (_, i) => pen([20, 140 + i * 42, 120 + ((i * 53) % 190), 140 + i * 42], '#39ff14', 6, 0.8))),
      PHOTOS,
      shape({ name: 'Green wash', shape: 'rect', x: 560, y: 420, width: 620, height: 620, fill: '#39ff14', fillEnabled: true, blendMode: 'multiply', stroke: NO_STROKE }),
      text('title', { text: '174 BPM', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.14, color: '#39ff14', align: 'center', x: S / 2, y: 870, width: 1040 }),
      text('kicker', { text: 'jungle · liquid · neuro', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 985, width: 1000 }),
    ],
  },
  {
    id: 'ambient',
    category: 'genre',
    label: 'Ambient',
    description: 'Misty rings around a soft-focus circle',
    canvas: canvas({ background: { kind: 'gradient', from: '#cfd9df', to: '#e2ebf0', angle: 90 }, grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 440, width: 380, height: 380, rotation: 0, style: { cornerRadius: 'circle', adjustments: { blur: 3, glow: 0.3, saturation: -0.3 } } }],
    items: [
      draw('Rings', [260, 330, 400].map((r, i) => pen(arc(540, 440, r, 0, 360, 72), '#ffffff', 4, 0.7 - i * 0.15))),
      PHOTOS,
      text('title', { text: 'drift', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.08, color: '#5c6b77', letterSpacing: 10, align: 'center', x: S / 2, y: 900, width: 900 }),
      text('kicker', { text: 'AMBIENT · DRONE · SLEEP', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.02, color: '#8a99a6', letterSpacing: 10, align: 'center', x: S / 2, y: 985, width: 900 }),
    ],
  },
  {
    id: 'afrobeats',
    category: 'genre',
    label: 'Afrobeats',
    description: 'Sunset orange with woven zigzag borders',
    canvas: canvas({ background: solid('#ff7b00'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 470, width: 560, height: 560, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffd60a', width: 14 }, adjustments: { saturation: 0.2 } } }],
    items: [
      draw('Woven borders', [pen(zigzag(-20, 1100, 55, 22, 40), '#1b1b1b', 14), pen(zigzag(-20, 1100, 105, 22, 40), '#008751', 14), pen(zigzag(-20, 1100, 1040, 22, 40), '#1b1b1b', 14)]),
      PHOTOS,
      text('title', { text: 'AFRO VIBES', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.1, color: '#1b1b1b', align: 'center', x: S / 2, y: 860, width: 1040 }),
      text('kicker', { text: 'afrobeats · amapiano · highlife', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#ffffff', letterSpacing: 2, align: 'center', x: S / 2, y: 960, width: 1000 }),
    ],
  },
  {
    id: 'gospel',
    category: 'genre',
    label: 'Gospel',
    description: 'Golden light rays through an arched window',
    canvas: canvas({ background: { kind: 'gradient', from: '#fff4d6', to: '#f6c56b', angle: 90 }, effects: fx({ leak: { amount: 0.3, color: '#ffd27f', side: 'top' } }) }),
    slots: [{ x: 540, y: 500, width: 520, height: 660, rotation: 0, style: { cornerRadius: 260, stroke: { color: '#ffffff', width: 10 }, adjustments: { glow: 0.3 } } }],
    items: [
      draw(
        'Rays',
        Array.from({ length: 11 }, (_, i) => {
          const a = ((20 + i * 14) * Math.PI) / 180;
          return pen([540, -40, 540 + Math.cos(a) * 1300, -40 + Math.sin(a) * 1300], '#ffffff', 34, 0.35);
        }),
      ),
      PHOTOS,
      text('kicker', { text: 'CHOIR · GOSPEL · PRAISE', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.022, color: '#8a5a00', letterSpacing: 8, align: 'center', x: S / 2, y: 95, width: 900 }),
      text('title', { text: 'Sunday Praise', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.08, color: '#6b3e00', align: 'center', x: S / 2, y: 935, width: 1000 }),
    ],
  },
  {
    id: 'funk',
    category: 'genre',
    label: 'Funk',
    description: 'Purple with bouncing orange and pink waves',
    canvas: canvas({ background: solid('#3d0066'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 430, width: 540, height: 540, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffbe0b', width: 12 } } }],
    items: [
      draw('Waves', [pen(wave(-20, 1100, 260, 40, 360), '#fb5607', 50), pen(wave(-20, 1100, 340, 40, 360), '#ff006e', 50), pen(wave(-20, 1100, 420, 40, 360), '#ffbe0b', 50)]),
      PHOTOS,
      text('title', { text: 'GET FUNKY', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.11, color: '#ffbe0b', align: 'center', x: S / 2, y: 870, width: 1040, shadow: true }),
      text('kicker', { text: 'bass · brass · groove', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.045, color: '#ff7cab', align: 'center', x: S / 2, y: 980, width: 900 }),
    ],
  },
  {
    id: 'trap',
    category: 'genre',
    label: 'Trap',
    description: 'Dark, moody photo and heavy chrome type',
    canvas: canvas({ background: solid('#0b0b0b'), grain: { enabled: true, amount: 0.3 }, effects: fx({ vignette: 0.5 }) }),
    slots: [{ x: 540, y: 420, width: 760, height: 760, rotation: 0, style: { adjustments: { grayscale: true, contrast: 30, brightness: -0.1 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Purple wash', shape: 'rect', x: 540, y: 420, width: 760, height: 760, fill: '#7209b7', fillEnabled: true, blendMode: 'multiply', opacity: 0.6, stroke: NO_STROKE }),
      text('title', { text: 'NO CAP', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.14, color: '#e5e5e5', letterSpacing: -2, align: 'center', x: S / 2, y: 895, width: 1040, shadow: true }),
      text('kicker', { text: 'trap · drill · 808s', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#c77dff', letterSpacing: 4, align: 'center', x: S / 2, y: 1010, width: 1000 }),
    ],
  },
  {
    id: 'shoegaze',
    category: 'genre',
    label: 'Shoegaze',
    description: 'Blurred, glowing, pink-washed full bleed',
    canvas: canvas({ background: solid('#ffb3c6'), grain: { enabled: true, amount: 0.35 }, effects: fx({ leak: { amount: 0.4, color: '#ff5d8f', side: 'left' } }) }),
    slots: [{ x: 540, y: 540, width: 1080, height: 1080, rotation: 0, style: { adjustments: { blur: 8, glow: 0.6, hue: -20, saturation: -0.1 } } }],
    items: [
      PHOTOS,
      text('title', { text: 'wall of sound', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.075, color: '#ffffff', align: 'center', x: S / 2, y: 520, width: 1000, shadow: true }),
      text('kicker', { text: 'SHOEGAZE · DREAM POP', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#ffffff', letterSpacing: 10, align: 'center', x: S / 2, y: 610, width: 900, shadow: true }),
    ],
  },
  // ---------------------------------------------------------------- Kids
  {
    id: 'kids-crayon',
    category: 'kids',
    label: 'Crayon Doodles',
    description: 'Crayon sun, clouds and grass on white paper',
    canvas: canvas({ background: solid('#fffdf5'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 500, width: 540, height: 540, rotation: -3, style: { cornerRadius: 60, stroke: { color: '#ff595e', width: 16 } } }],
    items: [
      draw('Crayon sun', [
        pen(arc(150, 150, 70, 0, 360, 36), '#ffca3a', 14),
        ...Array.from({ length: 8 }, (_, i) => {
          const a = (i * 45 * Math.PI) / 180;
          return pen([150 + Math.cos(a) * 92, 150 + Math.sin(a) * 92, 150 + Math.cos(a) * 128, 150 + Math.sin(a) * 128], '#ffca3a', 10);
        }),
      ]),
      draw('Clouds', [pen(cloud(860, 160, 220), '#8ecae6', 10), pen(cloud(930, 420, 140), '#8ecae6', 8)]),
      draw('Grass', [pen(zigzag(-20, 1100, 1055, 18, 24), '#8ac926', 10)]),
      PHOTOS,
      text('title', { text: 'sing-along songs', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.07, color: '#1982c4', align: 'center', x: S / 2, y: 860, width: 1040 }),
      text('kicker', { text: 'for little ears \u266a', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#ff595e', align: 'center', x: S / 2, y: 960, width: 900 }),
    ],
  },
  {
    id: 'kids-lullaby',
    category: 'kids',
    label: 'Lullaby',
    description: 'Crescent moon, stars and a cloud bank',
    canvas: canvas({ background: { kind: 'gradient', from: '#1d2b53', to: '#3d5a99', angle: 90 }, grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 460, y: 500, width: 460, height: 460, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 10 }, adjustments: { glow: 0.3, saturation: -0.15 } } }],
    items: [
      shape({ name: 'Moon', shape: 'ellipse', x: 840, y: 210, width: 230, height: 230, fill: '#fff3b0', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Moon shadow', shape: 'ellipse', x: 905, y: 170, width: 210, height: 210, fill: '#21305c', fillEnabled: true, stroke: NO_STROKE }),
      draw('Stars', [pen(star(180, 160, 34), '#fff3b0', 6), pen(star(620, 110, 24), '#fff3b0', 5), pen(star(960, 520, 28), '#fff3b0', 5), dot(330, 90, 10, '#ffffff'), dot(720, 260, 8, '#ffffff'), dot(120, 420, 9, '#ffffff'), dot(980, 360, 8, '#ffffff')]),
      PHOTOS,
      shape({ name: 'Cloud', shape: 'ellipse', x: 190, y: 890, width: 440, height: 170, fill: '#ffffff', fillEnabled: true, opacity: 0.95, stroke: NO_STROKE }),
      shape({ name: 'Cloud', shape: 'ellipse', x: 890, y: 890, width: 460, height: 170, fill: '#ffffff', fillEnabled: true, opacity: 0.95, stroke: NO_STROKE }),
      shape({ name: 'Cloud', shape: 'ellipse', x: 540, y: 930, width: 640, height: 200, fill: '#ffffff', fillEnabled: true, stroke: NO_STROKE }),
      text('title', { text: 'sleepy time', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.08, color: '#3d5a99', align: 'center', x: S / 2, y: 905, width: 800 }),
      text('kicker', { text: 'lullabies & bedtime songs', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.032, color: '#3d5a99', align: 'center', x: S / 2, y: 985, width: 700 }),
    ],
  },
  {
    id: 'kids-dino',
    category: 'kids',
    label: 'Dino Stomp',
    description: 'Spiky green with giant footprints',
    canvas: canvas({ background: solid('#b5e48c'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 470, width: 540, height: 540, rotation: 0, style: { cornerRadius: 50, stroke: { color: '#ffffff', width: 14 }, shadow: true } }],
    items: [
      draw('Spikes', [pen(zigzag(-20, 1100, 80, 40, 70), '#52b69a', 22)]),
      draw(
        'Footprints',
        (
          [
            [150, 330],
            [230, 560],
            [140, 780],
            [935, 300],
            [860, 560],
            [950, 790],
          ] as const
        ).flatMap(([x, y]) => [dot(x, y, 50, '#52b69a', 0.6), dot(x - 24, y - 38, 20, '#52b69a', 0.6), dot(x, y - 46, 20, '#52b69a', 0.6), dot(x + 24, y - 38, 20, '#52b69a', 0.6)]),
      ),
      PHOTOS,
      text('title', { text: 'DINO STOMP', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.11, color: '#1e6091', align: 'center', x: S / 2, y: 870, width: 1040 }),
      text('kicker', { text: 'roar-some songs for kids', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#184e77', align: 'center', x: S / 2, y: 975, width: 900 }),
    ],
  },
  {
    id: 'kids-space',
    category: 'kids',
    label: 'Blast Off',
    description: 'A porthole photo among planets and stars',
    canvas: canvas({ background: { kind: 'gradient', from: '#0b1d51', to: '#2a0a4a', angle: 135 } }),
    slots: [{ x: 520, y: 450, width: 520, height: 520, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#c0c7d1', width: 30 }, shadow: true } }],
    items: [
      scatter('Stars', 404, 60, (x, y) => Math.hypot(x - 520, y - 450) < 300 || y > 800, (x, y, r) => dot(x, y, 4 + Math.round(r() * 7), '#ffffff', 0.6 + r() * 0.4)),
      shape({ name: 'Planet', shape: 'ellipse', x: 910, y: 170, width: 210, height: 210, fill: '#ff9f1c', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Planet ring', shape: 'ellipse', x: 910, y: 170, width: 340, height: 80, rotation: -20, fillEnabled: false, stroke: { width: 10, color: '#ffd166' } }),
      shape({ name: 'Moon', shape: 'ellipse', x: 150, y: 760, width: 110, height: 110, fill: '#2ec4b6', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      draw('Bolts', Array.from({ length: 8 }, (_, i) => dot(520 + Math.cos((i * Math.PI) / 4) * 245, 450 + Math.sin((i * Math.PI) / 4) * 245, 14, '#8d99ae'))),
      text('title', { text: 'BLAST OFF!', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.11, color: '#ffd166', align: 'center', x: S / 2, y: 860, width: 1040 }),
      text('kicker', { text: 'space songs for little astronauts', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.024, color: '#ffffff', letterSpacing: 2, align: 'center', x: S / 2, y: 965, width: 1000 }),
    ],
  },
  {
    id: 'kids-rainbow',
    category: 'kids',
    label: 'Rainbow Fun',
    description: 'A big rainbow over a round photo',
    canvas: canvas({ background: solid('#e0f7ff') }),
    slots: [{ x: 540, y: 560, width: 400, height: 400, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 12 }, shadow: true } }],
    items: [
      draw('Rainbow', ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#1982c4', '#6a4c93'].map((c, i) => pen(arc(540, 620, 470 - i * 40, 180, 360, 48), c, 42))),
      shape({ name: 'Cloud', shape: 'ellipse', x: 110, y: 640, width: 260, height: 120, fill: '#ffffff', fillEnabled: true, stroke: NO_STROKE }),
      shape({ name: 'Cloud', shape: 'ellipse', x: 970, y: 640, width: 260, height: 120, fill: '#ffffff', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      text('title', { text: 'rainbow songs', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.09, color: '#ff595e', align: 'center', x: S / 2, y: 860, width: 1040 }),
      text('kicker', { text: 'happy music for happy kids', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#1982c4', align: 'center', x: S / 2, y: 960, width: 900 }),
    ],
  },
  {
    id: 'kids-abc',
    category: 'kids',
    label: 'ABC Blocks',
    description: 'Wooden letter blocks under your photo',
    canvas: canvas({ background: solid('#fff1e6'), grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 370, width: 640, height: 480, rotation: 0, style: { cornerRadius: 30, stroke: { color: '#ffffff', width: 12 }, shadow: true } }],
    items: [
      PHOTOS,
      ...(
        [
          [330, 'A', '#ff595e', -6],
          [540, 'B', '#ffca3a', 3],
          [750, 'C', '#1982c4', -2],
        ] as const
      ).flatMap(([x, letter, fill, rotation]) => [
        shape({ name: `${letter} block`, shape: 'rect', x, y: 760, width: 170, height: 170, rotation, cornerRadius: 18, fill, fillEnabled: true, shadow: true, stroke: NO_STROKE }),
        text('body', { text: letter, name: `Letter ${letter}`, fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.11, color: '#ffffff', align: 'center', x, y: 760, width: 170, rotation }),
      ]),
      text('title', { text: 'Learn & Sing', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.065, color: '#6a4c93', align: 'center', x: S / 2, y: 940, width: 1000 }),
      text('kicker', { text: 'SONGS FOR GROWING MINDS', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.022, color: '#8a6a4f', letterSpacing: 6, align: 'center', x: S / 2, y: 1025, width: 900 }),
    ],
  },
  {
    id: 'kids-ocean',
    category: 'kids',
    label: 'Under the Sea',
    description: 'Bubbles, little fish and waves',
    canvas: canvas({ background: { kind: 'gradient', from: '#4cc9f0', to: '#1d3557', angle: 90 } }),
    slots: [{ x: 540, y: 470, width: 500, height: 500, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 12 } } }],
    items: [
      draw('Waves', [pen(wave(-20, 1100, 60, 16, 180), '#ffffff', 8, 0.8), pen(wave(-20, 1100, 100, 12, 140), '#ffffff', 6, 0.5)]),
      scatter('Bubbles', 77, 22, (x, y) => Math.hypot(x - 540, y - 470) < 290 || y > 790 || y < 150, (x, y, r) => pen(arc(x, y, 8 + r() * 18, 0, 360, 20), '#ffffff', 4, 0.7)),
      draw('Fish', [pen(fish(170, 300, 46), '#ffd166', 9), pen(fish(900, 640, 56), '#ff8fab', 9), pen(fish(880, 230, 34), '#90e0ef', 8)]),
      PHOTOS,
      text('title', { text: 'Splash Songs', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.1, color: '#ffffff', align: 'center', x: S / 2, y: 860, width: 1040, shadow: true }),
      text('kicker', { text: 'sea shanties & bath-time bops', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#ffd166', align: 'center', x: S / 2, y: 965, width: 900 }),
    ],
  },
  // ---------------------------------------------------------------- Podcasts & audiobooks
  {
    id: 'podcast-classic',
    category: 'spoken',
    label: 'Podcast Show',
    description: 'Bold colour, round host photo, a microphone',
    canvas: canvas({ background: solid('#ff5a36'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 620, y: 520, width: 580, height: 580, rotation: 0, style: { cornerRadius: 'circle', adjustments: { contrast: 10 } } }],
    items: [
      PHOTOS,
      ...microphone(175, 680, '#111111'),
      text('title', { text: 'THE BIG TALK', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.1, color: '#111111', align: 'center', x: S / 2, y: 120, width: 1040 }),
      text('kicker', { text: 'EPISODE 01 \u00b7 NEW EVERY MONDAY', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#111111', letterSpacing: 3, align: 'center', x: S / 2, y: 1005, width: 1000 }),
    ],
  },
  {
    id: 'podcast-wave',
    category: 'spoken',
    label: 'Waveform',
    description: 'Dark, techy, a big audio waveform',
    canvas: canvas({ background: solid('#0f172a'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 330, width: 360, height: 360, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#38bdf8', width: 6 } } }],
    items: [
      draw(
        'Waveform',
        Array.from({ length: 40 }, (_, i) => {
          const h = 16 + Math.abs(Math.sin(i * 0.7) * Math.cos(i * 0.23)) * 130;
          return pen([40 + i * 25.6, 760 - h, 40 + i * 25.6, 760 + h], i > 12 && i < 27 ? '#38bdf8' : '#1e6f9f', 12);
        }),
      ),
      PHOTOS,
      text('kicker', { text: 'PODCAST \u00b7 SEASON 2', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.022, color: '#38bdf8', letterSpacing: 6, align: 'center', x: S / 2, y: 80, width: 900 }),
      text('title', { text: 'deep dive', name: 'Title', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.07, color: '#ffffff', align: 'center', x: S / 2, y: 990, width: 1000 }),
    ],
  },
  {
    id: 'podcast-duo',
    category: 'spoken',
    label: 'Two Hosts',
    description: 'Two round photos and a big ampersand',
    canvas: canvas({ background: solid('#fde68a'), grain: { enabled: true, amount: 0.1 } }),
    slots: [
      { x: 290, y: 440, width: 400, height: 400, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#111111', width: 10 } } },
      { x: 790, y: 440, width: 400, height: 400, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#111111', width: 10 } } },
    ],
    items: [
      text('kicker', { text: 'EP. 42', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#111111', letterSpacing: 4, align: 'center', x: S / 2, y: 110, width: 400 }),
      PHOTOS,
      text('body', { text: '&', name: 'Ampersand', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.14, color: '#ef4444', align: 'center', x: 540, y: 450, width: 200, shadow: true }),
      text('title', { text: 'OFF THE RECORD', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.085, color: '#111111', align: 'center', x: S / 2, y: 790, width: 1040 }),
      text('body', { text: 'a conversation podcast', name: 'Tagline', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#ef4444', align: 'center', x: S / 2, y: 895, width: 900 }),
    ],
  },
  {
    id: 'podcast-crime',
    category: 'spoken',
    label: 'True Crime',
    description: 'Case-file photo, red tape, typewriter type',
    canvas: canvas({ background: solid('#0d0d0d'), grain: { enabled: true, amount: 0.35 }, effects: fx({ vignette: 0.5, dust: 0.3 }) }),
    slots: [{ x: 540, y: 410, width: 700, height: 520, rotation: -2, style: { adjustments: { grayscale: true, contrast: 40, brightness: -0.1 } } }],
    items: [
      PHOTOS,
      shape({ name: 'Tape', shape: 'rect', x: 540, y: 690, width: 1240, height: 70, rotation: -6, fill: '#d00000', fillEnabled: true, stroke: NO_STROKE }),
      text('body', { text: 'CASE FILE \u00b7 CASE FILE \u00b7 CASE FILE \u00b7 CASE FILE', name: 'Tape text', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#111111', letterSpacing: 4, align: 'center', x: 540, y: 690, width: 1240, rotation: -6 }),
      text('title', { text: 'COLD CASE', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.13, color: '#f1f1f1', letterSpacing: 4, align: 'center', x: S / 2, y: 880, width: 1040 }),
      text('kicker', { text: 'a true crime podcast \u00b7 CASE #014', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.024, color: '#e5383b', letterSpacing: 3, align: 'center', x: S / 2, y: 990, width: 1000 }),
    ],
  },
  {
    id: 'podcast-news',
    category: 'spoken',
    label: 'Daily Brief',
    description: 'Clean news look with a banner and rule',
    canvas: canvas({ background: solid('#f8fafc') }),
    slots: [{ x: 540, y: 450, width: 1000, height: 500, rotation: 0, style: { adjustments: { saturation: -0.1 } } }],
    items: [
      shape({ name: 'Banner', shape: 'rect', x: S / 2, y: 80, width: S, height: 160, fill: '#1e3a8a', fillEnabled: true, stroke: NO_STROKE }),
      text('kicker', { text: 'THE MORNING', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.032, color: '#ffffff', letterSpacing: 12, align: 'center', x: S / 2, y: 85, width: 1000 }),
      PHOTOS,
      text('title', { text: 'Daily Brief', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.1, color: '#0f172a', align: 'center', x: S / 2, y: 820, width: 1040 }),
      shape({ name: 'Rule', shape: 'line', x: S / 2, y: 905, width: 600, height: 10, stroke: { width: 4, color: '#1e3a8a' } }),
      text('body', { text: 'NEWS \u00b7 15 MIN \u00b7 EVERY WEEKDAY', name: 'Details', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.024, color: '#64748b', letterSpacing: 3, align: 'center', x: S / 2, y: 960, width: 1000 }),
    ],
  },
  {
    id: 'book-classic',
    category: 'spoken',
    label: 'Classic Novel',
    description: 'Cloth-bound book cover with gold frames',
    canvas: canvas({ background: solid('#7b2d26'), grain: { enabled: true, amount: 0.35 }, effects: fx({ vignette: 0.3 }) }),
    slots: [{ x: 540, y: 530, width: 380, height: 480, rotation: 0, style: { cornerRadius: 190, stroke: { color: '#d4af37', width: 6 }, adjustments: { sepia: 0.5 } } }],
    items: [
      shape({ name: 'Gold frame', shape: 'rect', x: S / 2, y: S / 2, width: 980, height: 980, fillEnabled: false, stroke: { width: 6, color: '#d4af37' } }),
      shape({ name: 'Gold frame', shape: 'rect', x: S / 2, y: S / 2, width: 940, height: 940, fillEnabled: false, stroke: { width: 2, color: '#d4af37' } }),
      text('title', { text: 'The Long Way Home', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.065, color: '#f3e3b5', align: 'center', x: S / 2, y: 175, width: 820 }),
      text('kicker', { text: 'A NOVEL', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#d4af37', letterSpacing: 14, align: 'center', x: S / 2, y: 255, width: 600 }),
      PHOTOS,
      draw('Ornament', [pen([400, 840, 500, 840], '#d4af37', 3), pen([580, 840, 680, 840], '#d4af37', 3), pen([540, 822, 558, 840, 540, 858, 522, 840, 540, 822], '#d4af37', 4)]),
      text('body', { text: 'E. M. WRIGHT', name: 'Author', fontFamily: FONT_SERIF, fontStyle: 'normal', fontSizePct: 0.034, color: '#f3e3b5', letterSpacing: 8, align: 'center', x: S / 2, y: 910, width: 800 }),
    ],
  },
  {
    id: 'book-thriller',
    category: 'spoken',
    label: 'Thriller',
    description: 'Dark full-bleed photo, huge condensed title',
    canvas: canvas({ background: solid('#000000'), grain: { enabled: true, amount: 0.3 }, effects: fx({ vignette: 0.6 }) }),
    slots: [{ x: 540, y: 540, width: 1080, height: 1080, rotation: 0, style: { adjustments: { grayscale: true, contrast: 30, brightness: -0.2 } } }],
    items: [
      PHOTOS,
      text('kicker', { text: 'THE NEW THRILLER', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.024, color: '#e63946', letterSpacing: 10, align: 'center', x: S / 2, y: 110, width: 900 }),
      text('title', { text: 'NO WAY OUT', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.17, color: '#ffffff', letterSpacing: 2, align: 'center', x: S / 2, y: 740, width: 1040, shadow: true }),
      shape({ name: 'Rule', shape: 'line', x: S / 2, y: 855, width: 300, height: 10, stroke: { width: 6, color: '#e63946' } }),
      text('body', { text: 'J. R. BLACKWOOD', name: 'Author', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.04, color: '#ffffff', letterSpacing: 12, align: 'center', x: S / 2, y: 950, width: 1000, shadow: true }),
    ],
  },
  {
    id: 'book-romance',
    category: 'spoken',
    label: 'Romance',
    description: 'Blush pink, glowing arch, script title',
    canvas: canvas({ background: { kind: 'gradient', from: '#ffe5ec', to: '#ffc2d1', angle: 90 }, grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 450, width: 520, height: 660, rotation: 0, style: { cornerRadius: 260, stroke: { color: '#ffffff', width: 10 }, adjustments: { glow: 0.35, brightness: 0.05 } } }],
    items: [
      text('kicker', { text: 'an audiobook', name: 'Kicker', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.03, color: '#ff4d6d', align: 'center', x: S / 2, y: 70, width: 600 }),
      PHOTOS,
      draw('Hearts', [pen(heart(200, 300, 60), '#ff4d6d', 7), pen(heart(880, 620, 70), '#ff4d6d', 7), pen(heart(860, 220, 36), '#c9184a', 6)]),
      text('title', { text: 'Summer Hearts', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.08, color: '#c9184a', align: 'center', x: S / 2, y: 865, width: 1040 }),
      text('body', { text: 'ROSE ADAIR', name: 'Author', fontFamily: FONT_SERIF, fontStyle: 'normal', fontSizePct: 0.032, color: '#a4133c', letterSpacing: 10, align: 'center', x: S / 2, y: 965, width: 800 }),
    ],
  },
  {
    id: 'book-fantasy',
    category: 'spoken',
    label: 'Fantasy',
    description: 'Deep green and gold, an arched window, stars',
    canvas: canvas({ background: { kind: 'gradient', from: '#0b3d2e', to: '#06201a', angle: 90 }, grain: { enabled: true, amount: 0.2 }, effects: fx({ vignette: 0.4 }) }),
    slots: [{ x: 540, y: 440, width: 500, height: 640, rotation: 0, style: { cornerRadius: 250, stroke: { color: '#d4af37', width: 8 }, adjustments: { glow: 0.25 } } }],
    items: [
      draw('Arch ornament', [pen(arc(540, 370, 300, 180, 360, 48), '#d4af37', 4), pen(arc(540, 370, 320, 195, 345, 40), '#d4af37', 2)]),
      draw('Stars', [...burst(170, 200, 40, '#e9c46a'), ...burst(910, 260, 30, '#e9c46a'), ...burst(160, 620, 26, '#e9c46a'), ...burst(920, 640, 44, '#e9c46a')]),
      PHOTOS,
      text('title', { text: 'The Ember Crown', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'bold', fontSizePct: 0.075, color: '#e9c46a', align: 'center', x: S / 2, y: 860, width: 1040 }),
      text('kicker', { text: 'BOOK ONE', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#d4af37', letterSpacing: 14, align: 'center', x: S / 2, y: 945, width: 600 }),
      text('body', { text: 'L. K. ASHFORD', name: 'Author', fontFamily: FONT_SERIF, fontStyle: 'normal', fontSizePct: 0.03, color: '#e9c46a', letterSpacing: 8, align: 'center', x: S / 2, y: 1010, width: 800 }),
    ],
  },
  // ---------------------------------------------------------------- Seasons
  {
    id: 'season-spring',
    category: 'season',
    label: 'Spring Bloom',
    description: 'Blossoms around an arched photo',
    canvas: canvas({ background: solid('#fdf6f0'), grain: { enabled: true, amount: 0.12 } }),
    slots: [{ x: 540, y: 450, width: 540, height: 660, rotation: 0, style: { cornerRadius: 270, stroke: { color: '#ffffff', width: 12 }, shadow: true, adjustments: { brightness: 0.05, saturation: 0.1 } } }],
    items: [
      draw('Blossoms', [...flower(150, 190, 40, '#ffafcc'), ...flower(930, 160, 30, '#ffc8dd'), ...flower(130, 640, 34, '#cdb4db'), ...flower(950, 660, 44, '#ffafcc'), ...flower(900, 420, 22, '#bde0fe')]),
      draw('Sprigs', [...sprig(60, 1080, 220, -60, '#8aa17a'), ...sprig(1020, 1080, 200, -120, '#8aa17a')]),
      PHOTOS,
      text('title', { text: 'spring fever', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.085, color: '#d97b80', align: 'center', x: S / 2, y: 875, width: 1000 }),
      text('kicker', { text: 'FRESH SONGS FOR LONGER DAYS', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#6f8a5e', letterSpacing: 6, align: 'center', x: S / 2, y: 970, width: 900 }),
    ],
  },
  {
    id: 'season-pool',
    category: 'season',
    label: 'Pool Day',
    description: 'Rippling water, a float and a floating photo',
    canvas: canvas({ background: solid('#48cae4') }),
    slots: [{ x: 540, y: 440, width: 540, height: 540, rotation: 4, style: { stroke: { color: '#ffffff', width: 16 }, shadow: true, adjustments: { saturation: 0.15 } } }],
    items: [
      draw('Ripples', Array.from({ length: 12 }, (_, i) => pen(wave(-20, 1100, 40 + i * 90, 10, 120 + (i % 3) * 30), '#ffffff', 5, 0.35))),
      shape({ name: 'Float', shape: 'ellipse', x: 160, y: 190, width: 280, height: 280, fill: '#ff595e', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      shape({ name: 'Float hole', shape: 'ellipse', x: 160, y: 190, width: 120, height: 120, fill: '#48cae4', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      text('title', { text: 'POOL PARTY', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#ffffff', align: 'center', x: S / 2, y: 870, width: 1040, shadow: true }),
      text('kicker', { text: "sun's out \u00b7 volume up", name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#ffd166', align: 'center', x: S / 2, y: 975, width: 900, shadow: true }),
    ],
  },
  {
    id: 'season-beach',
    category: 'season',
    label: 'Beach Day',
    description: 'Sea, surf line, sand and a sunny snapshot',
    canvas: canvas({ background: solid('#f6d7a7'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 520, y: 560, width: 460, height: 460, rotation: -5, style: { stroke: { color: '#ffffff', width: 22 }, shadow: true, adjustments: { saturation: 0.1 } } }],
    items: [
      shape({ name: 'Sea', shape: 'rect', x: S / 2, y: 250, width: S, height: 500, fill: '#00b4d8', fillEnabled: true, stroke: NO_STROKE }),
      draw('Surf', [pen(wave(-20, 1100, 500, 18, 160), '#ffffff', 22)]),
      shape({ name: 'Sun', shape: 'ellipse', x: 880, y: 130, width: 160, height: 160, fill: '#ffd166', fillEnabled: true, stroke: NO_STROKE }),
      PHOTOS,
      text('title', { text: 'beach please', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.075, color: '#0077b6', align: 'center', x: S / 2, y: 900, width: 1000 }),
      text('kicker', { text: 'SALTY HAIR \u00b7 SANDY TOES', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.022, color: '#e76f51', letterSpacing: 6, align: 'center', x: S / 2, y: 995, width: 900 }),
    ],
  },
  {
    id: 'season-autumn',
    category: 'season',
    label: 'Autumn Leaves',
    description: 'Falling leaves, cosy warm light',
    canvas: canvas({ background: solid('#f4e3c3'), grain: { enabled: true, amount: 0.3 }, effects: fx({ leak: { amount: 0.25, color: '#ff8c42', side: 'right' } }) }),
    slots: [{ x: 540, y: 450, width: 540, height: 540, rotation: 0, style: { stroke: { color: '#fffaf0', width: 18 }, shadow: true, adjustments: { sepia: 0.15 } } }],
    items: [
      ...(
        [
          [120, 140, -30, '#d9480f'],
          [310, 80, 20, '#f08c00'],
          [900, 110, 40, '#c92a2a'],
          [985, 330, -10, '#e67700'],
          [105, 420, 60, '#f59f00'],
          [965, 600, 15, '#d9480f'],
          [125, 700, -40, '#c92a2a'],
          [930, 790, 70, '#f08c00'],
        ] as const
      ).map(([x, y, rotation, fill]) => shape({ name: 'Leaf', shape: 'ellipse', x, y, width: 130, height: 58, rotation, fill, fillEnabled: true, stroke: NO_STROKE })),
      PHOTOS,
      text('title', { text: 'sweater weather', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic bold', fontSizePct: 0.075, color: '#7f2704', align: 'center', x: S / 2, y: 880, width: 1000 }),
      text('kicker', { text: 'COZY SONGS \u00b7 FALLING LEAVES', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#b5651d', letterSpacing: 6, align: 'center', x: S / 2, y: 975, width: 900 }),
    ],
  },
  {
    id: 'season-winter',
    category: 'season',
    label: 'Winter Frost',
    description: 'Icy blue, snowflakes, a frosted round photo',
    canvas: canvas({ background: { kind: 'gradient', from: '#dbeafe', to: '#93c5fd', angle: 90 }, grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 450, width: 520, height: 520, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 14 }, adjustments: { saturation: -0.2, brightness: 0.05 } } }],
    items: [
      draw('Snowflakes', [...snowflake(160, 170, 60, '#ffffff'), ...snowflake(920, 200, 44, '#ffffff'), ...snowflake(140, 640, 38, '#ffffff'), ...snowflake(940, 620, 56, '#ffffff'), ...snowflake(860, 400, 24, '#ffffff')]),
      scatter('Snow', 31, 40, (x, y) => Math.hypot(x - 540, y - 450) < 290 || y > 800, (x, y, r) => dot(x, y, 6 + Math.round(r() * 8), '#ffffff', 0.7 + r() * 0.3)),
      PHOTOS,
      text('title', { text: 'let it snow', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.09, color: '#1e3a8a', align: 'center', x: S / 2, y: 875, width: 1000 }),
      text('kicker', { text: 'WINTER SONGS \u00b7 HOT COCOA', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.022, color: '#3b5bdb', letterSpacing: 8, align: 'center', x: S / 2, y: 970, width: 900 }),
    ],
  },
  // ---------------------------------------------------------------- Workout & sports
  {
    id: 'sport-gym',
    category: 'sport',
    label: 'Gym Mode',
    description: 'Barbell, gritty black & white, red type',
    canvas: canvas({ background: solid('#111111'), grain: { enabled: true, amount: 0.25 }, effects: fx({ vignette: 0.3 }) }),
    slots: [{ x: 540, y: 470, width: 600, height: 600, rotation: 0, style: { adjustments: { grayscale: true, contrast: 40 } } }],
    items: [
      draw('Bar', [pen([110, 90, 970, 90], '#e5e5e5', 10)]),
      ...(
        [
          [190, 150, '#ff3b30'],
          [240, 110, '#ffcc00'],
          [840, 110, '#ffcc00'],
          [890, 150, '#ff3b30'],
        ] as const
      ).map(([x, height, fill]) => shape({ name: 'Plate', shape: 'rect', x, y: 90, width: 36, height, cornerRadius: 8, fill, fillEnabled: true, stroke: NO_STROKE })),
      PHOTOS,
      text('title', { text: 'BEAST MODE', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.14, color: '#ff3b30', letterSpacing: 2, align: 'center', x: S / 2, y: 880, width: 1060 }),
      text('kicker', { text: 'REPS \u00b7 SETS \u00b7 NO SKIPS', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.026, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 990, width: 1000 }),
    ],
  },
  {
    id: 'sport-run',
    category: 'sport',
    label: 'Run Club',
    description: 'Running-track orange with numbered lanes',
    canvas: canvas({ background: solid('#e85d04'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 470, width: 660, height: 500, rotation: 0, style: { stroke: { color: '#ffffff', width: 10 }, adjustments: { contrast: 15 } } }],
    items: [
      text('title', { text: 'RUN CLUB', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#ffffff', align: 'center', x: S / 2, y: 100, width: 1040 }),
      text('kicker', { text: 'PACE \u00b7 5K \u00b7 PERSONAL BEST', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.024, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 185, width: 1000 }),
      PHOTOS,
      draw('Lanes', [800, 880, 960, 1040].map((y) => pen([-20, y, 1100, y], '#ffffff', 6))),
      ...[1, 2, 3].map((n) => text('body', { text: String(n), name: `Lane ${n}`, fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.05, color: '#ffffff', align: 'center', x: 990, y: 760 + n * 80, width: 80 })),
    ],
  },
  {
    id: 'sport-gameday',
    category: 'sport',
    label: 'Game Day',
    description: 'Pitch lines and a scoreboard title',
    canvas: canvas({ background: solid('#2d6a4f'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 400, width: 460, height: 460, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 10 } } }],
    items: [
      draw('Pitch', [
        ...[120, 300, 780, 960].map((x) => pen([x, 0, x, S], '#ffffff', 5, 0.35)),
        pen([540, 0, 540, S], '#ffffff', 6, 0.7),
        pen(arc(540, 400, 290, 0, 360, 72), '#ffffff', 6, 0.7),
      ]),
      PHOTOS,
      shape({ name: 'Scoreboard', shape: 'rect', x: 540, y: 845, width: 780, height: 160, cornerRadius: 16, fill: '#111111', fillEnabled: true, shadow: true, stroke: { width: 4, color: '#ffd166' } }),
      text('title', { text: 'GAME DAY', name: 'Title', fontFamily: FONT_CONDENSED, fontStyle: 'normal', fontSizePct: 0.1, color: '#ffd166', letterSpacing: 6, align: 'center', x: 540, y: 845, width: 760 }),
      text('kicker', { text: 'HOME 0 \u00b7 AWAY 0', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#ffffff', letterSpacing: 4, align: 'center', x: S / 2, y: 1000, width: 800 }),
    ],
  },
  {
    id: 'sport-court',
    category: 'sport',
    label: 'Court Vibes',
    description: 'Hardwood, court arc and a ball',
    canvas: canvas({ background: solid('#c8742f'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 370, width: 520, height: 520, rotation: 0, style: { stroke: { color: '#ffffff', width: 12 }, shadow: true } }],
    items: [
      draw('Court', [...Array.from({ length: 18 }, (_, i) => pen([30 + i * 60, 0, 30 + i * 60, S], '#a85a1f', 3, 0.5)), pen(arc(540, 1150, 460, 180, 360, 60), '#ffffff', 8, 0.85)]),
      shape({ name: 'Ball', shape: 'ellipse', x: 900, y: 170, width: 190, height: 190, fill: '#f77f00', fillEnabled: true, shadow: true, stroke: { width: 5, color: '#3a1d0a' } }),
      draw('Ball seams', [pen([805, 170, 995, 170], '#3a1d0a', 5), pen([900, 75, 900, 265], '#3a1d0a', 5), pen(arc(810, 170, 70, -60, 60, 12), '#3a1d0a', 5), pen(arc(990, 170, 70, 120, 240, 12), '#3a1d0a', 5)]),
      PHOTOS,
      text('title', { text: 'COURT VIBES', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.09, color: '#ffffff', align: 'center', x: S / 2, y: 830, width: 1040, shadow: true }),
      text('kicker', { text: 'hoops \u00b7 hype \u00b7 highlights', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#ffffff', align: 'center', x: S / 2, y: 950, width: 900, shadow: true }),
    ],
  },
  {
    id: 'sport-yoga',
    category: 'sport',
    label: 'Yoga Flow',
    description: 'Soft sunrise circle and gentle hills',
    canvas: canvas({ background: { kind: 'gradient', from: '#fde2e4', to: '#e2ece9', angle: 90 }, grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 410, width: 440, height: 440, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffffff', width: 8 }, adjustments: { glow: 0.2, saturation: -0.1, brightness: 0.05 } } }],
    items: [
      shape({ name: 'Sun', shape: 'ellipse', x: 540, y: 410, width: 620, height: 620, fill: '#ffd6a5', fillEnabled: true, opacity: 0.7, stroke: NO_STROKE }),
      draw('Hills', [pen(arc(260, 1060, 360, 200, 340, 30), '#b5838d', 6, 0.6), pen(arc(820, 1090, 420, 200, 340, 30), '#6d597a', 6, 0.5)]),
      PHOTOS,
      text('title', { text: 'breathe', name: 'Title', fontFamily: FONT_SERIF, fontStyle: 'italic', fontSizePct: 0.1, color: '#6d597a', letterSpacing: 8, align: 'center', x: S / 2, y: 820, width: 1000 }),
      text('kicker', { text: 'YOGA \u00b7 STRETCH \u00b7 SLOW FLOW', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#9d6b76', letterSpacing: 8, align: 'center', x: S / 2, y: 915, width: 900 }),
    ],
  },
  // ---------------------------------------------------------------- Travel
  {
    id: 'travel-passport',
    category: 'travel',
    label: 'Passport Stamps',
    description: 'Passport photo with ink stamps',
    canvas: canvas({ background: solid('#f1e9da'), grain: { enabled: true, amount: 0.3 } }),
    slots: [{ x: 400, y: 460, width: 500, height: 600, rotation: -3, style: { stroke: { color: '#ffffff', width: 12 }, shadow: true } }],
    items: [
      PHOTOS,
      shape({ name: 'Stamp', shape: 'ellipse', x: 830, y: 250, width: 260, height: 260, rotation: 12, fillEnabled: false, dashed: true, opacity: 0.85, stroke: { width: 6, color: '#c1121f' } }),
      text('body', { text: 'ARRIVED\n2026', name: 'Stamp text', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.03, color: '#c1121f', opacity: 0.85, align: 'center', x: 830, y: 250, width: 220, rotation: 12 }),
      shape({ name: 'Stamp', shape: 'rect', x: 830, y: 600, width: 280, height: 150, rotation: -8, cornerRadius: 10, fillEnabled: false, opacity: 0.85, stroke: { width: 6, color: '#1d4ed8' } }),
      text('body', { text: 'DEPARTED', name: 'Stamp text', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.034, color: '#1d4ed8', opacity: 0.85, align: 'center', x: 830, y: 600, width: 260, rotation: -8 }),
      text('title', { text: 'wanderlust', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.08, color: '#3d405b', align: 'center', x: S / 2, y: 895, width: 1000 }),
      text('kicker', { text: 'SONGS FOR THE JOURNEY', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'bold', fontSizePct: 0.022, color: '#81693f', letterSpacing: 6, align: 'center', x: S / 2, y: 990, width: 900 }),
    ],
  },
  {
    id: 'travel-postcard',
    category: 'travel',
    label: 'Postcard',
    description: 'Big-letter "greetings from" over your photo',
    canvas: canvas({ background: solid('#fbf7ef'), grain: { enabled: true, amount: 0.2 } }),
    slots: [{ x: 540, y: 420, width: 960, height: 660, rotation: 0, style: { adjustments: { saturation: 0.2, contrast: 10 } } }],
    items: [
      shape({ name: 'Airmail border', shape: 'rect', x: S / 2, y: S / 2, width: 1040, height: 1040, fillEnabled: false, dashed: true, stroke: { width: 14, color: '#e63946' } }),
      PHOTOS,
      text('kicker', { text: 'Greetings from', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.055, color: '#ffffff', align: 'center', x: S / 2, y: 240, width: 900, shadow: true, rotation: -4 }),
      text('title', { text: 'SUMMER', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.16, color: '#ffd166', align: 'center', x: S / 2, y: 430, width: 1000, shadow: true }),
      text('body', { text: 'wish you were here', name: 'Note', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.045, color: '#1d3557', align: 'center', x: 400, y: 880, width: 620, rotation: -3 }),
      shape({ name: 'Postage stamp', shape: 'rect', x: 900, y: 885, width: 140, height: 170, fill: '#ffffff', fillEnabled: true, dashed: true, shadow: true, stroke: { width: 4, color: '#1d4ed8' } }),
      draw('Stamp art', [pen(heart(900, 885, 60), '#e63946', 7)]),
    ],
  },
  {
    id: 'travel-boarding',
    category: 'travel',
    label: 'Boarding Pass',
    description: 'Your photo above a ticket with a tear-off stub',
    canvas: canvas({ background: solid('#0b3954'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 540, y: 320, width: 960, height: 500, rotation: 0, style: { cornerRadius: 24 } }],
    items: [
      PHOTOS,
      shape({ name: 'Ticket', shape: 'rect', x: 540, y: 800, width: 960, height: 340, cornerRadius: 24, fill: '#fdfdfd', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      shape({ name: 'Perforation', shape: 'line', x: 790, y: 800, width: 300, height: 10, rotation: 90, dashed: true, stroke: { width: 4, color: '#b0b0b0' } }),
      text('kicker', { text: 'BOARDING PASS', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.022, color: '#0b3954', letterSpacing: 6, align: 'left', x: 420, y: 690, width: 620 }),
      text('title', { text: 'FLIGHT MODE', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'bold', fontSizePct: 0.07, color: '#0b3954', align: 'left', x: 420, y: 790, width: 620 }),
      text('body', { text: 'FROM HOME \u2192 TO ANYWHERE', name: 'Route', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.022, color: '#555555', letterSpacing: 2, align: 'left', x: 420, y: 880, width: 620 }),
      text('body', { text: 'GATE\n7', name: 'Gate', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.034, color: '#0b3954', align: 'center', x: 905, y: 800, width: 180 }),
    ],
  },
  {
    id: 'travel-map',
    category: 'travel',
    label: 'Road Trip Map',
    description: 'Map roads, a dotted route and pins',
    canvas: canvas({ background: solid('#e9f1e0'), grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 560, y: 380, width: 560, height: 460, rotation: 3, style: { stroke: { color: '#ffffff', width: 14 }, shadow: true } }],
    items: [
      draw('Roads', [
        pen([-20, 200, 1100, 320], '#ffffff', 26, 0.9),
        pen([300, -20, 200, 1100], '#ffffff', 22, 0.9),
        pen([-20, 600, 1100, 520], '#f4d58d', 16),
        pen([820, -20, 900, 1100], '#ffffff', 18, 0.9),
        pen(wave(-20, 1100, 700, 30, 400), '#a8dadc', 12),
      ]),
      draw('Route', wave(80, 1000, 900, 70, 520).filter((_, i) => i % 8 === 0).flatMap((v, i, a) => (i % 2 === 0 && i + 1 < a.length ? [dot(v, a[i + 1], 13, '#e63946')] : []))),
      shape({ name: 'Pin', shape: 'ellipse', x: 80, y: 900, width: 44, height: 44, fill: '#e63946', fillEnabled: true, shadow: true, stroke: { width: 6, color: '#ffffff' } }),
      shape({ name: 'Pin', shape: 'ellipse', x: 1000, y: 900, width: 44, height: 44, fill: '#264653', fillEnabled: true, shadow: true, stroke: { width: 6, color: '#ffffff' } }),
      PHOTOS,
      text('title', { text: 'ROAD TRIP', name: 'Title', fontFamily: FONT_HEAVY, fontStyle: 'italic bold', fontSizePct: 0.1, color: '#264653', align: 'center', x: S / 2, y: 735, width: 1040 }),
      text('kicker', { text: 'windows down \u00b7 volume up', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#e76f51', align: 'center', x: S / 2, y: 1030, width: 900 }),
    ],
  },
  {
    id: 'travel-camping',
    category: 'travel',
    label: 'Camping',
    description: 'Night sky, mountains and a glowing tent',
    canvas: canvas({ background: { kind: 'gradient', from: '#0d1b2a', to: '#1b263b', angle: 90 }, grain: { enabled: true, amount: 0.15 } }),
    slots: [{ x: 540, y: 360, width: 420, height: 420, rotation: 0, style: { cornerRadius: 'circle', stroke: { color: '#ffb703', width: 8 } } }],
    items: [
      scatter('Stars', 909, 50, (x, y) => Math.hypot(x - 540, y - 360) < 250 || y > 620, (x, y, r) => dot(x, y, 4 + Math.round(r() * 6), '#ffffff', 0.5 + r() * 0.5)),
      draw('Mountains', [pen([-20, 780, 180, 600, 320, 700, 480, 560, 640, 720, 800, 580, 960, 690, 1100, 610], '#415a77', 10)]),
      draw('Tent', [pen([430, 900, 540, 730, 650, 900, 430, 900], '#ffb703', 10), pen([540, 730, 540, 900], '#ffb703', 6), pen([380, 905, 700, 905], '#778da9', 6)]),
      PHOTOS,
      text('title', { text: 'under the stars', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.065, color: '#ffb703', align: 'center', x: S / 2, y: 965, width: 1000 }),
      text('kicker', { text: 'CAMPFIRE SONGS', name: 'Kicker', fontFamily: FONT_SANS, fontStyle: 'normal', fontSizePct: 0.022, color: '#e0e1dd', letterSpacing: 10, align: 'center', x: S / 2, y: 1040, width: 900 }),
    ],
  },
  // ---------------------------------------------------------------- Study & focus
  {
    id: 'study-desk',
    category: 'study',
    label: 'Late Night Study',
    description: 'Lamp-warm glow and a steaming mug',
    canvas: canvas({ background: solid('#1b1b2f'), grain: { enabled: true, amount: 0.25 }, effects: fx({ vignette: 0.4, leak: { amount: 0.35, color: '#f6bd60', side: 'left' } }) }),
    slots: [{ x: 580, y: 420, width: 560, height: 560, rotation: 0, style: { cornerRadius: 20, adjustments: { sepia: 0.2 } } }],
    items: [
      draw('Stars', [dot(120, 90, 8, '#ffffff', 0.8), dot(260, 170, 6, '#ffffff', 0.7), dot(950, 80, 7, '#ffffff', 0.8), dot(1010, 260, 6, '#ffffff', 0.6)]),
      PHOTOS,
      shape({ name: 'Mug', shape: 'rect', x: 170, y: 890, width: 150, height: 170, cornerRadius: 20, fill: '#e07a5f', fillEnabled: true, stroke: NO_STROKE }),
      draw('Mug handle & steam', [pen(arc(250, 890, 42, -80, 80, 14), '#e07a5f', 14), pen([150, 780, 165, 750, 150, 720, 165, 690], '#ffffff', 5, 0.6), pen([190, 780, 205, 750, 190, 720, 205, 690], '#ffffff', 5, 0.6)]),
      text('title', { text: 'study session', name: 'Title', fontFamily: FONT_MONO, fontStyle: 'bold', fontSizePct: 0.06, color: '#f6bd60', align: 'center', x: 650, y: 860, width: 700 }),
      text('kicker', { text: 'lo-fi beats \u00b7 2 hours \u00b7 no lyrics', name: 'Kicker', fontFamily: FONT_MONO, fontStyle: 'normal', fontSizePct: 0.022, color: '#bfb8d8', align: 'center', x: 650, y: 945, width: 700 }),
    ],
  },
  {
    id: 'study-notebook',
    category: 'study',
    label: 'Notebook',
    description: 'Lined paper, margin, taped photo, doodles',
    canvas: canvas({ background: solid('#fffef7'), grain: { enabled: true, amount: 0.1 } }),
    slots: [{ x: 600, y: 370, width: 520, height: 400, rotation: 4, style: { stroke: { color: '#ffffff', width: 12 }, shadow: true } }],
    items: [
      draw('Lines', [...Array.from({ length: 17 }, (_, i) => pen([0, 140 + i * 54, S, 140 + i * 54], '#a9c6e8', 2)), pen([150, 0, 150, S], '#f28b82', 3)]),
      draw('Holes', [270, 540, 810].map((y) => dot(70, y, 40, '#e2e2dc'))),
      PHOTOS,
      shape({ name: 'Tape', shape: 'rect', x: 600, y: 170, width: 160, height: 44, rotation: -4, fill: '#f4ecd0', fillEnabled: true, opacity: 0.85, stroke: NO_STROKE }),
      text('title', { text: 'Study Playlist', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.075, color: '#1d3557', align: 'center', x: 600, y: 720, width: 820, rotation: -2 }),
      text('kicker', { text: 'finals week survival kit', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#e63946', align: 'center', x: 600, y: 830, width: 820 }),
      draw('Doodles', [pen(star(930, 930, 40), '#1d3557', 5), pen(heart(270, 960, 50), '#e63946', 5), pen([380, 960, 520, 940], '#1d3557', 5), pen([500, 925, 520, 940, 500, 958], '#1d3557', 5)]),
    ],
  },
  {
    id: 'study-chalk',
    category: 'study',
    label: 'Chalkboard',
    description: 'Wood-framed board with chalk doodles',
    canvas: canvas({ background: solid('#2f4f3a'), grain: { enabled: true, amount: 0.35 }, effects: fx({ dust: 0.3 }) }),
    slots: [{ x: 540, y: 380, width: 520, height: 420, rotation: -2, style: { stroke: { color: '#f1f1f1', width: 8 } } }],
    items: [
      shape({ name: 'Frame', shape: 'rect', x: S / 2, y: S / 2, width: S, height: S, fillEnabled: false, stroke: { width: 36, color: '#8b5e34' } }),
      text('body', { text: 'E = mc\u00b2', name: 'Chalk', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#f1f1f1', opacity: 0.75, align: 'center', x: 200, y: 110, width: 280, rotation: -8 }),
      text('body', { text: '\u266a + \u266a = \u2665', name: 'Chalk', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#f1f1f1', opacity: 0.75, align: 'center', x: 880, y: 115, width: 280, rotation: 6 }),
      PHOTOS,
      text('title', { text: 'Class Is In Session', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.065, color: '#ffffff', align: 'center', x: S / 2, y: 760, width: 960 }),
      draw('Chalk underline', [pen(wave(280, 800, 815, 5, 120), '#ffffff', 6, 0.7)]),
      text('kicker', { text: 'focus songs for homework', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.04, color: '#ffe08a', align: 'center', x: S / 2, y: 880, width: 900 }),
    ],
  },
  {
    id: 'study-sticky',
    category: 'study',
    label: 'Sticky Notes',
    description: 'Corkboard, pinned photo and sticky notes',
    canvas: canvas({ background: solid('#c9a66b'), grain: { enabled: true, amount: 0.45 } }),
    slots: [{ x: 380, y: 400, width: 480, height: 480, rotation: -4, style: { stroke: { color: '#ffffff', width: 16 }, shadow: true } }],
    items: [
      PHOTOS,
      shape({ name: 'Note', shape: 'rect', x: 820, y: 320, width: 300, height: 300, rotation: 5, fill: '#ffe66d', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      text('body', { text: 'to do:\n\u2610 study\n\u2611 playlist', name: 'To-do', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.036, color: '#333333', align: 'left', x: 820, y: 330, width: 250, rotation: 5 }),
      shape({ name: 'Note', shape: 'rect', x: 800, y: 710, width: 290, height: 290, rotation: -6, fill: '#ffafcc', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      text('kicker', { text: 'focus \u00b7 flow \u00b7 repeat', name: 'Kicker', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.042, color: '#333333', align: 'center', x: 800, y: 710, width: 240, rotation: -6 }),
      shape({ name: 'Note', shape: 'rect', x: 300, y: 845, width: 460, height: 220, rotation: 3, fill: '#a0c4ff', fillEnabled: true, shadow: true, stroke: NO_STROKE }),
      text('title', { text: 'brain fuel', name: 'Title', fontFamily: FONT_HAND, fontStyle: 'bold', fontSizePct: 0.06, color: '#1d3557', align: 'center', x: 300, y: 845, width: 420, rotation: 3 }),
      draw('Pins', [dot(380, 175, 26, '#e63946'), dot(820, 185, 22, '#3a86ff'), dot(800, 580, 22, '#2a9d8f'), dot(300, 755, 22, '#e63946')]),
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

  // Carry the user's words over. A previous template's layers are named Title / Kicker, so those
  // keep their role even when the kicker sits above the title; otherwise top-most visible text →
  // title, next → kicker.
  const ranked = [...texts.filter((t) => t.visible), ...texts.filter((t) => !t.visible)];
  const pick = (name: string, taken?: TextLayer): TextLayer | undefined => {
    const rest = ranked.filter((t) => t !== taken);
    return rest.find((t) => t.name === name) ?? rest[0];
  };
  const titleText = pick('Title');
  const kickerText = pick('Kicker', titleText);
  const carried: Partial<Record<TextRole, string>> = {};
  if (titleText) carried.title = titleText.text;
  else if (doc.name && doc.name !== createEmptyProject().name) carried.title = doc.name;
  if (kickerText) carried.kicker = kickerText.text;
  const hasRole = (r: TextRole) => template.items.some((i) => i.kind === 'text' && i.role === r);
  const used = new Set([hasRole('title') ? titleText : undefined, hasRole('kicker') ? kickerText : undefined]);
  // Extra text stays (bottom-first) but hidden, like extra photos, so it can't clash with the design.
  const keptTexts = texts.filter((t) => !used.has(t)).reverse().map((l) => ({ ...l, visible: false }));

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
