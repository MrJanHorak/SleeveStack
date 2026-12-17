import { describe, expect, it } from 'vitest';
import { JPEG_QUALITY_STEPS, JPEG_TARGET_BYTES, SPOTIFY_MAX_BYTES, encodeWithinLimit, exportFileName, formatBytes, type Encoder } from './exportCover';

/** Fake encoder: output size proportional to JPEG quality. */
function fakeEncoder(bytesAtQ1: number, calls: number[] = []): Encoder {
  return async (mime, quality = 1) => {
    calls.push(quality);
    const n = mime === 'image/png' ? bytesAtQ1 : Math.round(bytesAtQ1 * quality);
    return new Blob([new Uint8Array(n)], { type: mime });
  };
}

describe('encodeWithinLimit', () => {
  it('uses the first JPEG step when it is already small', async () => {
    const calls: number[] = [];
    const r = await encodeWithinLimit(fakeEncoder(1_000_000, calls), 'jpeg', 1080);
    expect(calls).toEqual([0.92]);
    expect(r.quality).toBe(0.92);
    expect(r.overLimit).toBe(false);
  });

  it('steps JPEG quality down until under the target', async () => {
    const calls: number[] = [];
    const r = await encodeWithinLimit(fakeEncoder(5_000_000, calls), 'jpeg', 3000);
    expect(r.bytes).toBeLessThanOrEqual(JPEG_TARGET_BYTES);
    expect(calls).toEqual([0.92, 0.85, 0.78, 0.7]);
    expect(r.quality).toBe(0.7);
  });

  it('flags overLimit when even the lowest quality is too big', async () => {
    const r = await encodeWithinLimit(fakeEncoder(20_000_000), 'jpeg', 3000);
    expect(r.quality).toBe(JPEG_QUALITY_STEPS[JPEG_QUALITY_STEPS.length - 1]);
    expect(r.overLimit).toBe(true);
  });

  it('flags PNGs over 4 MB without re-encoding', async () => {
    const calls: number[] = [];
    const r = await encodeWithinLimit(fakeEncoder(SPOTIFY_MAX_BYTES + 1, calls), 'png', 2000);
    expect(calls).toHaveLength(1);
    expect(r.quality).toBeNull();
    expect(r.overLimit).toBe(true);
  });
});

describe('helpers', () => {
  it('formats bytes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(245_000)).toBe('245 KB');
    expect(formatBytes(3_210_000)).toBe('3.21 MB');
  });

  it('builds safe file names', () => {
    expect(exportFileName('Late Night Drive!!', { format: 'jpeg', size: 1080 })).toBe('late-night-drive-1080.jpg');
    expect(exportFileName('???', { format: 'png', size: 640 })).toBe('cover-640.png');
  });
});
