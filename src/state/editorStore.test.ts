import { describe, expect, it } from 'vitest';
import type { AssetMeta } from '../types/project';
import { createImageLayer } from './factories';
import { HISTORY_LIMIT, createInitialState, editorReducer, referencedAssetIds, type EditorState } from './editorStore';

const asset = (id: string): AssetMeta => ({ id, name: `${id}.jpg`, mimeType: 'image/jpeg', width: 2000, height: 1000 });

function withTwoLayers(): EditorState {
  const a = createImageLayer(asset('a'));
  const b = createImageLayer(asset('b'));
  return editorReducer(createInitialState(), { type: 'addLayers', layers: [a, b], assets: [asset('a'), asset('b')] });
}

describe('editorReducer history', () => {
  it('commits one entry per committed update and undoes/redoes exactly', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    s = editorReducer(s, { type: 'updateLayer', id, patch: { x: 100, y: 200, rotation: 30 }, commit: true });
    expect(s.past).toHaveLength(2);
    s = editorReducer(s, { type: 'undo' });
    expect(s.doc.layers[0]).toMatchObject({ x: 540, y: 540, rotation: 0 });
    s = editorReducer(s, { type: 'redo' });
    expect(s.doc.layers[0]).toMatchObject({ x: 100, y: 200, rotation: 30 });
  });

  it('collapses transient updates into a single entry on commit', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    const before = s.past.length;
    for (const o of [0.9, 0.7, 0.5]) s = editorReducer(s, { type: 'updateLayer', id, patch: { opacity: o }, commit: false });
    expect(s.past).toHaveLength(before);
    s = editorReducer(s, { type: 'commit' });
    expect(s.past).toHaveLength(before + 1);
    s = editorReducer(s, { type: 'undo' });
    expect(s.doc.layers[0].opacity).toBe(1);
  });

  it('caps history length', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) s = editorReducer(s, { type: 'updateLayer', id, patch: { x: i }, commit: true });
    expect(s.past).toHaveLength(HISTORY_LIMIT);
  });

  it('clears redo stack on a new commit', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    s = editorReducer(s, { type: 'updateLayer', id, patch: { x: 1 }, commit: true });
    s = editorReducer(s, { type: 'undo' });
    expect(s.future).toHaveLength(1);
    s = editorReducer(s, { type: 'updateLayer', id, patch: { x: 2 }, commit: true });
    expect(s.future).toHaveLength(0);
  });
});

describe('crop mode and quick layouts', () => {
  it('normalizes a stretched crop on enter, and cancel restores the original', () => {
    let s = withTwoLayers(); // 2000×1000 assets, frames keep that ratio
    const id = s.doc.layers[0].id;
    s = editorReducer(s, { type: 'updateLayer', id, patch: { width: 300, height: 300 }, commit: true }); // distorted
    const before = s.doc.layers[0];
    s = editorReducer(s, { type: 'enterCrop', id });
    expect(s.cropId).toBe(id);
    const cropped = s.doc.layers[0];
    expect(cropped.type === 'image' && cropped.crop.width).toBeCloseTo(0.5);
    s = editorReducer(s, { type: 'exitCrop', apply: false });
    expect(s.cropId).toBeNull();
    expect(s.doc.layers[0]).toEqual(before);
  });

  it('applying a crop gesture is one undo step', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    const past = s.past.length;
    s = editorReducer(s, { type: 'enterCrop', id });
    for (const x of [0.1, 0.2]) s = editorReducer(s, { type: 'updateLayer', id, patch: { crop: { x, y: 0, width: 0.5, height: 1 } }, commit: false });
    s = editorReducer(s, { type: 'exitCrop', apply: true });
    expect(s.past).toHaveLength(past + 1);
    s = editorReducer(s, { type: 'undo' });
    const l = s.doc.layers[0];
    expect(l.type === 'image' && l.crop.x).toBe(0);
  });

  it('fill canvas makes a full-bleed, unstretched frame', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    s = editorReducer(s, { type: 'quickLayout', id, mode: 'fill' });
    const l = s.doc.layers[0];
    expect(l).toMatchObject({ x: 540, y: 540, width: 1080, height: 1080, rotation: 0 });
    expect(l.type === 'image' && l.crop).toEqual({ x: 0.25, y: 0, width: 0.5, height: 1 });
  });
});

describe('editorReducer layer ops', () => {
  it('z-order ops move layers within bounds', () => {
    let s = withTwoLayers();
    const [bottom, top] = s.doc.layers.map((l) => l.id);
    s = editorReducer(s, { type: 'zOrder', ids: [bottom], op: 'front' });
    expect(s.doc.layers.map((l) => l.id)).toEqual([top, bottom]);
    const unchanged = editorReducer(s, { type: 'zOrder', ids: [bottom], op: 'forward' });
    expect(unchanged).toBe(s);
  });

  it('delete prunes unused asset metadata but undo restores it and keeps it referenced', () => {
    let s = withTwoLayers();
    const id = s.doc.layers[0].id;
    s = editorReducer(s, { type: 'select', id });
    s = editorReducer(s, { type: 'deleteLayer', id });
    expect(s.selectedId).toBeNull();
    expect(Object.keys(s.doc.assets)).toEqual(['b']);
    expect(referencedAssetIds(s).has('a')).toBe(true); // still reachable via undo
    s = editorReducer(s, { type: 'undo' });
    expect(Object.keys(s.doc.assets).sort()).toEqual(['a', 'b']);
  });

  it('duplicate inserts above the source with a new id and selects it', () => {
    let s = withTwoLayers();
    const src = s.doc.layers[0];
    s = editorReducer(s, { type: 'duplicateLayer', id: src.id });
    expect(s.doc.layers).toHaveLength(3);
    expect(s.doc.layers[1].id).not.toBe(src.id);
    expect(s.doc.layers[1]).toMatchObject({ x: src.x + 24, name: `${src.name} copy` });
    expect(s.selectedId).toBe(s.doc.layers[1].id);
  });
});

describe('draw mode', () => {
  const stroke = { tool: 'pen' as const, color: '#ffffff', width: 12, opacity: 1, points: [0, 0, 100, 100] };
  const drawing = (s: EditorState) => {
    const l = s.doc.layers.find((x) => x.id === s.drawId);
    if (l?.type !== 'drawing') throw new Error('no drawing');
    return l;
  };

  it('discards a new drawing that never got a stroke, leaving no history', () => {
    const s0 = withTwoLayers();
    let s = editorReducer(s0, { type: 'enterDraw' });
    expect(s.doc.layers).toHaveLength(3);
    expect(s.selectedId).toBe(s.drawId);
    s = editorReducer(s, { type: 'exitDraw' });
    expect(s.doc).toBe(s0.doc);
    expect(s.past).toBe(s0.past);
    expect(s.drawId).toBeNull();
  });

  it('commits the new layer and its first stroke as one undo step, one step per stroke after', () => {
    const s0 = withTwoLayers();
    let s = editorReducer(s0, { type: 'enterDraw' });
    const id = drawing(s).id;
    s = editorReducer(s, { type: 'updateLayer', id, patch: { strokes: [stroke] }, commit: true });
    expect(s.past).toHaveLength(s0.past.length + 1);
    s = editorReducer(s, { type: 'updateLayer', id, patch: { strokes: [stroke, stroke] }, commit: true });
    // Undo keeps draw mode and removes only the last stroke.
    s = editorReducer(s, { type: 'undo' });
    expect(s.drawId).toBe(id);
    expect(drawing(s).strokes).toHaveLength(1);
    // Undoing the first stroke removes the layer and leaves draw mode.
    s = editorReducer(s, { type: 'undo' });
    expect(s.doc.layers).toHaveLength(2);
    expect(s.drawId).toBeNull();
  });

  it('undo during an untouched new drawing just discards it', () => {
    const s0 = withTwoLayers();
    let s = editorReducer(s0, { type: 'enterDraw' });
    s = editorReducer(s, { type: 'undo' });
    expect(s.doc).toBe(s0.doc);
    expect(s.future).toHaveLength(0);
  });

  it('selecting another layer leaves draw mode; locked or non-drawing targets are refused', () => {
    let s = withTwoLayers();
    const img = s.doc.layers[0].id;
    expect(editorReducer(s, { type: 'enterDraw', id: img }).drawId).toBeNull();
    s = editorReducer(s, { type: 'enterDraw' });
    s = editorReducer(s, { type: 'updateLayer', id: s.drawId ?? '', patch: { strokes: [stroke] }, commit: true });
    s = editorReducer(s, { type: 'select', id: img });
    expect(s.drawId).toBeNull();
    expect(s.doc.layers).toHaveLength(3);
  });
});

describe('editorReducer multi-select', () => {
  const threeLayers = () => {
    const ls = ['a', 'b', 'c'].map((k) => createImageLayer(asset(k)));
    return editorReducer(createInitialState(), { type: 'addLayers', layers: ls, assets: ['a', 'b', 'c'].map(asset) });
  };

  it('toggles layers in and out, keeping a primary', () => {
    let s = threeLayers();
    const [a, b, c] = s.doc.layers.map((l) => l.id);
    s = editorReducer(s, { type: 'select', id: a });
    s = editorReducer(s, { type: 'select', id: c, mode: 'toggle' });
    expect(s.selectedIds).toEqual([a, c]);
    expect(s.selectedId).toBe(c);
    s = editorReducer(s, { type: 'select', id: c, mode: 'toggle' });
    expect(s.selectedIds).toEqual([a]);
    expect(s.selectedId).toBe(a);
    s = editorReducer(s, { type: 'selectMany', ids: [b, c], add: true });
    expect(s.selectedIds).toEqual([a, b, c]);
    s = editorReducer(s, { type: 'select', id: b });
    expect(s.selectedIds).toEqual([b]);
    s = editorReducer(s, { type: 'select', id: null });
    expect(s.selectedIds).toEqual([]);
  });

  it('deletes and duplicates the whole selection in one undo step', () => {
    let s = threeLayers();
    const [a, b, c] = s.doc.layers.map((l) => l.id);
    s = editorReducer(s, { type: 'selectMany', ids: [a, c] });
    const before = s.past.length;
    s = editorReducer(s, { type: 'duplicateLayers', ids: s.selectedIds });
    expect(s.doc.layers).toHaveLength(5);
    expect(s.past.length).toBe(before + 1);
    expect(s.selectedIds).toHaveLength(2);
    expect(s.selectedIds).not.toContain(a);
    s = editorReducer(s, { type: 'deleteLayers', ids: s.selectedIds });
    expect(s.doc.layers.map((l) => l.id)).toEqual([a, b, c]);
    expect(s.selectedIds).toEqual([]);
    expect(s.selectedId).toBeNull();
  });

  it('aligns and restacks the selection', () => {
    let s = threeLayers();
    const [a, b, c] = s.doc.layers.map((l) => l.id);
    s = editorReducer(s, {
      type: 'updateLayers',
      patches: [
        { id: a, patch: { x: 100, width: 100, height: 100 } },
        { id: c, patch: { x: 700, width: 200, height: 100 } },
      ],
      commit: true,
    });
    s = editorReducer(s, { type: 'selectMany', ids: [a, c] });
    s = editorReducer(s, { type: 'align', op: 'left' });
    expect(s.doc.layers.find((l) => l.id === c)?.x).toBe(150);
    s = editorReducer(s, { type: 'zOrder', ids: [a, b], op: 'front' });
    expect(s.doc.layers.map((l) => l.id)).toEqual([c, a, b]);
    s = editorReducer(s, { type: 'zOrder', ids: [a, b], op: 'backward' });
    expect(s.doc.layers.map((l) => l.id)).toEqual([a, b, c]);
  });

  it('collapses to one layer when cropping starts', () => {
    let s = threeLayers();
    const [a, , c] = s.doc.layers.map((l) => l.id);
    s = editorReducer(s, { type: 'selectMany', ids: [a, c] });
    s = editorReducer(s, { type: 'enterCrop', id: a });
    expect(s.selectedIds).toEqual([a]);
  });
});
