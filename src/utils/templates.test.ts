import { describe, expect, it } from 'vitest';
import { createDrawingLayer, createEmptyProject, createImageLayer, createTextLayer } from '../state/factories';
import type { AssetMeta, ImageLayer, Project, TextLayer } from '../types/project';
import { parseProject } from './projectSchema';
import { TEMPLATES, buildTemplate, estimateTextHeight, photoInsertIndex, slotsFor, templateById } from './templates';

const meta = (id: string): AssetMeta => ({ id, name: id, mimeType: 'image/jpeg', width: 1600, height: 1200 });

function docWith(nImages: number, texts: string[] = [], name = 'Untitled cover'): Project {
  const p = createEmptyProject();
  const assets = Object.fromEntries(Array.from({ length: nImages }, (_, i) => [`a${i}`, meta(`a${i}`)]));
  const images = Array.from({ length: nImages }, (_, i) => createImageLayer(assets[`a${i}`], { index: i }));
  const t = texts.map((text) => createTextLayer({ text }));
  return { ...p, name, assets, layers: [...images, ...t] };
}

const fit = (t: TextLayer) => estimateTextHeight(t);
const texts = (p: { layers: Project['layers'] }) => p.layers.filter((l): l is TextLayer => l.type === 'text');

describe('templates', () => {
  it('have unique ids and slots that stay on the canvas', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    for (const t of TEMPLATES) {
      expect(t.items.filter((i) => i.kind === 'photos')).toHaveLength(1);
      for (const s of t.slots) {
        expect(s.x - s.width / 2).toBeGreaterThanOrEqual(-1);
        expect(s.x + s.width / 2).toBeLessThanOrEqual(1081);
      }
      expect(slotsFor(t.id)).toBe(t.slots);
    }
    expect(slotsFor('grid-2')).toHaveLength(4);
  });

  it('every template on an empty doc builds a project the strict validator accepts', () => {
    for (const t of TEMPLATES) {
      const built = buildTemplate(t, createEmptyProject(), fit);
      const parsed = parseProject({ ...createEmptyProject(), canvas: built.canvas, layers: built.layers });
      expect(parsed.layers).toHaveLength(built.layers.length);
    }
  });

  it('keeps title and kicker roles when switching between templates', () => {
    const vhs = templateById('vhs-80s');
    const shoe = templateById('shoegaze');
    if (!vhs || !shoe) throw new Error('missing templates');
    const doc = createEmptyProject();
    const first = buildTemplate(vhs, { ...doc, layers: [createTextLayer({ text: 'Road Trip' })] }, fit);
    const second = buildTemplate(shoe, { ...doc, layers: first.layers }, fit);
    const shown = second.layers.filter((l): l is TextLayer => l.type === 'text' && l.visible);
    expect(shown.find((l) => l.name === 'Title')?.text).toBe('Road Trip');
    expect(shown.find((l) => l.name === 'Kicker')?.text).toBe('T-120 \u00b7 SP \u00b7 HI-FI STEREO');
  });

  it('every template filled with photos still passes the strict validator', () => {
    for (const t of TEMPLATES) {
      const doc = docWith(t.slots.length);
      const built = buildTemplate(t, doc, fit);
      expect(() => parseProject({ ...doc, canvas: built.canvas, layers: built.layers }), t.id).not.toThrow();
    }
  });

  it('fills slots with the top-most photos and hides extras', () => {
    const doc = docWith(3);
    const vinyl = templateById('vinyl');
    if (!vinyl) throw new Error('missing');
    const built = buildTemplate(vinyl, doc, fit);
    const imgs = built.layers.filter((l): l is ImageLayer => l.type === 'image');
    expect(imgs).toHaveLength(3);
    const top = doc.layers[2] as ImageLayer;
    const placed = imgs.find((l) => l.id === top.id);
    expect(placed).toMatchObject({ visible: true, x: vinyl.slots[0].x, width: 400, height: 400, cornerRadius: 200 });
    expect(imgs.filter((l) => !l.visible)).toHaveLength(2);
    // Photos sit above the record shapes, below the spindle hole.
    const names = built.layers.map((l) => l.name);
    expect(names.indexOf('Record')).toBeLessThan(built.layers.indexOf(placed as ImageLayer));
    expect(names.indexOf('Spindle hole')).toBeGreaterThan(built.layers.indexOf(placed as ImageLayer));
  });

  it('carries the user text into title and kicker and keeps extra text and drawings', () => {
    const doc = docWith(1, ['third', 'second kicker', 'MY TITLE']);
    const draw = createDrawingLayer();
    doc.layers.push({ ...draw, strokes: [{ tool: 'pen', color: '#ffffff', width: 4, opacity: 1, points: [0, 0, 10, 10] }] });
    const t = templateById('big-type');
    if (!t) throw new Error('missing');
    const built = buildTemplate(t, doc, fit);
    const out = texts(built);
    expect(out.find((l) => l.name === 'Title')?.text).toBe('MY TITLE');
    expect(out.find((l) => l.name === 'Kicker')?.text).toBe('second kicker');
    expect(out.find((l) => l.text === 'third')?.visible).toBe(false);
    expect(built.layers.at(-1)?.type).toBe('drawing');
  });

  it('uses the project name as title when there is no text', () => {
    const t = templateById('minimal');
    if (!t) throw new Error('missing');
    expect(texts(buildTemplate(t, docWith(0, [], 'Gym Hits'), fit)).find((l) => l.name === 'Title')?.text).toBe('Gym Hits');
    expect(texts(buildTemplate(t, docWith(0), fit)).find((l) => l.name === 'Title')?.text).toBe('deep focus');
  });

  it('estimates taller text for more lines', () => {
    const one = createTextLayer({ text: 'A', fontSizePct: 0.1, width: 900 });
    const two = { ...one, text: 'A\nB' };
    expect(estimateTextHeight(two)).toBeGreaterThan(estimateTextHeight(one));
  });
});

describe('photoInsertIndex', () => {
  it('puts first photos where the template expects them, later ones above the top photo', () => {
    const vinyl = templateById('vinyl');
    if (!vinyl) throw new Error('missing');
    const built = buildTemplate(vinyl, createEmptyProject(), fit);
    expect(photoInsertIndex('vinyl', built.layers)).toBe(3); // above record + 2 grooves
    const withPhoto = docWith(1);
    expect(photoInsertIndex('vinyl', [...built.layers.slice(0, 3), withPhoto.layers[0], ...built.layers.slice(3)])).toBe(4);
    expect(photoInsertIndex('grid-2', built.layers)).toBeUndefined();
  });
});

describe('decorations', () => {
  it('are one drawing layer, replaced by the next template while user drawings stay', () => {
    const birthday = templateById('birthday');
    const holiday = templateById('holiday');
    if (!birthday || !holiday) throw new Error('missing');
    const user = { ...createDrawingLayer(), strokes: [{ tool: 'pen' as const, color: '#ffffff', width: 4, opacity: 1, points: [0, 0, 9, 9] }] };
    const first = buildTemplate(birthday, { ...createEmptyProject(), layers: [user] }, fit);
    const confetti = first.layers.filter((l) => l.type === 'drawing' && l.decoration);
    expect(confetti).toHaveLength(1);
    const second = buildTemplate(holiday, { ...createEmptyProject(), layers: first.layers }, fit);
    const drawings = second.layers.filter((l) => l.type === 'drawing');
    expect(drawings.map((l) => l.name)).toEqual(['Snow', user.name]);
  });
});
