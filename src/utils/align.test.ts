import { describe, expect, it } from 'vitest';
import { alignPatches, distributePatches, frameBounds } from './align';

const f = (id: string, x: number, y: number, width = 100, height = 100, rotation = 0) => ({ id, x, y, width, height, rotation });

describe('align', () => {
  it('uses rotated bounds', () => {
    const b = frameBounds(f('a', 0, 0, 100, 50, 90));
    expect(b.left).toBeCloseTo(-25);
    expect(b.bottom).toBeCloseTo(50);
  });

  it('aligns one layer to the canvas and several to their bounds', () => {
    expect(alignPatches([f('a', 300, 300)], 'right')).toEqual([{ id: 'a', patch: { x: 1030 } }]);
    expect(alignPatches([f('a', 100, 100), f('b', 400, 600, 200)], 'top')).toEqual([{ id: 'b', patch: { y: 100 } }]);
    expect(alignPatches([f('a', 100, 100), f('b', 400, 600, 200)], 'hcenter')).toEqual([
      { id: 'a', patch: { x: 275 } },
      { id: 'b', patch: { x: 275 } },
    ]);
  });

  it('distributes equal gaps, keeping the outer layers', () => {
    const out = distributePatches([f('a', 100, 0), f('c', 900, 0, 300), f('b', 300, 0)], 'horizontal');
    // a spans 50..150, c spans 750..1050 → b (100 wide) sits with 250 gaps: 400..500.
    expect(out).toEqual([{ id: 'b', patch: { x: 450 } }]);
    expect(distributePatches([f('a', 0, 0), f('b', 10, 0)], 'horizontal')).toEqual([]);
  });
});
