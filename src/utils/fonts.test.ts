import { describe, expect, it } from 'vitest';
import { createEmptyProject, createTextLayer } from '../state/factories';
import type { TextLayer } from '../types/project';
import { FONT_HAND, FONT_OPTIONS, FONT_SERIF, migrateFontFamily } from './fonts';
import { parseProject } from './projectSchema';

describe('bundled fonts', () => {
  it('every option starts with a bundled family', () => {
    for (const o of FONT_OPTIONS) expect(o.value).toMatch(/^("Inter Variable"|"Archivo Black"|Anton|"Lora Variable"|"JetBrains Mono Variable"|Kalam),/);
  });

  it('upgrades the old system-only stacks and leaves others alone', () => {
    expect(migrateFontFamily('Georgia, "Times New Roman", serif')).toBe(FONT_SERIF);
    expect(migrateFontFamily('Papyrus, fantasy')).toBe('Papyrus, fantasy');
  });

  it('older projects open with the bundled fonts', () => {
    const doc = { ...createEmptyProject(), layers: [createTextLayer({ fontFamily: '"Segoe Print", "Bradley Hand", "Marker Felt", "Comic Sans MS", cursive' })] };
    const parsed = parseProject(JSON.parse(JSON.stringify(doc)));
    expect((parsed.layers[0] as TextLayer).fontFamily).toBe(FONT_HAND);
  });
});
