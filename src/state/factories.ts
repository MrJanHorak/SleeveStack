import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_EFFECTS,
  LOGICAL_SIZE,
  type AssetMeta,
  type DrawingLayer,
  type ImageLayer,
  type Project,
  type ShapeLayer,
  type TextLayer,
} from '../types/project';

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
}

export function createEmptyProject(): Project {
  return {
    version: 1,
    id: newId('proj'),
    name: 'Untitled cover',
    canvas: {
      background: { kind: 'solid', color: '#181818' },
      grain: { enabled: false, amount: 0.25 },
      tint: { enabled: false, color: '#ff6a3d', amount: 0.15 },
      effects: structuredClone(DEFAULT_EFFECTS),
    },
    layers: [],
    assets: {},
  };
}

/** Largest frame with the image's aspect ratio that fits inside `maxEdge` logical px. */
export function fitSize(srcW: number, srcH: number, maxEdge: number): { width: number; height: number } {
  const s = maxEdge / Math.max(srcW, srcH);
  return { width: Math.round(srcW * s), height: Math.round(srcH * s) };
}

export function createImageLayer(
  asset: AssetMeta,
  opts: { index?: number; frame?: { x: number; y: number; width: number; height: number } } = {},
): ImageLayer {
  const { index = 0 } = opts;
  // Cascade new images slightly so a multi-select import doesn't stack perfectly.
  const offset = (index % 6) * 28;
  const size = fitSize(asset.width, asset.height, LOGICAL_SIZE * 0.6);
  const frame = opts.frame ?? { x: LOGICAL_SIZE / 2 + offset, y: LOGICAL_SIZE / 2 + offset, ...size };
  return {
    id: newId('img'),
    type: 'image',
    name: asset.name.replace(/\.[a-z0-9]+$/i, '') || 'Image',
    assetId: asset.id,
    ...frame,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blendMode: 'source-over',
    crop: { x: 0, y: 0, width: 1, height: 1 },
    cornerRadius: 0,
    stroke: { width: 0, color: '#ffffff' },
    shadow: false,
    flipX: false,
    flipY: false,
    adjustments: { ...DEFAULT_ADJUSTMENTS },
  };
}

export function createTextLayer(partial: Partial<Omit<TextLayer, 'id' | 'type'>> = {}): TextLayer {
  return {
    id: newId('txt'),
    type: 'text',
    name: 'Text',
    x: LOGICAL_SIZE / 2,
    y: LOGICAL_SIZE / 2,
    width: LOGICAL_SIZE * 0.8,
    height: LOGICAL_SIZE * 0.16,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blendMode: 'source-over',
    text: 'PLAYLIST',
    fontSizePct: 0.12,
    fontFamily: 'Inter, "Helvetica Neue", Arial, system-ui, sans-serif',
    fontStyle: 'bold',
    color: '#ffffff',
    align: 'center',
    letterSpacing: 0,
    lineHeight: 1.05,
    backing: 'none',
    shadow: true,
    ...partial,
  };
}

export function createShapeLayer(partial: Partial<Omit<ShapeLayer, 'id' | 'type'>> = {}): ShapeLayer {
  return {
    id: newId('shp'),
    type: 'shape',
    name: 'Shape',
    x: LOGICAL_SIZE / 2,
    y: LOGICAL_SIZE / 2,
    width: 360,
    height: 360,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blendMode: 'source-over',
    shape: 'rect',
    fill: '#1ed760',
    fillEnabled: true,
    stroke: { width: 0, color: '#ffffff' },
    dashed: false,
    cornerRadius: 0,
    shadow: false,
    ...partial,
  };
}

/** A new drawing spans the whole canvas; its viewBox matches the logical canvas 1:1. */
export function createDrawingLayer(index = 0): DrawingLayer {
  return {
    id: newId('drw'),
    type: 'drawing',
    name: index ? `Drawing ${index + 1}` : 'Drawing',
    x: LOGICAL_SIZE / 2,
    y: LOGICAL_SIZE / 2,
    width: LOGICAL_SIZE,
    height: LOGICAL_SIZE,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    blendMode: 'source-over',
    viewBox: { width: LOGICAL_SIZE, height: LOGICAL_SIZE },
    strokes: [],
  };
}
