/**
 * "Save as template": turn the current design into a reusable template the user can apply to
 * the next playlist. Photos are NOT kept — each visible photo becomes a slot (position, size,
 * rotation, frame, rounding, shadow, adjustments) that new photos drop into. Text, shapes,
 * drawings and canvas mood are kept as-is. Saved templates are plain JSON in IndexedDB.
 */
import type { CanvasSettings, DrawingLayer, ImageLayer, Layer, Project, ShapeLayer, TextLayer } from '../types/project';
import type { Slot } from './layouts';
import { ProjectFormatError, parseProject, parseSlot } from './projectSchema';
import type { Template, TemplateItem, TextRole, UserTemplateId } from './templates';

export const MAX_SAVED_TEMPLATES = 50;
export const MAX_LABEL = 60;
const MAX_SLOTS = 24;
const USER_ID = /^user-[A-Za-z0-9_-]{1,40}$/;
const ROLES: readonly TextRole[] = ['title', 'kicker', 'body'];

type KeptLayer = ShapeLayer | TextLayer | DrawingLayer;

export interface SavedTemplate {
  id: UserTemplateId;
  label: string;
  createdAt: number;
  canvas: CanvasSettings;
  /** Top-most photo first (the order photos fill them). */
  slots: Slot[];
  /** Bottom-first non-photo layers. */
  layers: KeptLayer[];
  /** Where the photos sit in `layers` (number of layers below them). */
  photoIndex: number;
  /** Text layer id → role, so the next playlist's title lands in the right place. */
  roles: Record<string, TextRole>;
}

export function newUserTemplateId(): UserTemplateId {
  return `user-${crypto.randomUUID().slice(0, 12)}`;
}

function imageToSlot(l: ImageLayer): Slot {
  const circle = Math.abs(l.width - l.height) < 1 && Math.abs(l.cornerRadius - Math.min(l.width, l.height) / 2) < 1;
  return {
    x: l.x,
    y: l.y,
    width: l.width,
    height: l.height,
    rotation: l.rotation,
    style: {
      cornerRadius: circle ? 'circle' : l.cornerRadius,
      ...(l.stroke.width > 0 ? { stroke: { ...l.stroke } } : {}),
      shadow: l.shadow,
      adjustments: { ...l.adjustments },
    },
  };
}

/** Snapshot `doc` as a template. Hidden layers are left out. */
export function captureTemplate(doc: Project, label: string, now = Date.now(), id = newUserTemplateId()): SavedTemplate {
  const visible = doc.layers.filter((l) => l.visible);
  const images = visible.filter((l): l is ImageLayer => l.type === 'image');
  const kept = visible.filter((l): l is KeptLayer => l.type !== 'image');
  const lowestImage = images.length ? doc.layers.indexOf(images[0]) : Infinity;
  const roles: Record<string, TextRole> = {};
  [...kept]
    .reverse()
    .filter((l): l is TextLayer => l.type === 'text')
    .forEach((t, i) => {
      roles[t.id] = i === 0 ? 'title' : i === 1 ? 'kicker' : 'body';
    });
  return {
    id,
    label: label.trim().slice(0, MAX_LABEL) || 'My template',
    createdAt: now,
    canvas: structuredClone(doc.canvas),
    slots: [...images].reverse().map(imageToSlot),
    layers: structuredClone(kept),
    photoIndex: kept.filter((l) => doc.layers.indexOf(l) < lowestImage).length,
    roles,
  };
}

function strip<T extends { id: string; type: string }>(l: T): Omit<T, 'id' | 'type'> {
  const copy: Partial<T> = { ...l };
  delete copy.id;
  delete copy.type;
  return copy as Omit<T, 'id' | 'type'>;
}

/** The gallery/apply form of a saved template. */
export function toTemplate(s: SavedTemplate): Template {
  const items: TemplateItem[] = s.layers.map((l): TemplateItem => {
    if (l.type === 'shape') return { kind: 'shape', props: strip(l) };
    if (l.type === 'text') return { kind: 'text', role: s.roles[l.id] ?? 'body', props: strip(l) };
    const { x, y, width, height, rotation, opacity, blendMode, viewBox, locked } = l;
    return { kind: 'drawing', name: l.name, strokes: l.strokes, props: { x, y, width, height, rotation, opacity, blendMode, viewBox, locked } };
  });
  items.splice(Math.min(s.photoIndex, items.length), 0, { kind: 'photos' });
  const n = s.slots.length;
  return {
    id: s.id,
    category: 'mine',
    label: s.label,
    description: n ? 'Your saved style' : 'Your saved style · no photo frames',
    canvas: s.canvas,
    slots: s.slots,
    items,
  };
}

function parseOne(v: unknown): SavedTemplate {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new ProjectFormatError('template must be an object');
  const o = v as Record<string, unknown>;
  if (typeof o.id !== 'string' || !USER_ID.test(o.id)) throw new ProjectFormatError('bad template id');
  if (typeof o.label !== 'string' || !o.label.trim()) throw new ProjectFormatError('bad template label');
  if (!Array.isArray(o.slots) || o.slots.length > MAX_SLOTS) throw new ProjectFormatError('bad template slots');
  // Canvas + layers get the same strict validation as a stored project; photos are not allowed.
  const body = parseProject({ version: 1, canvas: o.canvas, layers: o.layers, assets: {} });
  const layers = body.layers.filter((l): l is KeptLayer => l.type !== 'image');
  if (layers.length !== body.layers.length) throw new ProjectFormatError('templates cannot contain photos');
  const photoIndex = typeof o.photoIndex === 'number' && Number.isInteger(o.photoIndex) ? Math.max(0, Math.min(layers.length, o.photoIndex)) : layers.length;
  const roles: Record<string, TextRole> = {};
  const rawRoles = typeof o.roles === 'object' && o.roles !== null ? (o.roles as Record<string, unknown>) : {};
  for (const l of layers) {
    const r = rawRoles[l.id];
    if (l.type === 'text' && typeof r === 'string' && (ROLES as readonly string[]).includes(r)) roles[l.id] = r as TextRole;
  }
  return {
    id: o.id as UserTemplateId,
    label: o.label.trim().slice(0, MAX_LABEL),
    createdAt: typeof o.createdAt === 'number' && Number.isFinite(o.createdAt) ? o.createdAt : 0,
    canvas: body.canvas,
    slots: o.slots.map(parseSlot),
    layers,
    photoIndex,
    roles,
  };
}

/** Validate stored templates (untrusted). Bad entries are dropped, not fatal. */
export function parseSavedTemplates(input: unknown): SavedTemplate[] {
  if (!Array.isArray(input)) return [];
  const out: SavedTemplate[] = [];
  const seen = new Set<string>();
  for (const v of input.slice(0, MAX_SAVED_TEMPLATES)) {
    try {
      const t = parseOne(v);
      if (!seen.has(t.id)) {
        seen.add(t.id);
        out.push(t);
      }
    } catch {
      // Skip a corrupt entry; keep the rest.
    }
  }
  return out;
}

/** Layers a saved template keeps (for tests and the save UI's summary). */
export function keptLayerCount(doc: Project): { photos: number; other: number } {
  const visible = doc.layers.filter((l: Layer) => l.visible);
  const photos = visible.filter((l) => l.type === 'image').length;
  return { photos, other: visible.length - photos };
}
