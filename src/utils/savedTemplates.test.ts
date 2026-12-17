import { describe, expect, it } from 'vitest';
import { createDrawingLayer, createEmptyProject, createImageLayer, createShapeLayer, createTextLayer } from '../state/factories';
import type { AssetMeta, ImageLayer, Project, TextLayer } from '../types/project';
import { captureTemplate, parseSavedTemplates, toTemplate } from './savedTemplates';
import { buildTemplate, estimateTextHeight, setUserTemplates, slotsFor } from './templates';

const meta = (id: string): AssetMeta => ({ id, name: id, mimeType: 'image/jpeg', width: 1600, height: 1200 });

function design(): Project {
  const p = createEmptyProject();
  const a = meta('a1');
  const b = meta('a2');
  const bg = createShapeLayer({ name: 'Card', fill: '#123456' });
  const low: ImageLayer = { ...createImageLayer(a), x: 300, y: 300, width: 400, height: 400, cornerRadius: 200, rotation: 5 };
  const high: ImageLayer = { ...createImageLayer(b), x: 800, y: 700, width: 300, height: 200, stroke: { width: 12, color: '#ffffff' }, shadow: true };
  const hidden = { ...createTextLayer({ text: 'secret' }), visible: false };
  const kicker = createTextLayer({ text: 'kicker text' });
  const title = createTextLayer({ text: 'My Title' });
  const doodle = { ...createDrawingLayer(), x: 600, width: 540, strokes: [{ tool: 'pen' as const, color: '#ff0000', width: 6, opacity: 1, points: [0, 0, 50, 50] }] };
  return {
    ...p,
    canvas: { ...p.canvas, background: { kind: 'solid', color: '#abcdef' }, grain: { enabled: true, amount: 0.4 } },
    assets: { a1: a, a2: b },
    layers: [bg, low, high, hidden, kicker, title, doodle],
  };
}

const fit = (t: TextLayer) => estimateTextHeight(t);

describe('saved templates', () => {
  it('captures photos as slots (top-most first) and keeps everything else except hidden layers', () => {
    const t = captureTemplate(design(), '  Gym style  ', 123, 'user-abc');
    expect(t).toMatchObject({ id: 'user-abc', label: 'Gym style', createdAt: 123, photoIndex: 1 });
    expect(t.canvas.background).toEqual({ kind: 'solid', color: '#abcdef' });
    expect(t.slots.map((s) => [s.x, s.y])).toEqual([
      [800, 700],
      [300, 300],
    ]);
    expect(t.slots[0].style).toMatchObject({ stroke: { width: 12, color: '#ffffff' }, shadow: true });
    expect(t.slots[1].style?.cornerRadius).toBe('circle');
    expect(t.layers.map((l) => l.type)).toEqual(['shape', 'text', 'text', 'drawing']);
    expect(Object.values(t.roles).sort()).toEqual(['kicker', 'title']);
    expect(JSON.stringify(t)).not.toContain('secret');
    expect(JSON.stringify(t)).not.toContain('assetId');
  });

  it('round-trips through the strict parser and rejects junk', () => {
    const t = captureTemplate(design(), 'A', 1, 'user-one');
    const stored = JSON.parse(JSON.stringify([t, { id: 'nope' }, t, { ...t, id: 'user-two', layers: [{ type: 'image' }] }, 42])) as unknown;
    const parsed = parseSavedTemplates(stored);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]).toEqual(t);
    expect(parseSavedTemplates('garbage')).toEqual([]);
  });

  it('applies to a new playlist: new photos fill the saved frames, the new title wins', () => {
    const saved = toTemplate(captureTemplate(design(), 'A', 1, 'user-one'));
    setUserTemplates([saved]);
    expect(slotsFor('user-one')).toHaveLength(2);

    const next = createEmptyProject();
    const m = meta('n1');
    const photo = createImageLayer(m);
    const doc: Project = { ...next, assets: { n1: m }, layers: [photo, createTextLayer({ text: 'Road Trip' })] };
    const built = buildTemplate(saved, doc, fit);
    const img = built.layers.find((l): l is ImageLayer => l.type === 'image');
    expect(img).toMatchObject({ x: 800, y: 700, width: 300, height: 200, shadow: true });
    expect(built.layers[0].type).toBe('shape');
    const texts = built.layers.filter((l): l is TextLayer => l.type === 'text');
    expect(texts.map((l) => l.text)).toEqual(['kicker text', 'Road Trip']);
    const drawing = built.layers.find((l) => l.type === 'drawing');
    expect(drawing).toMatchObject({ x: 600, width: 540, decoration: true });
    setUserTemplates([]);
    expect(slotsFor('user-one')).toEqual([]);
  });
});
