import { describe, expect, it } from 'vitest';
import { contrastGrade, contrastRatio, hexToRgb, luminances, percentile, relativeLuminance, sizeAt, sizeGrade, textContrast } from './legibility';

describe('legibility', () => {
  it('parses hex colours', () => {
    expect(hexToRgb('#fff')).toEqual([255, 255, 255]);
    expect(hexToRgb('1ed760')).toEqual([30, 215, 96]);
    expect(hexToRgb('red')).toBeNull();
  });

  it('matches WCAG contrast for black on white', () => {
    const w = relativeLuminance(255, 255, 255);
    const b = relativeLuminance(0, 0, 0);
    expect(w).toBeCloseTo(1);
    expect(contrastRatio(b, w)).toBeCloseTo(21);
    expect(contrastRatio(w, w)).toBeCloseTo(1);
  });

  it('uses the worst side of a busy background', () => {
    const white = relativeLuminance(255, 255, 255);
    const black = 0;
    // White text: fine on black, unreadable where the background is white.
    expect(textContrast('#ffffff', Array(50).fill(black))).toBeCloseTo(21);
    expect(textContrast('#ffffff', [...Array(50).fill(black), ...Array(50).fill(white)])).toBeCloseTo(1);
    expect(textContrast('#ffffff', [])).toBe(21);
  });

  it('skips transparent pixels and computes percentiles', () => {
    expect(luminances([255, 255, 255, 255, 0, 0, 0, 0])).toHaveLength(1);
    expect(percentile([5, 1, 3], 0)).toBe(1);
    expect(percentile([5, 1, 3], 1)).toBe(5);
  });

  it('grades contrast and size at 48px', () => {
    expect(contrastGrade(7)).toBe('good');
    expect(contrastGrade(3.2)).toBe('ok');
    expect(contrastGrade(1.5)).toBe('poor');
    expect(sizeAt(0.2)).toBeCloseTo(9.6);
    expect(sizeGrade(sizeAt(0.2))).toBe('good');
    expect(sizeGrade(sizeAt(0.1))).toBe('ok');
    expect(sizeGrade(sizeAt(0.05))).toBe('poor');
  });
});
