/**
 * Runtime validation for project JSON coming from IndexedDB or an imported .sleeve file.
 * Imported files are untrusted input: everything is checked and rebuilt field by field,
 * unknown keys are dropped, and ids are restricted to a safe charset.
 */
import { createEmptyProject } from '../state/factories';
import { migrateFontFamily } from './fonts';
import { MAX_POINTS_PER_STROKE, MAX_STROKES, MAX_TOTAL_POINTS } from './drawing';
import {
  type Adjustments,
  BLEND_MODES,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_EFFECTS,
  type AssetMeta,
  type Background,
  type BlendMode,
  type BrushTool,
  type CanvasEffects,
  type CanvasSettings,
  type LeakSide,
  type DrawingLayer,
  type ImageLayer,
  type Layer,
  type LayerBase,
  type Project,
  type Gradient,
  type ShapeKind,
  type ShapeLayer,
  type TextBacking,
  type TextLayer,
} from '../types/project';
import type { Slot, SlotStyle } from './layouts';

export class ProjectFormatError extends Error {}

type Obj = Record<string, unknown>;
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const COLOR = /^#[0-9a-fA-F]{3,8}$/;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function fail(msg: string): never {
  throw new ProjectFormatError(msg);
}
function obj(v: unknown, what: string): Obj {
  return isObj(v) ? v : fail(`${what} must be an object`);
}
function num(v: unknown, what: string, min = -1e6, max = 1e6): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fail(`${what} must be a number`);
}
function str(v: unknown, what: string, maxLen = 2000): string {
  return typeof v === 'string' ? v.slice(0, maxLen) : fail(`${what} must be a string`);
}
function bool(v: unknown, what: string): boolean {
  return typeof v === 'boolean' ? v : fail(`${what} must be a boolean`);
}
function id(v: unknown, what: string): string {
  return typeof v === 'string' && SAFE_ID.test(v) ? v : fail(`${what} is not a valid id`);
}
function color(v: unknown, what: string): string {
  return typeof v === 'string' && COLOR.test(v) ? v : fail(`${what} must be a hex colour`);
}
/** A number that may be missing (then `fallback`) but, if present, must be valid. */
function optNum(v: unknown, what: string, min: number, max: number, fallback: number): number {
  return v === undefined ? fallback : num(v, what, min, max);
}
function oneOf<T extends string>(v: unknown, options: readonly T[], what: string): T {
  return options.find((o) => o === v) ?? fail(`${what} has an unsupported value`);
}

const BLENDS = BLEND_MODES.map((b) => b.value) as readonly BlendMode[];
const BACKINGS: readonly TextBacking[] = ['none', 'dark-pill', 'light-pill', 'dark-strip', 'light-strip'];
const BRUSH_TOOLS: readonly BrushTool[] = ['pen', 'marker'];
const LEAK_SIDES: readonly LeakSide[] = ['left', 'right', 'top', 'bottom'];
const SHAPE_KINDS: readonly ShapeKind[] = ['rect', 'ellipse', 'line', 'star', 'heart', 'polygon', 'wave', 'arc'];
const FONT_STYLES: readonly TextLayer['fontStyle'][] = ['normal', 'bold', 'italic', 'italic bold'];

function parseBase(o: Obj, i: number): LayerBase {
  const w = `layers[${i}]`;
  return {
    id: id(o.id, `${w}.id`),
    name: str(o.name, `${w}.name`, 200),
    x: num(o.x, `${w}.x`),
    y: num(o.y, `${w}.y`),
    width: num(o.width, `${w}.width`, 1),
    height: num(o.height, `${w}.height`, 1),
    rotation: num(o.rotation, `${w}.rotation`, -360, 360),
    opacity: num(o.opacity, `${w}.opacity`, 0, 1),
    visible: bool(o.visible, `${w}.visible`),
    locked: bool(o.locked, `${w}.locked`),
    blendMode: oneOf(o.blendMode, BLENDS, `${w}.blendMode`),
  };
}

function parseAdjustments(adj: Obj): Adjustments {
  return {
    brightness: typeof adj.brightness === 'number' ? num(adj.brightness, 'brightness', -0.5, 0.5) : DEFAULT_ADJUSTMENTS.brightness,
    contrast: typeof adj.contrast === 'number' ? num(adj.contrast, 'contrast', -50, 50) : DEFAULT_ADJUSTMENTS.contrast,
    saturation: typeof adj.saturation === 'number' ? num(adj.saturation, 'saturation', -1, 1) : DEFAULT_ADJUSTMENTS.saturation,
    grayscale: typeof adj.grayscale === 'boolean' ? adj.grayscale : DEFAULT_ADJUSTMENTS.grayscale,
    sepia: optNum(adj.sepia, 'sepia', 0, 1, DEFAULT_ADJUSTMENTS.sepia),
    hue: optNum(adj.hue, 'hue', -180, 180, DEFAULT_ADJUSTMENTS.hue),
    blur: optNum(adj.blur, 'blur', 0, 30, DEFAULT_ADJUSTMENTS.blur),
    vignette: optNum(adj.vignette, 'vignette', 0, 1, DEFAULT_ADJUSTMENTS.vignette),
    glow: optNum(adj.glow, 'glow', 0, 1, DEFAULT_ADJUSTMENTS.glow),
  };
}

/** A photo slot of a saved template (untrusted: comes from IndexedDB). */
export function parseSlot(v: unknown, i: number): Slot {
  const o = obj(v, `slots[${i}]`);
  const w = `slots[${i}]`;
  const slot: Slot = {
    x: num(o.x, `${w}.x`, -5000, 5000),
    y: num(o.y, `${w}.y`, -5000, 5000),
    width: num(o.width, `${w}.width`, 1, 10_000),
    height: num(o.height, `${w}.height`, 1, 10_000),
    rotation: num(o.rotation, `${w}.rotation`, -3600, 3600),
  };
  if (o.style === undefined) return slot;
  const st = obj(o.style, `${w}.style`);
  const style: SlotStyle = {};
  if (st.cornerRadius !== undefined) style.cornerRadius = st.cornerRadius === 'circle' ? 'circle' : num(st.cornerRadius, `${w}.cornerRadius`, 0, 10_000);
  if (st.stroke !== undefined) {
    const sk = obj(st.stroke, `${w}.stroke`);
    style.stroke = { width: num(sk.width, 'stroke.width', 0, 500), color: color(sk.color, 'stroke.color') };
  }
  if (st.shadow !== undefined) style.shadow = bool(st.shadow, `${w}.shadow`);
  if (st.adjustments !== undefined) style.adjustments = parseAdjustments(obj(st.adjustments, `${w}.adjustments`));
  return { ...slot, style };
}

function parseLayer(v: unknown, i: number): Layer {
  const o = obj(v, `layers[${i}]`);
  const base = parseBase(o, i);
  const w = `layers[${i}]`;
  if (o.type === 'image') {
    const crop = obj(o.crop, `${w}.crop`);
    const stroke = obj(o.stroke, `${w}.stroke`);
    const adj: Obj = isObj(o.adjustments) ? o.adjustments : {};
    const layer: ImageLayer = {
      ...base,
      type: 'image',
      assetId: id(o.assetId, `${w}.assetId`),
      crop: {
        x: num(crop.x, 'crop.x', 0, 1),
        y: num(crop.y, 'crop.y', 0, 1),
        width: num(crop.width, 'crop.width', 1e-4, 1),
        height: num(crop.height, 'crop.height', 1e-4, 1),
      },
      cornerRadius: num(o.cornerRadius, `${w}.cornerRadius`, 0),
      stroke: { width: num(stroke.width, 'stroke.width', 0, 500), color: color(stroke.color, 'stroke.color') },
      shadow: bool(o.shadow, `${w}.shadow`),
      flipX: bool(o.flipX, `${w}.flipX`),
      flipY: bool(o.flipY, `${w}.flipY`),
      adjustments: parseAdjustments(adj),
    };
    return layer;
  }
  if (o.type === 'text') {
    const layer: TextLayer = {
      ...base,
      type: 'text',
      text: str(o.text, `${w}.text`, 5000),
      fontSizePct: num(o.fontSizePct, `${w}.fontSizePct`, 0.005, 1),
      fontFamily: migrateFontFamily(str(o.fontFamily, `${w}.fontFamily`, 300).replace(/[;{}<>]/g, '')),
      fontStyle: oneOf(o.fontStyle, FONT_STYLES, `${w}.fontStyle`),
      color: color(o.color, `${w}.color`),
      ...(o.gradient === undefined || o.gradient === null ? {} : { gradient: parseGradient(o.gradient, `${w}.gradient`) }),
      align: oneOf(o.align, ['left', 'center', 'right'] as const, `${w}.align`),
      letterSpacing: num(o.letterSpacing, `${w}.letterSpacing`, -100, 500),
      lineHeight: num(o.lineHeight, `${w}.lineHeight`, 0.5, 4),
      backing: oneOf(o.backing, BACKINGS, `${w}.backing`),
      shadow: bool(o.shadow, `${w}.shadow`),
    };
    return layer;
  }
  if (o.type === 'drawing') {
    const vb = obj(o.viewBox, `${w}.viewBox`);
    if (!Array.isArray(o.strokes)) fail(`${w}.strokes must be an array`);
    const rawStrokes = o.strokes as unknown[];
    if (rawStrokes.length > MAX_STROKES) fail(`${w} has too many strokes`);
    const total = rawStrokes.reduce<number>((n, sv) => n + (isObj(sv) && Array.isArray(sv.points) ? sv.points.length : 0), 0);
    if (total > MAX_TOTAL_POINTS) fail(`${w} has too many points`);
    const layer: DrawingLayer = {
      ...base,
      type: 'drawing',
      viewBox: { width: num(vb.width, 'viewBox.width', 1, 100_000), height: num(vb.height, 'viewBox.height', 1, 100_000) },
      strokes: rawStrokes.map((sv, j) => {
        const so = obj(sv, `${w}.strokes[${j}]`);
        const pts = so.points;
        if (!Array.isArray(pts) || pts.length < 2 || pts.length % 2 !== 0 || pts.length > MAX_POINTS_PER_STROKE)
          fail(`${w}.strokes[${j}].points is invalid`);
        return {
          tool: oneOf(so.tool, BRUSH_TOOLS, 'stroke.tool'),
          color: color(so.color, 'stroke.color'),
          width: num(so.width, 'stroke.width', 0.1, 1000),
          opacity: num(so.opacity, 'stroke.opacity', 0, 1),
          points: (pts as unknown[]).map((p) => num(p, 'stroke.point', -1e6, 1e6)),
        };
      }),
      ...(o.decoration === undefined ? {} : { decoration: bool(o.decoration, `${w}.decoration`) }),
    };
    return layer;
  }
  if (o.type === 'shape') {
    const stroke = obj(o.stroke, `${w}.stroke`);
    const layer: ShapeLayer = {
      ...base,
      type: 'shape',
      shape: oneOf(o.shape, SHAPE_KINDS, `${w}.shape`),
      fill: color(o.fill, `${w}.fill`),
      fillEnabled: bool(o.fillEnabled, `${w}.fillEnabled`),
      stroke: { width: num(stroke.width, 'stroke.width', 0, 500), color: color(stroke.color, 'stroke.color') },
      dashed: bool(o.dashed, `${w}.dashed`),
      cornerRadius: num(o.cornerRadius, `${w}.cornerRadius`, 0),
      // Added after the first shape release: absent = no shadow.
      shadow: o.shadow === undefined ? false : bool(o.shadow, `${w}.shadow`),
      ...(o.sides === undefined ? {} : { sides: Math.round(num(o.sides, `${w}.sides`, 1, 12)) }),
      ...(o.depth === undefined ? {} : { depth: num(o.depth, `${w}.depth`, 0, 1) }),
      ...(o.gradient === undefined || o.gradient === null ? {} : { gradient: parseGradient(o.gradient, `${w}.gradient`) }),
    };
    return layer;
  }
  return fail(`layers[${i}].type is not supported`);
}

function parseGradient(v: unknown, what: string): Gradient {
  const o = obj(v, what);
  return { to: color(o.to, `${what}.to`), angle: num(o.angle, `${what}.angle`, 0, 360) };
}

function parseBackground(v: unknown): Background {
  const o = obj(v, 'canvas.background');
  if (o.kind === 'solid') return { kind: 'solid', color: color(o.color, 'background.color') };
  if (o.kind === 'gradient')
    return { kind: 'gradient', from: color(o.from, 'background.from'), to: color(o.to, 'background.to'), angle: num(o.angle, 'background.angle', 0, 360) };
  return fail('canvas.background.kind is not supported');
}

function parseCanvas(v: unknown): CanvasSettings {
  const o = obj(v, 'canvas');
  const grain = obj(o.grain, 'canvas.grain');
  const tint = obj(o.tint, 'canvas.tint');
  return {
    background: parseBackground(o.background),
    grain: { enabled: bool(grain.enabled, 'grain.enabled'), amount: num(grain.amount, 'grain.amount', 0, 1) },
    tint: { enabled: bool(tint.enabled, 'tint.enabled'), color: color(tint.color, 'tint.color'), amount: num(tint.amount, 'tint.amount', 0, 1) },
    effects: parseEffects(o.effects),
  };
}

/** Effects arrived after the first release: missing (older projects) means all off. */
function parseEffects(v: unknown): CanvasEffects {
  const d = DEFAULT_EFFECTS;
  if (v === undefined) return structuredClone(d);
  const o = obj(v, 'canvas.effects');
  const leak: Obj = isObj(o.leak) ? o.leak : {};
  return {
    vignette: optNum(o.vignette, 'vignette', 0, 1, d.vignette),
    leak: {
      amount: optNum(leak.amount, 'leak.amount', 0, 1, d.leak.amount),
      color: leak.color === undefined ? d.leak.color : color(leak.color, 'leak.color'),
      side: leak.side === undefined ? d.leak.side : oneOf(leak.side, LEAK_SIDES, 'leak.side'),
    },
    scanlines: optNum(o.scanlines, 'scanlines', 0, 1, d.scanlines),
    dust: optNum(o.dust, 'dust', 0, 1, d.dust),
    halftone: optNum(o.halftone, 'halftone', 0, 1, d.halftone),
  };
}

function parseAsset(v: unknown, key: string): AssetMeta {
  const o = obj(v, `assets.${key}`);
  const assetId = id(o.id, `assets.${key}.id`);
  if (assetId !== key) fail(`assets.${key}.id does not match its key`);
  const mimeType = str(o.mimeType, 'mimeType', 100);
  if (!/^image\/[a-z0-9.+-]+$|^image\/\*$/i.test(mimeType)) fail(`assets.${key}.mimeType is not an image type`);
  return {
    id: assetId,
    name: str(o.name, 'asset name', 300),
    mimeType,
    width: num(o.width, 'asset width', 1, 100_000),
    height: num(o.height, 'asset height', 1, 100_000),
  };
}

export const MAX_LAYERS = 500;

export function parseProject(input: unknown): Project {
  const o = obj(input, 'project');
  if (o.version !== 1) fail('Unsupported project version');
  if (!Array.isArray(o.layers)) fail('layers must be an array');
  if (o.layers.length > MAX_LAYERS) fail(`Too many layers (max ${MAX_LAYERS})`);
  const assetsIn = obj(o.assets, 'assets');
  const assets: Project['assets'] = {};
  for (const key of Object.keys(assetsIn)) assets[id(key, 'asset key')] = parseAsset(assetsIn[key], key);
  const layers = o.layers.map(parseLayer);
  const ids = new Set<string>();
  for (const l of layers) {
    if (ids.has(l.id)) fail(`Duplicate layer id ${l.id}`);
    ids.add(l.id);
    if (l.type === 'image' && !assets[l.assetId]) fail(`Layer ${l.id} references a missing asset`);
  }
  return {
    version: 1,
    id: typeof o.id === 'string' && SAFE_ID.test(o.id) ? o.id : createEmptyProject().id,
    name: typeof o.name === 'string' ? o.name.slice(0, 200) : 'Untitled cover',
    canvas: parseCanvas(o.canvas),
    layers,
    assets,
  };
}
