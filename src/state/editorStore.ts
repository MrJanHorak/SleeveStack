/**
 * Pure editor reducer with snapshot-based undo/redo.
 *
 * History holds whole `Project` JSON snapshots (layer transforms, order, filters, text,
 * canvas settings, asset *metadata*). Image bytes are never part of it.
 *
 * Interactions that fire continuously (sliders, colour pickers) dispatch with `commit: false`;
 * the first such update remembers the pre-interaction doc in `pendingBase`, and a later
 * `commit` action pushes exactly one history entry for the whole gesture.
 * Canvas drags/transforms dispatch only on dragend/transformend with `commit: true`.
 */
import { LOGICAL_SIZE, type AssetMeta, type CanvasSettings, type DrawingLayer, type ImageLayer, type Layer, type LayerId, type Project, type ShapeLayer, type TextLayer, type ViewSettings } from '../types/project';
import { cropCenter, cropZoom, isStretched, makeCrop } from '../utils/cropMath';
import { alignPatches, distributePatches, type AlignOp, type DistributeAxis } from '../utils/align';
import { placeInSlot } from '../utils/layouts';
import { slotsFor, type SlotLayoutId } from '../utils/templates';
import { createDrawingLayer, createEmptyProject, newId } from './factories';

export const HISTORY_LIMIT = 100;

export type ZOrderOp = 'front' | 'back' | 'forward' | 'backward';
export type QuickLayout = 'center' | 'fit' | 'fill';

export type ImagePatch = Partial<Omit<ImageLayer, 'id' | 'type'>>;
export type TextPatch = Partial<Omit<TextLayer, 'id' | 'type'>>;
export type DrawingPatch = Partial<Omit<DrawingLayer, 'id' | 'type'>>;
export type ShapePatch = Partial<Omit<ShapeLayer, 'id' | 'type'>>;
export type LayerPatch = ImagePatch | TextPatch | DrawingPatch | ShapePatch;

export interface EditorState {
  doc: Project;
  past: Project[];
  future: Project[];
  /** Doc as it was before an uncommitted (transient) interaction began. */
  pendingBase: Project | null;
  /** Primary selection (Inspector, crop, draw, Transformer anchor of a single layer). */
  selectedId: LayerId | null;
  /**
   * Every selected layer, bottom-first stack order irrelevant. Always contains `selectedId` when
   * that is set, and is empty when it is not (`normalizeSelection` keeps this true).
   */
  selectedIds: LayerId[];
  /** Image layer currently in crop mode (its crop edits form one transient gesture). */
  cropId: LayerId | null;
  /** Drawing layer receiving brush strokes (draw mode). */
  drawId: LayerId | null;
  view: ViewSettings;
}

export type EditorAction =
  /** `index`: insert position in the bottom-first stack (default: on top). */
  | { type: 'addLayers'; layers: Layer[]; assets?: AssetMeta[]; select?: boolean; index?: number }
  | { type: 'updateLayer'; id: LayerId; patch: LayerPatch; commit: boolean }
  | { type: 'updateLayers'; patches: { id: LayerId; patch: LayerPatch }[]; commit: boolean }
  | { type: 'setCanvas'; patch: Partial<CanvasSettings>; commit: boolean }
  | { type: 'commit' }
  | { type: 'revert' }
  | { type: 'enterCrop'; id: LayerId }
  | { type: 'exitCrop'; apply: boolean }
  | { type: 'quickLayout'; id: LayerId; mode: QuickLayout }
  | { type: 'enterDraw'; id?: LayerId }
  | { type: 'exitDraw' }
  | { type: 'renameProject'; name: string }
  | { type: 'moveLayer'; fromIndex: number; toIndex: number }
  /** Moves every listed layer, keeping their relative order. */
  | { type: 'zOrder'; ids: LayerId[]; op: ZOrderOp }
  | { type: 'deleteLayer'; id: LayerId }
  | { type: 'deleteLayers'; ids: LayerId[] }
  | { type: 'duplicateLayer'; id: LayerId }
  | { type: 'duplicateLayers'; ids: LayerId[] }
  /** `toggle` adds/removes `id` from a multi-selection (Shift/Ctrl/Cmd-click). */
  | { type: 'select'; id: LayerId | null; mode?: 'replace' | 'toggle' }
  /** Marquee / select all. `add` keeps the current selection. The last id becomes primary. */
  | { type: 'selectMany'; ids: LayerId[]; add?: boolean }
  /** Align / distribute the unlocked selected layers (one selected layer aligns to the canvas). */
  | { type: 'align'; op: AlignOp }
  | { type: 'distribute'; axis: DistributeAxis }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'loadProject'; doc: Project }
  | { type: 'newProject' }
  | { type: 'setView'; patch: Partial<ViewSettings> }
  | { type: 'setBrush'; patch: Partial<ViewSettings['brush']> }
  | { type: 'applyLayout'; layout: SlotLayoutId | null }
  /** Replace the whole stack + canvas with a prepared template (one undo step). */
  | { type: 'applyTemplate'; layout: SlotLayoutId | null; canvas: CanvasSettings; layers: Layer[] };

export function createInitialState(doc: Project = createEmptyProject()): EditorState {
  return {
    doc,
    past: [],
    future: [],
    pendingBase: null,
    selectedId: null,
    selectedIds: [],
    cropId: null,
    drawId: null,
    view: {
      layout: null,
      showSafeZone: false,
      snapping: true,
      keepRatio: true,
      brush: { tool: 'pen', color: '#ffffff', size: 12, opacity: 1 },
    },
  };
}

/** Replace `doc` and record one history entry (base = doc before the gesture). */
function commitDoc(state: EditorState, doc: Project): EditorState {
  const base = state.pendingBase ?? state.doc;
  if (base === doc) return { ...state, pendingBase: null };
  return {
    ...state,
    doc,
    past: [...state.past, base].slice(-HISTORY_LIMIT),
    future: [],
    pendingBase: null,
  };
}

/** Replace `doc` without a history entry, remembering where the gesture started. */
function transientDoc(state: EditorState, doc: Project): EditorState {
  return { ...state, doc, pendingBase: state.pendingBase ?? state.doc };
}

function apply(state: EditorState, doc: Project, commit: boolean): EditorState {
  return commit ? commitDoc(state, doc) : transientDoc(state, doc);
}

function patchLayer(layer: Layer, patch: LayerPatch): Layer {
  // Patches are validated by the action type at the call site; merging keeps the discriminant.
  return { ...layer, ...patch, id: layer.id, type: layer.type } as Layer;
}

function withLayers(doc: Project, layers: Layer[]): Project {
  return { ...doc, layers };
}

/** Drop asset metadata no longer referenced by any image layer in this doc. */
function pruneAssets(doc: Project): Project {
  const used = new Set(doc.layers.flatMap((l) => (l.type === 'image' ? [l.assetId] : [])));
  const keys = Object.keys(doc.assets);
  if (keys.every((k) => used.has(k))) return doc;
  const assets: Project['assets'] = {};
  for (const k of keys) if (used.has(k)) assets[k] = doc.assets[k];
  return { ...doc, assets };
}

export function moveIndex<T>(arr: readonly T[], from: number, to: number): T[] {
  const next = arr.slice();
  if (from < 0 || from >= next.length) return next;
  const clamped = Math.max(0, Math.min(next.length - 1, to));
  const [item] = next.splice(from, 1);
  next.splice(clamped, 0, item);
  return next;
}

/**
 * Restack `ids` (bottom-first array). front/back move the group to the top/bottom keeping its
 * internal order; forward/backward step each selected layer past its next unselected neighbour.
 */
export function zOrderLayers<T extends { id: LayerId }>(layers: readonly T[], ids: readonly LayerId[], op: ZOrderOp): T[] {
  const set = new Set(ids);
  const picked = layers.filter((l) => set.has(l.id));
  if (picked.length === 0) return layers.slice();
  const rest = layers.filter((l) => !set.has(l.id));
  if (op === 'front') return [...rest, ...picked];
  if (op === 'back') return [...picked, ...rest];
  const next = layers.slice();
  if (op === 'forward') {
    for (let i = next.length - 2; i >= 0; i--) {
      if (set.has(next[i].id) && !set.has(next[i + 1].id)) [next[i], next[i + 1]] = [next[i + 1], next[i]];
    }
  } else {
    for (let i = 1; i < next.length; i++) {
      if (set.has(next[i].id) && !set.has(next[i - 1].id)) [next[i], next[i - 1]] = [next[i - 1], next[i]];
    }
  }
  return next;
}

const sameOrder = (a: readonly { id: LayerId }[], b: readonly { id: LayerId }[]) => a.every((l, i) => l.id === b[i].id);

/**
 * Keep `selectedIds` consistent with `selectedId` after any action: drop missing ids, collapse to
 * the primary in crop/draw mode or when the primary is set outside the multi-selection.
 */
export function normalizeSelection(state: EditorState): EditorState {
  const { selectedId, selectedIds } = state;
  if (!selectedId) return selectedIds.length ? { ...state, selectedIds: [] } : state;
  if (state.cropId || state.drawId || !selectedIds.includes(selectedId)) {
    return selectedIds.length === 1 && selectedIds[0] === selectedId ? state : { ...state, selectedIds: [selectedId] };
  }
  const present = selectedIds.filter((id) => state.doc.layers.some((l) => l.id === id));
  return present.length === selectedIds.length ? state : { ...state, selectedIds: present };
}

/** Selected layers in stack order (bottom-first). */
export function selectedLayers(state: EditorState): Layer[] {
  const set = new Set(state.selectedIds);
  return state.doc.layers.filter((l) => set.has(l.id));
}

function keepSelection(state: EditorState): EditorState {
  const { selectedId, cropId, doc } = state;
  let s = state;
  if (selectedId && !doc.layers.some((l) => l.id === selectedId)) s = { ...s, selectedId: null };
  if (cropId && !doc.layers.some((l) => l.id === cropId)) s = { ...s, cropId: null };
  if (s.drawId && !doc.layers.some((l) => l.id === s.drawId)) s = { ...s, drawId: null };
  return s;
}

/**
 * Leave draw mode. A drawing created for this session that never received a stroke is discarded
 * without a trace (its creation was only ever transient).
 */
function endDraw(state: EditorState): EditorState {
  if (!state.drawId) return state;
  const s = { ...state, drawId: null };
  const layer = s.doc.layers.find((l) => l.id === state.drawId);
  const unborn = s.pendingBase && !s.pendingBase.layers.some((l) => l.id === state.drawId);
  if (layer?.type === 'drawing' && layer.strokes.length === 0 && unborn && s.pendingBase) {
    return { ...s, doc: s.pendingBase, pendingBase: null, selectedId: s.selectedId === state.drawId ? null : s.selectedId };
  }
  return s.pendingBase ? commitDoc(s, s.doc) : s;
}

/** Leave crop mode, keeping (apply) or discarding the crop gesture. */
function endCrop(state: EditorState, apply: boolean): EditorState {
  if (!state.cropId) return state;
  const s = { ...state, cropId: null };
  if (!state.pendingBase) return s;
  return apply ? commitDoc(s, s.doc) : { ...s, doc: state.pendingBase, pendingBase: null };
}

function quickLayout(doc: Project, layer: Layer, mode: QuickLayout): Partial<ImageLayer> {
  const c = LOGICAL_SIZE / 2;
  if (mode === 'center') return { x: c, y: c };
  if (mode === 'fit') {
    const s = LOGICAL_SIZE / Math.max(layer.width, layer.height);
    return { x: c, y: c, rotation: 0, width: layer.width * s, height: layer.height * s };
  }
  // fill (cover): frame = whole canvas; image layers re-crop so nothing stretches.
  const patch: Partial<ImageLayer> = { x: c, y: c, rotation: 0, width: LOGICAL_SIZE, height: LOGICAL_SIZE };
  if (layer.type === 'image') {
    const meta = doc.assets[layer.assetId];
    if (meta) patch.crop = makeCrop(meta.width, meta.height, LOGICAL_SIZE, LOGICAL_SIZE, 1, cropCenter(layer.crop));
  }
  return patch;
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  return normalizeSelection(reduce(state, action));
}

function duplicateIds(state: EditorState, ids: readonly LayerId[]): EditorState {
  const set = new Set(ids);
  const copies: LayerId[] = [];
  const next: Layer[] = [];
  for (const src of state.doc.layers) {
    next.push(src);
    if (!set.has(src.id)) continue;
    const copy: Layer = {
      ...structuredClone(src),
      id: newId(src.type === 'image' ? 'img' : 'txt'),
      name: `${src.name} copy`,
      x: src.x + 24,
      y: src.y + 24,
      locked: false,
    };
    next.push(copy);
    copies.push(copy.id);
  }
  if (!copies.length) return state;
  return { ...commitDoc(state, withLayers(state.doc, next)), selectedId: copies[copies.length - 1], selectedIds: copies };
}

function reduce(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'addLayers': {
      if (action.layers.length === 0) return state;
      const assets = { ...state.doc.assets };
      for (const a of action.assets ?? []) assets[a.id] = a;
      const layers = [...state.doc.layers];
      const at = action.index === undefined ? layers.length : Math.max(0, Math.min(layers.length, Math.round(action.index)));
      layers.splice(at, 0, ...action.layers);
      const doc: Project = { ...state.doc, assets, layers };
      const next = commitDoc(state, doc);
      return action.select === false ? next : { ...next, selectedId: action.layers[action.layers.length - 1].id, selectedIds: [action.layers[action.layers.length - 1].id] };
    }

    case 'updateLayer':
      return reduceUpdates(state, [{ id: action.id, patch: action.patch }], action.commit);

    case 'updateLayers':
      return reduceUpdates(state, action.patches, action.commit);

    case 'setCanvas':
      return apply(state, { ...state.doc, canvas: { ...state.doc.canvas, ...action.patch } }, action.commit);

    case 'commit':
      return state.pendingBase ? commitDoc(state, state.doc) : state;

    case 'renameProject':
      if (action.name === state.doc.name) return state;
      return commitDoc(state, { ...state.doc, name: action.name });

    case 'moveLayer': {
      const { fromIndex, toIndex } = action;
      if (fromIndex === toIndex) return state;
      return commitDoc(state, withLayers(state.doc, moveIndex(state.doc.layers, fromIndex, toIndex)));
    }

    case 'zOrder': {
      const layers = zOrderLayers(state.doc.layers, action.ids, action.op);
      if (sameOrder(layers, state.doc.layers)) return state;
      return commitDoc(state, withLayers(state.doc, layers));
    }

    case 'deleteLayer':
    case 'deleteLayers': {
      const ids = new Set(action.type === 'deleteLayer' ? [action.id] : action.ids);
      const layers = state.doc.layers.filter((l) => !ids.has(l.id));
      if (layers.length === state.doc.layers.length) return state;
      const s = keepSelection(commitDoc(state, pruneAssets(withLayers(state.doc, layers))));
      return { ...s, selectedIds: s.selectedIds.filter((id) => !ids.has(id)) };
    }

    case 'duplicateLayer':
      return duplicateIds(state, [action.id]);

    case 'duplicateLayers':
      return duplicateIds(state, action.ids);

    case 'select': {
      if (action.mode === 'toggle' && action.id) {
        if (state.cropId || state.drawId) return state;
        const id = action.id;
        if (state.selectedIds.includes(id)) {
          const rest = state.selectedIds.filter((x) => x !== id);
          return { ...state, selectedIds: rest, selectedId: state.selectedId === id ? (rest[rest.length - 1] ?? null) : state.selectedId };
        }
        return { ...state, selectedIds: [...state.selectedIds, id], selectedId: id };
      }
      if (state.selectedId === action.id && state.selectedIds.length <= 1) return state;
      let s = state.cropId && state.cropId !== action.id ? endCrop(state, true) : state;
      if (s.drawId && s.drawId !== action.id) s = endDraw(s);
      return { ...s, selectedId: action.id, selectedIds: action.id ? [action.id] : [] };
    }

    case 'selectMany': {
      const known = new Set(state.doc.layers.map((l) => l.id));
      const ids = [...(action.add ? state.selectedIds : []), ...action.ids.filter((id) => known.has(id))];
      const unique = [...new Set(ids)];
      if (!unique.length && !state.selectedId) return state;
      const s = endDraw(endCrop(state, true));
      return { ...s, selectedIds: unique, selectedId: unique[unique.length - 1] ?? null };
    }

    case 'align':
    case 'distribute': {
      const movable = selectedLayers(state).filter((l) => !l.locked);
      const patches = action.type === 'align' ? alignPatches(movable, action.op) : distributePatches(movable, action.axis);
      return patches.length ? reduceUpdates(state, patches, true) : state;
    }

    case 'revert':
      return state.pendingBase ? { ...state, doc: state.pendingBase, pendingBase: null } : state;

    case 'enterCrop': {
      const layer = state.doc.layers.find((l) => l.id === action.id);
      if (!layer || layer.type !== 'image' || layer.locked) return state;
      let s: EditorState = { ...endCrop(state, true), cropId: layer.id, selectedId: layer.id };
      // A freely-distorted frame gets a no-stretch crop when cropping starts (part of the same gesture).
      const meta = s.doc.assets[layer.assetId];
      if (meta && isStretched(layer.crop, meta.width, meta.height, layer.width, layer.height)) {
        const zoom = Math.max(1, cropZoom(layer.crop, meta.width, meta.height, layer.width, layer.height));
        const crop = makeCrop(meta.width, meta.height, layer.width, layer.height, zoom, cropCenter(layer.crop));
        s = reduceUpdates(s, [{ id: layer.id, patch: { crop } }], false);
      }
      return s;
    }

    case 'exitCrop':
      return endCrop(state, action.apply);

    case 'enterDraw': {
      const s = endDraw(endCrop(state, true));
      const target = action.id ? s.doc.layers.find((l) => l.id === action.id) : undefined;
      if (target) {
        if (target.type !== 'drawing' || target.locked) return s;
        return { ...s, drawId: target.id, selectedId: target.id };
      }
      // New drawing on top. Its creation stays transient until the first stroke commits.
      const layer = createDrawingLayer(s.doc.layers.filter((l) => l.type === 'drawing').length);
      return { ...transientDoc(s, withLayers(s.doc, [...s.doc.layers, layer])), drawId: layer.id, selectedId: layer.id };
    }

    case 'exitDraw':
      return endDraw(state);

    case 'quickLayout': {
      const layer = state.doc.layers.find((l) => l.id === action.id);
      if (!layer) return state;
      return reduceUpdates(endCrop(state, true), [{ id: layer.id, patch: quickLayout(state.doc, layer, action.mode) }], true);
    }

    case 'undo': {
      const d0 = state.cropId ? endCrop(state, true) : state;
      // An untouched new drawing is simply discarded; otherwise stay in draw mode across undo.
      const d1 = endDraw(d0);
      if (d0.drawId && d1.doc !== d0.doc && d1.past === d0.past) return d1;
      const s0 = { ...d1, drawId: d0.drawId };
      const s = s0.pendingBase ? commitDoc(s0, s0.doc) : s0;
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return keepSelection({ ...s, doc: prev, past: s.past.slice(0, -1), future: [s.doc, ...s.future] });
    }

    case 'redo': {
      const d0 = state.cropId ? endCrop(state, true) : state;
      // An untouched new drawing is simply discarded; otherwise stay in draw mode across undo.
      const d1 = endDraw(d0);
      if (d0.drawId && d1.doc !== d0.doc && d1.past === d0.past) return d1;
      const s0 = { ...d1, drawId: d0.drawId };
      const s = s0.pendingBase ? commitDoc(s0, s0.doc) : s0;
      const [next, ...rest] = s.future;
      if (!next) return s;
      return keepSelection({ ...s, doc: next, past: [...s.past, s.doc].slice(-HISTORY_LIMIT), future: rest });
    }

    // A different document: keep view prefs (guides, snapping, brush) but not its layout slots.
    case 'loadProject':
      return { ...createInitialState(action.doc), view: { ...state.view, layout: null } };

    case 'newProject':
      return { ...createInitialState(), view: { ...state.view, layout: null } };

    case 'setView':
      return { ...state, view: { ...state.view, ...action.patch } };

    case 'setBrush':
      return { ...state, view: { ...state.view, brush: { ...state.view.brush, ...action.patch } } };

    case 'applyLayout': {
      const s = { ...endCrop(state, true), view: { ...state.view, layout: action.layout } };
      if (!action.layout) return s;
      const slots = slotsFor(action.layout);
      // Fill slots in panel order (top-most layer first); extra images are left untouched.
      const images = s.doc.layers.filter((l): l is ImageLayer => l.type === 'image').reverse();
      const patches = images.slice(0, slots.length).map((l, i) => ({
        id: l.id,
        patch: placeInSlot(l, s.doc.assets[l.assetId], slots[i]),
      }));
      return patches.length ? reduceUpdates(s, patches, true) : s;
    }

    case 'applyTemplate': {
      const s = endDraw(endCrop(state, true));
      const base = s.pendingBase ? commitDoc(s, s.doc) : s;
      return {
        ...commitDoc(base, pruneAssets({ ...base.doc, canvas: action.canvas, layers: action.layers })),
        selectedId: null,
        view: { ...base.view, layout: action.layout },
      };
    }
  }
}

function reduceUpdates(state: EditorState, patches: { id: LayerId; patch: LayerPatch }[], commit: boolean): EditorState {
  const byId = new Map(patches.map((p) => [p.id, p.patch]));
  let changed = false;
  const layers = state.doc.layers.map((l) => {
    const patch = byId.get(l.id);
    if (!patch) return l;
    changed = true;
    return patchLayer(l, patch);
  });
  if (!changed) return state;
  return apply(state, withLayers(state.doc, layers), commit);
}

/** Every asset id referenced by the live doc or anything reachable via undo/redo. */
export function referencedAssetIds(state: EditorState): Set<string> {
  const ids = new Set<string>();
  const docs = [state.doc, ...state.past, ...state.future];
  if (state.pendingBase) docs.push(state.pendingBase);
  for (const d of docs) for (const l of d.layers) if (l.type === 'image') ids.add(l.assetId);
  return ids;
}

export function selectedLayer(state: EditorState): Layer | null {
  return state.doc.layers.find((l) => l.id === state.selectedId) ?? null;
}
