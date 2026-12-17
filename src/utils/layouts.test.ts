import { describe, expect, it } from 'vitest';
import { LOGICAL_SIZE } from '../types/project';
import { isStretched } from './cropMath';
import { LAYOUTS, emptySlots, layoutSlots, placeInSlot } from './layouts';

describe('layout starters', () => {
  it('every slot sits inside the canvas (ignoring rotation)', () => {
    for (const { id } of LAYOUTS) {
      for (const s of layoutSlots(id)) {
        expect(s.x - s.width / 2).toBeGreaterThanOrEqual(-0.001);
        expect(s.y + s.height / 2).toBeLessThanOrEqual(LOGICAL_SIZE + 0.001);
      }
    }
  });

  it('grids tile the canvas edge-to-edge with gaps', () => {
    const g = layoutSlots('grid-2');
    expect(g).toHaveLength(4);
    expect(g[0].x - g[0].width / 2).toBeCloseTo(0);
    expect(g[3].x + g[3].width / 2).toBeCloseTo(LOGICAL_SIZE);
    expect(layoutSlots('grid-3')).toHaveLength(9);
  });

  it('placing into a slot never stretches the photo', () => {
    const meta = { id: 'a', name: 'a', mimeType: 'image/jpeg', width: 4000, height: 3000 };
    for (const slot of layoutSlots('hero-2')) {
      const p = placeInSlot({ crop: { x: 0, y: 0, width: 1, height: 1 }, stroke: { width: 0, color: '#fff' } }, meta, slot, 'hero-2');
      expect(p.crop && isStretched(p.crop, meta.width, meta.height, slot.width, slot.height)).toBe(false);
    }
  });

  it('tracks which slots are still empty', () => {
    const slots = layoutSlots('grid-2');
    const filled = [{ type: 'image', ...slots[1] }];
    expect(emptySlots(slots, filled)).toHaveLength(3);
    expect(emptySlots(slots, [{ type: 'text', ...slots[0] }])).toHaveLength(4);
  });
});
