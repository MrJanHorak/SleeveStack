import { strToU8, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createDrawingLayer, createImageLayer, createTextLayer } from '../state/factories';
import { DEFAULT_EFFECTS, type AssetMeta, type Project } from '../types/project';
import { createBundle, readBundle } from './projectBundle';
import { ProjectFormatError, parseProject } from './projectSchema';
import { captureTemplate } from './savedTemplates';

const meta: AssetMeta = { id: 'asset_1', name: 'photo.jpg', mimeType: 'image/jpeg', width: 4000, height: 3000 };

function sampleDoc(): Project {
  const img = { ...createImageLayer(meta), x: 123.5, rotation: 33, crop: { x: 0.1, y: 0.2, width: 0.5, height: 0.6 } };
  return {
    version: 1,
    id: 'proj_test',
    name: 'Late night',
    canvas: { background: { kind: 'gradient', from: '#112233', to: '#445566', angle: 45 }, grain: { enabled: true, amount: 0.3 }, tint: { enabled: false, color: '#ff0000', amount: 0.1 }, effects: structuredClone(DEFAULT_EFFECTS) },
    layers: [
      img,
      createTextLayer({ text: 'HELLO' }),
      { ...createDrawingLayer(), rotation: 12, strokes: [{ tool: 'marker', color: '#1ed760', width: 24, opacity: 0.5, points: [10, 20, 30.5, 40, 50, 60] }] },
    ],
    assets: { [meta.id]: meta },
  };
}

describe('.sleeve bundle', () => {
  it('round-trips the doc and original bytes exactly', async () => {
    const doc = sampleDoc();
    const bytes = new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
    const bundle = await createBundle(doc, () => new Blob([bytes], { type: 'image/jpeg' }));
    const { doc: back, blobs } = await readBundle(bundle);
    expect(back).toEqual(doc);
    const blob = blobs.get(meta.id);
    expect(blob).toBeDefined();
    expect(new Uint8Array(await (blob as Blob).arrayBuffer())).toEqual(bytes);
  });

  it('carries saved templates in a design backup, and alone in a templates-only file', async () => {
    const doc = sampleDoc();
    const tpl = captureTemplate(doc, 'Series', 5, 'user-series');
    const bytes = new Uint8Array([1, 2, 3]);
    const full = await readBundle(await createBundle(doc, () => new Blob([bytes]), [tpl]));
    expect(full.doc).toEqual(doc);
    expect(full.templates).toEqual([tpl]);

    const only = await readBundle(await createBundle(null, () => undefined, [tpl]));
    expect(only.doc).toBeNull();
    expect(only.blobs.size).toBe(0);
    expect(only.templates).toEqual([tpl]);

    const old = await readBundle(await createBundle(doc, () => new Blob([bytes])));
    expect(old.templates).toEqual([]);
    const empty = zipSync({ 'project.json': strToU8(JSON.stringify({ format: 'sleevestack', version: 1, templates: [{ id: 'bad' }] })) });
    await expect(readBundle(new Blob([empty]))).rejects.toThrow(/no design/);
  });

  it('rejects non-zip files and zips without our manifest', async () => {
    await expect(readBundle(new Blob(['hello']))).rejects.toBeInstanceOf(ProjectFormatError);
    const other = new Blob([zipSync({ 'readme.txt': strToU8('x') })]);
    await expect(readBundle(other)).rejects.toThrow(/missing project.json/);
  });

  it('rejects a bundle whose image is missing', async () => {
    const zip = zipSync({ 'project.json': strToU8(JSON.stringify({ format: 'sleevestack', version: 1, doc: sampleDoc() })) });
    await expect(readBundle(new Blob([zip]))).rejects.toThrow(/missing the image/);
  });
});

describe('parseProject', () => {
  it('rejects unsafe ids, bad colours and dangling asset refs', () => {
    const doc = sampleDoc();
    expect(() => parseProject({ ...doc, layers: [{ ...doc.layers[0], id: '../etc' }] })).toThrow(ProjectFormatError);
    expect(() => parseProject({ ...doc, canvas: { ...doc.canvas, background: { kind: 'solid', color: 'url(x)' } } })).toThrow(ProjectFormatError);
    expect(() => parseProject({ ...doc, assets: {} })).toThrow(/missing asset/);
  });

  it('fills in effects for projects saved before they existed, and validates them', () => {
    const doc = sampleDoc();
    const legacy = JSON.parse(JSON.stringify(doc)) as { canvas: Record<string, unknown>; layers: Record<string, unknown>[] };
    delete legacy.canvas.effects;
    legacy.layers[0].adjustments = { brightness: 0.1, contrast: 0, saturation: 0, grayscale: false };
    const parsed = parseProject(legacy);
    expect(parsed.canvas.effects).toEqual(DEFAULT_EFFECTS);
    expect(parsed.layers[0]).toMatchObject({ adjustments: { brightness: 0.1, sepia: 0, blur: 0, glow: 0 } });
    const fx = { ...DEFAULT_EFFECTS, leak: { amount: 0.5, color: '#ff0000', side: 'sideways' } };
    expect(() => parseProject({ ...doc, canvas: { ...doc.canvas, effects: fx } })).toThrow(ProjectFormatError);
  });

  it('drops unknown keys and clamps out-of-range numbers', () => {
    const doc = sampleDoc();
    const parsed = parseProject({ ...doc, evil: true, layers: [{ ...doc.layers[0], opacity: 7, extra: 'x' }] });
    expect(parsed).not.toHaveProperty('evil');
    expect(parsed.layers[0]).not.toHaveProperty('extra');
    expect(parsed.layers[0].opacity).toBe(1);
  });

  it('rejects malformed drawing strokes', () => {
    const doc = sampleDoc();
    const d = doc.layers[2];
    const bad = (strokes: unknown) => parseProject({ ...doc, layers: [{ ...d, strokes }] });
    expect(() => bad('nope')).toThrow(ProjectFormatError);
    expect(() => bad([{ tool: 'pen', color: '#fff', width: 4, opacity: 1, points: [1, 2, 3] }])).toThrow(ProjectFormatError);
    expect(() => bad([{ tool: 'spray', color: '#fff', width: 4, opacity: 1, points: [1, 2] }])).toThrow(ProjectFormatError);
    expect(() => bad([{ tool: 'pen', color: 'red;', width: 4, opacity: 1, points: [1, 2] }])).toThrow(ProjectFormatError);
    expect(() => bad([{ tool: 'pen', color: '#fff', width: 4, opacity: 1, points: [1, 'x'] }])).toThrow(ProjectFormatError);
  });
});
