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
import type { AssetMeta, CanvasSettings, ImageLayer, Layer, LayerId, Project, TextLayer, ViewSettings } from '../types/project';
import { createEmptyProject, newId } from './factories';

export const HISTORY_LIMIT = 100;

export type ZOrderOp = 'front' | 'back' | 'forward' | 'backward';

export type ImagePatch = Partial<Omit<ImageLayer, 'id' | 'type'>>;
export type TextPatch = Partial<Omit<TextLayer, 'id' | 'type'>>;
export type LayerPatch = ImagePatch | TextPatch;

export interface EditorState {
  doc: Project;
  past: Project[];
  future: Project[];
  /** Doc as it was before an uncommitted (transient) interaction began. */
  pendingBase: Project | null;
  selectedId: LayerId | null;
  view: ViewSettings;
}

export type EditorAction =
  | { type: 'addLayers'; layers: Layer[]; assets?: AssetMeta[]; select?: boolean }
  | { type: 'updateLayer'; id: LayerId; patch: LayerPatch; commit: boolean }
  | { type: 'updateLayers'; patches: { id: LayerId; patch: LayerPatch }[]; commit: boolean }
  | { type: 'setCanvas'; patch: Partial<CanvasSettings>; commit: boolean }
  | { type: 'commit' }
  | { type: 'renameProject'; name: string }
  | { type: 'moveLayer'; fromIndex: number; toIndex: number }
  | { type: 'zOrder'; id: LayerId; op: ZOrderOp }
  | { type: 'deleteLayer'; id: LayerId }
  | { type: 'duplicateLayer'; id: LayerId }
  | { type: 'select'; id: LayerId | null }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'loadProject'; doc: Project }
  | { type: 'newProject' }
  | { type: 'setView'; patch: Partial<ViewSettings> };

export function createInitialState(doc: Project = createEmptyProject()): EditorState {
  return {
    doc,
    past: [],
    future: [],
    pendingBase: null,
    selectedId: null,
    view: { showSafeZone: false, snapping: true, keepRatio: true },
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

function zOrderTarget(op: ZOrderOp, index: number, count: number): number {
  switch (op) {
    case 'front':
      return count - 1;
    case 'back':
      return 0;
    case 'forward':
      return Math.min(count - 1, index + 1);
    case 'backward':
      return Math.max(0, index - 1);
  }
}

function keepSelection(state: EditorState): EditorState {
  const { selectedId, doc } = state;
  if (selectedId && !doc.layers.some((l) => l.id === selectedId)) return { ...state, selectedId: null };
  return state;
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'addLayers': {
      if (action.layers.length === 0) return state;
      const assets = { ...state.doc.assets };
      for (const a of action.assets ?? []) assets[a.id] = a;
      const doc: Project = { ...state.doc, assets, layers: [...state.doc.layers, ...action.layers] };
      const next = commitDoc(state, doc);
      return action.select === false ? next : { ...next, selectedId: action.layers[action.layers.length - 1].id };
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
      const layers = state.doc.layers;
      const index = layers.findIndex((l) => l.id === action.id);
      if (index < 0) return state;
      const target = zOrderTarget(action.op, index, layers.length);
      if (target === index) return state;
      return commitDoc(state, withLayers(state.doc, moveIndex(layers, index, target)));
    }

    case 'deleteLayer': {
      const layers = state.doc.layers.filter((l) => l.id !== action.id);
      if (layers.length === state.doc.layers.length) return state;
      return keepSelection(commitDoc(state, pruneAssets(withLayers(state.doc, layers))));
    }

    case 'duplicateLayer': {
      const layers = state.doc.layers;
      const index = layers.findIndex((l) => l.id === action.id);
      if (index < 0) return state;
      const src = layers[index];
      const copy: Layer = {
        ...structuredClone(src),
        id: newId(src.type === 'image' ? 'img' : 'txt'),
        name: `${src.name} copy`,
        x: src.x + 24,
        y: src.y + 24,
        locked: false,
      };
      const next = layers.slice();
      next.splice(index + 1, 0, copy);
      return { ...commitDoc(state, withLayers(state.doc, next)), selectedId: copy.id };
    }

    case 'select':
      return state.selectedId === action.id ? state : { ...state, selectedId: action.id };

    case 'undo': {
      const s = state.pendingBase ? commitDoc(state, state.doc) : state;
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return keepSelection({ ...s, doc: prev, past: s.past.slice(0, -1), future: [s.doc, ...s.future] });
    }

    case 'redo': {
      const s = state.pendingBase ? commitDoc(state, state.doc) : state;
      const [next, ...rest] = s.future;
      if (!next) return s;
      return keepSelection({ ...s, doc: next, past: [...s.past, s.doc].slice(-HISTORY_LIMIT), future: rest });
    }

    case 'loadProject':
      return { ...createInitialState(action.doc), view: state.view };

    case 'newProject':
      return { ...createInitialState(), view: state.view };

    case 'setView':
      return { ...state, view: { ...state.view, ...action.patch } };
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
