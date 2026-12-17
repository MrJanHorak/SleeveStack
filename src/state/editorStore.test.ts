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

describe('editorReducer layer ops', () => {
  it('z-order ops move layers within bounds', () => {
    let s = withTwoLayers();
    const [bottom, top] = s.doc.layers.map((l) => l.id);
    s = editorReducer(s, { type: 'zOrder', id: bottom, op: 'front' });
    expect(s.doc.layers.map((l) => l.id)).toEqual([top, bottom]);
    const unchanged = editorReducer(s, { type: 'zOrder', id: bottom, op: 'forward' });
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
