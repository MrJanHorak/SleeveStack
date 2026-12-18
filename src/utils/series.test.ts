import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { createTextLayer } from '../state/factories';
import { MAX_SERIES, defaultSeries, defaultSeriesLayer, fillNumber, seriesFileName, seriesLines, seriesZipName, zipCovers } from './series';

describe('series export helpers', () => {
  it('turns lines into covers, dropping blanks and capping the count', () => {
    expect(seriesLines('  Vol. 1 \n\n\r\nVol. 2\n   ')).toEqual(['Vol. 1', 'Vol. 2']);
    expect(seriesLines(Array.from({ length: 80 }, (_, i) => `x${i}`).join('\n'))).toHaveLength(MAX_SERIES);
  });

  it('fills number tokens', () => {
    expect(fillNumber('Mix {n} of {total}', 2, 12)).toBe('Mix 3 of 12');
    expect(fillNumber('Ep. {nn}', 0, 5)).toBe('Ep. 01');
    expect(fillNumber('#{nn}', 4, 120)).toBe('#005');
  });

  it('names files in series order', () => {
    expect(seriesFileName(0, 3, 'Summer Vibes!', { format: 'jpeg', size: 1080 })).toBe('01-summer-vibes.jpg');
    expect(seriesFileName(9, 10, 'Café ★', { format: 'png', size: 640 })).toBe('10-cafe.png');
    expect(seriesFileName(0, 1, '★★', { format: 'png', size: 640 })).toBe('01.png');
    expect(seriesZipName('My Mixes', { format: 'jpeg', size: 1080 })).toBe('my-mixes-series-1080.zip');
  });

  it('starts from the Title layer and its text', () => {
    const kicker = { ...createTextLayer(), name: 'Kicker', fontSizePct: 0.03 };
    const big = { ...createTextLayer(), name: 'Headline', fontSizePct: 0.2 };
    expect(defaultSeriesLayer([kicker, big])?.id).toBe(big.id);
    const title = { ...createTextLayer(), name: 'Title', fontSizePct: 0.1 };
    expect(defaultSeriesLayer([kicker, big, title])?.id).toBe(title.id);
    expect(defaultSeries('Road\nTrip')).toBe('Road Trip 1\nRoad Trip 2\nRoad Trip 3');
  });

  it('zips the covers uncompressed', async () => {
    const blob = zipCovers([
      { name: '01-a.jpg', bytes: new TextEncoder().encode('one') },
      { name: '02-b.jpg', bytes: new TextEncoder().encode('two') },
    ]);
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    expect(Object.keys(files)).toEqual(['01-a.jpg', '02-b.jpg']);
    expect(strFromU8(files['02-b.jpg'])).toBe('two');
  });
});
