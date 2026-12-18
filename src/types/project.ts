/**
 * Serializable document model. Everything here must be plain JSON:
 * no image bytes, no object URLs, no DOM/Konva references.
 * Runtime image data lives in `state/assetCache.ts`, keyed by AssetId.
 */

import type { SlotLayoutId } from '../utils/templates';

export type LayerId = string;
export type AssetId = string;

/** Logical canvas edge length. All layer coordinates live in this space. */
export const LOGICAL_SIZE = 1080;

export type BlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay' | 'soft-light' | 'darken' | 'lighten';

export const BLEND_MODES: readonly { value: BlendMode; label: string }[] = [
  { value: 'source-over', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'soft-light', label: 'Soft light' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
];

export interface LayerBase {
  id: LayerId;
  name: string;
  /** Center of the layer frame, logical px. Rotation and flips pivot around it. */
  x: number;
  y: number;
  /** Frame size in logical px (always positive; scale is baked in after each transform). */
  width: number;
  height: number;
  /** Degrees, clockwise. */
  rotation: number;
  /** 0..1 */
  opacity: number;
  visible: boolean;
  locked: boolean;
  blendMode: BlendMode;
}

/** Crop window as fractions (0..1) of the source image, so it is resolution-independent. */
export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Adjustments {
  /** -0.5..0.5 → CSS brightness(1 + v); 0 = unchanged */
  brightness: number;
  /** -50..50 → CSS contrast(1 + v/100); 0 = unchanged */
  contrast: number;
  /** -1..1 → CSS saturate(1 + v); 0 = unchanged, -1 = no colour */
  saturation: number;
  grayscale: boolean;
  /** 0..1 → CSS sepia(v) */
  sepia: number;
  /** -180..180 degrees → CSS hue-rotate */
  hue: number;
  /** 0..30 logical px of soft focus (scaled with the stage, so exports match the screen) */
  blur: number;
  /** 0..1 dark edges inside the photo frame */
  vignette: number;
  /** 0..1 dreamy bloom: a blurred, brightened copy screened over the photo */
  glow: number;
}

export const DEFAULT_ADJUSTMENTS: Adjustments = { brightness: 0, contrast: 0, saturation: 0, grayscale: false, sepia: 0, hue: 0, blur: 0, vignette: 0, glow: 0 };

export interface Stroke {
  width: number;
  color: string;
}

export interface ImageLayer extends LayerBase {
  type: 'image';
  assetId: AssetId;
  crop: CropRect;
  /** Logical px; values >= min(width,height)/2 produce a circle/pill. */
  cornerRadius: number;
  stroke: Stroke;
  shadow: boolean;
  flipX: boolean;
  flipY: boolean;
  adjustments: Adjustments;
}

export type TextAlign = 'left' | 'center' | 'right';
export type TextBacking = 'none' | 'dark-pill' | 'light-pill' | 'dark-strip' | 'light-strip';

export interface TextLayer extends LayerBase {
  type: 'text';
  text: string;
  /** Font size as a fraction of the canvas height (0.12 = 12%). */
  fontSizePct: number;
  fontFamily: string;
  fontStyle: 'normal' | 'bold' | 'italic' | 'italic bold';
  color: string;
  /** Gradient from `color` to `gradient.to` across the text frame (absent = solid). */
  gradient?: Gradient;
  align: TextAlign;
  /** Logical px. */
  letterSpacing: number;
  lineHeight: number;
  backing: TextBacking;
  shadow: boolean;
}

export type BrushTool = 'pen' | 'marker';

/** One freehand stroke. Points are flat [x0, y0, x1, y1, …] in the drawing's viewBox space. */
export interface DrawStroke {
  tool: BrushTool;
  color: string;
  /** Stroke width in viewBox units. */
  width: number;
  /** 0..1 */
  opacity: number;
  points: number[];
}

/**
 * Vector drawing on its own transparent layer. Strokes live in a fixed viewBox; the frame
 * (width/height) scales that viewBox, so resizing the layer scales the drawing like any vector.
 * Drawing never modifies other layers' pixels.
 */
export interface DrawingLayer extends LayerBase {
  type: 'drawing';
  viewBox: { width: number; height: number };
  strokes: DrawStroke[];
  /** Drawn by a template (confetti, snow…): replaced, not kept, when another template is applied. */
  decoration?: boolean;
}

/** Second colour + direction of a linear gradient fill (the first colour is the layer's own fill/colour). */
export interface Gradient {
  to: string;
  /** degrees, 0 = left→right, 90 = top→bottom */
  angle: number;
}

export type ShapeKind = 'rect' | 'ellipse' | 'line' | 'star' | 'heart' | 'polygon' | 'wave' | 'arc';

/**
 * Simple vector shape filling its frame. A `line` runs horizontally through the frame's centre
 * (rotate the layer for other angles); its thickness is `stroke.width`.
 */
export interface ShapeLayer extends LayerBase {
  type: 'shape';
  shape: ShapeKind;
  fill: string;
  fillEnabled: boolean;
  stroke: Stroke;
  /** Dashed outline / line. */
  dashed: boolean;
  /** Rect only, logical px. */
  cornerRadius: number;
  /** Soft drop shadow (e.g. a polaroid card lifting off the background). */
  shadow: boolean;
  /** Star points / polygon sides / wave count (see shapeGeometry; absent = kind default). */
  sides?: number;
  /** Star inner radius ratio / arc sweep fraction (absent = kind default). */
  depth?: number;
  /** Gradient fill from `fill` to `gradient.to` (closed shapes; absent = solid). */
  gradient?: Gradient;
}

export type Layer = ImageLayer | TextLayer | DrawingLayer | ShapeLayer;
export type LayerType = Layer['type'];

export type Background =
  | { kind: 'solid'; color: string }
  | { kind: 'gradient'; from: string; to: string; /** degrees, 0 = left→right */ angle: number };

export interface CanvasSettings {
  background: Background;
  grain: { enabled: boolean; /** 0..1 */ amount: number };
  tint: { enabled: boolean; color: string; /** 0..1 */ amount: number };
  /** Whole-cover light and texture effects, drawn over every layer (all 0..1, 0 = off). */
  effects: CanvasEffects;
}

export type LeakSide = 'left' | 'right' | 'top' | 'bottom';

export interface CanvasEffects {
  /** Darkened corners. */
  vignette: number;
  /** Warm film light leak, screened in from one side. */
  leak: { amount: number; color: string; side: LeakSide };
  /** VHS-style horizontal lines. */
  scanlines: number;
  /** Film dust specks and scratches. */
  dust: number;
  /** Printed dot screen. */
  halftone: number;
}

export const DEFAULT_EFFECTS: CanvasEffects = {
  vignette: 0,
  leak: { amount: 0, color: '#ff7a2e', side: 'left' },
  scanlines: 0,
  dust: 0,
  halftone: 0,
};

/** Metadata only — the Blob itself lives in IndexedDB / the runtime cache. */
export interface AssetMeta {
  id: AssetId;
  name: string;
  mimeType: string;
  /** Oriented (EXIF-applied) pixel size of the original file. */
  width: number;
  height: number;
}

export interface Project {
  version: 1;
  id: string;
  name: string;
  canvas: CanvasSettings;
  /** Bottom-most first (index 0 is drawn first). UI lists render this reversed. */
  layers: Layer[];
  assets: Record<AssetId, AssetMeta>;
}

/** Editor UI preferences that are not part of the cover itself (not in undo history). */
export interface ViewSettings {
  /** Active layout starter: its empty slots show as guides and receive newly imported images. */
  layout: SlotLayoutId | null;
  showSafeZone: boolean;
  snapping: boolean;
  /** When false, Transformer distorts freely and shows edge anchors. */
  keepRatio: boolean;
  /** Brush used in draw mode (a preference, not part of the cover). */
  brush: BrushSettings;
}

export type DrawTool = BrushTool | 'eraser';

export interface BrushSettings {
  tool: DrawTool;
  color: string;
  /** Logical px. */
  size: number;
  /** 0..1 */
  opacity: number;
}

export type ExportFormat = 'jpeg' | 'png';
export type ExportSize = 640 | 1080 | 2000 | 3000;
export const EXPORT_SIZES: readonly ExportSize[] = [1080, 640, 2000, 3000];

export interface ExportOptions {
  format: ExportFormat;
  size: ExportSize;
}
