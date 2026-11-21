import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/db';
import { A4, DEFAULT_PRINT, computeTransform, loadPrintSettings, savePrintSettings } from './printSettings';

beforeEach(async () => {
  await db.settings.clear();
});

describe('computeTransform', () => {
  it('fits a Letter page onto A4 uniformly and centres it', () => {
    const T = computeTransform(DEFAULT_PRINT, 612, 792);
    expect([T.outW, T.outH]).toEqual(A4);
    expect(T.s).toBeCloseTo(595.276 / 612, 5); // width is the limiting side
    expect(T.ox).toBeCloseTo(0, 5);
    expect(T.oy).toBeCloseTo((841.89 - 792 * T.s) / 2, 5);
  });
  it('keeps the original size when asked', () => {
    expect(computeTransform({ ...DEFAULT_PRINT, paper: 'original' }, 612, 792)).toEqual({ outW: 612, outH: 792, s: 1, ox: 0, oy: 0 });
  });
  it('applies offsets and extra scale', () => {
    const T = computeTransform({ ...DEFAULT_PRINT, paper: 'original', offsetX: 5, offsetY: -3, scale: 0.5 }, 612, 792);
    expect(T.s).toBe(0.5);
    expect(T.ox).toBeCloseTo((612 - 306) / 2 + 5, 5);
    expect(T.oy).toBeCloseTo((792 - 396) / 2 - 3, 5);
  });
});

describe('print settings storage', () => {
  it('returns defaults until saved, then the saved values merged over defaults', async () => {
    expect(await loadPrintSettings('form-a')).toEqual(DEFAULT_PRINT);
    await savePrintSettings('form-a', { ...DEFAULT_PRINT, offsetX: 2.5, mode: 'overlay' });
    expect(await loadPrintSettings('form-a')).toMatchObject({ offsetX: 2.5, mode: 'overlay', paper: 'a4' });
    expect(await loadPrintSettings('form-3')).toEqual(DEFAULT_PRINT);
  });
});
