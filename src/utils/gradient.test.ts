import { describe, expect, it } from 'vitest';
import { linearGradientPoints } from './gradient';

describe('linearGradientPoints', () => {
  it('runs edge to edge for axis angles', () => {
    const h = linearGradientPoints(200, 100, 0);
    expect(h.start.x).toBeCloseTo(0);
    expect(h.end.x).toBeCloseTo(200);
    expect(h.start.y).toBeCloseTo(50);
    const v = linearGradientPoints(200, 100, 90);
    expect(v.start.y).toBeCloseTo(0);
    expect(v.end.y).toBeCloseTo(100);
  });
  it('reaches the corners on a diagonal of a square', () => {
    const d = linearGradientPoints(100, 100, 45);
    expect(d.start.x).toBeCloseTo(0);
    expect(d.start.y).toBeCloseTo(0);
    expect(d.end.x).toBeCloseTo(100);
    expect(d.end.y).toBeCloseTo(100);
  });
});

describe('gradient fills in saved projects', () => {
  it('round-trip through the strict parser and reject bad colours', async () => {
    const { createEmptyProject, createShapeLayer, createTextLayer } = await import('../state/factories');
    const { parseProject } = await import('./projectSchema');
    const doc = {
      ...createEmptyProject(),
      layers: [createShapeLayer({ shape: 'star', sides: 7, depth: 0.3, gradient: { to: '#ff00aa', angle: 45 } }), createTextLayer({ gradient: { to: '#00ffaa', angle: 90 } })],
    };
    expect(parseProject(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
    const bad = JSON.parse(JSON.stringify(doc)) as { layers: { gradient: { to: string } }[] };
    bad.layers[0].gradient.to = 'url(evil)';
    expect(() => parseProject(bad)).toThrow();
  });
});
