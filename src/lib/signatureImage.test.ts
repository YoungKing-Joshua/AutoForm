import { describe, expect, it } from 'vitest';
import { cleaningLevels, cleanSignature, cropRgba, NO_TRIM, paperLevel, rotateRgba, type Rgba } from './signatureImage';

/** White canvas with a dark stroke and a grey "shadow" band, like a phone photo. */
function photo(w: number, h: number, ink: Array<[number, number]>, bg = 245): Rgba {
  const data = new Uint8ClampedArray(w * h * 4).fill(bg);
  for (let i = 3; i < data.length; i += 4) data[i] = 255;
  for (const [x, y] of ink) {
    const i = (y * w + x) * 4;
    data[i] = 20; data[i + 1] = 20; data[i + 2] = 60;
  }
  return { data, width: w, height: h };
}

describe('cleanSignature', () => {
  it('makes the paper transparent, keeps the ink, and crops to it', () => {
    const r = cleanSignature(photo(40, 30, [[10, 8], [11, 8], [12, 9], [20, 15]]), { margin: 1 })!;
    expect(r.width).toBe(20 - 10 + 1 + 2); // ink spans x 10..20, plus margin on each side
    expect(r.height).toBe(15 - 8 + 1 + 2);
    const alphas = [...r.data].filter((_, i) => i % 4 === 3);
    expect(alphas.filter((a) => a > 200).length).toBe(4);
    expect(alphas.filter((a) => a === 0).length).toBe(alphas.length - 4);
  });
  it('treats an even grey shadow as paper, not ink', () => {
    expect(cleanSignature(photo(30, 30, [], 225))).toBeUndefined();
  });
  it('returns undefined for a blank page', () => {
    expect(cleanSignature(photo(20, 20, []))).toBeUndefined();
  });
  it('gives faint strokes partial transparency', () => {
    const p = photo(10, 10, [[5, 5]]);
    const i = (5 * 10 + 5) * 4;
    p.data[i] = p.data[i + 1] = p.data[i + 2] = 170; // mid-grey pen
    const r = cleanSignature(p, { margin: 0 })!;
    expect(r.data[3]).toBeGreaterThan(40);
    expect(r.data[3]).toBeLessThan(255);
  });
});

/** Where the single ink pixel is in an image (ink = red channel 20). */
const inkAt = (img: Rgba) => {
  for (let i = 0; i < img.data.length; i += 4) if (img.data[i] === 20) return [(i / 4) % img.width, Math.floor(i / 4 / img.width)];
  return undefined;
};

describe('rotating', () => {
  const p = photo(4, 3, [[1, 0]]); // 4 wide, 3 tall, ink near the top-left
  it('turns a quarter clockwise, swapping width and height', () => {
    const r = rotateRgba(p, 1);
    expect([r.width, r.height]).toEqual([3, 4]);
    expect(inkAt(r)).toEqual([2, 1]);
  });
  it('turns half and three quarters, and four quarters is the original', () => {
    expect(inkAt(rotateRgba(p, 2))).toEqual([2, 2]);
    expect(inkAt(rotateRgba(p, 3))).toEqual([0, 2]);
    expect(rotateRgba(p, 4)).toBe(p);
    expect(rotateRgba(p, -1)).toEqual(rotateRgba(p, 3));
  });
});

describe('cropping', () => {
  const p = photo(10, 10, [[1, 1], [5, 5]]);
  it('cuts a fraction off each edge', () => {
    const r = cropRgba(p, { left: 0.2, right: 0.3, top: 0.1, bottom: 0 });
    expect([r.width, r.height]).toEqual([5, 9]);
    expect(inkAt(r)).toEqual([3, 4]); // (5,5) moved by the cut; (1,1) was cut away
  });
  it('leaves the picture alone with no trim, and never cuts more than 45% per edge', () => {
    expect(cropRgba(p, NO_TRIM)).toBe(p);
    const r = cropRgba(p, { left: 0.9, right: 0.9, top: 0, bottom: 0 });
    expect(r.width).toBeGreaterThanOrEqual(1);
  });
  it('lets a stray mark be cropped out so only the signature is kept', () => {
    const withMark = photo(40, 20, [[2, 2], [25, 10], [30, 12]]); // a dot in the corner plus the signature
    const before = cleanSignature(withMark, { margin: 0 })!;
    const after = cleanSignature(cropRgba(withMark, { left: 0.25, right: 0, top: 0.25, bottom: 0 }), { margin: 0 })!;
    expect(before.width).toBe(29);
    expect(after.width).toBe(6);
  });
});

describe('cleaning strength', () => {
  it('50 gives the original defaults; stronger removes more grey, weaker keeps faint marks', () => {
    expect(cleaningLevels(50)).toEqual({ lo: 120, hi: 215 });
    const grey = photo(10, 10, [], 200);
    const i = (5 * 10 + 5) * 4;
    grey.data[i] = grey.data[i + 1] = grey.data[i + 2] = 20; // one ink dot on light grey paper
    expect(cleanSignature(grey, cleaningLevels(0))!.width).toBe(10); // grey paper kept as faint ink
    expect(cleanSignature(grey, { ...cleaningLevels(100), margin: 0 })!.width).toBe(1); // only the dot survives
  });
  it('stays within range', () => {
    expect(cleaningLevels(-20)).toEqual(cleaningLevels(0));
    expect(cleaningLevels(500)).toEqual(cleaningLevels(100));
  });
  it('on grey paper (a dim phone photo), the normal setting still keeps only the ink', () => {
    const grey = photo(40, 30, [[10, 8], [11, 8], [20, 15]], 190);
    for (let y = 24; y < 30; y++) for (let x = 0; x < 40; x++) { const i = (y * 40 + x) * 4; grey.data[i] = grey.data[i + 1] = grey.data[i + 2] = 175; } // shadow band
    expect(paperLevel(grey)).toBeCloseTo(190, 0);
    expect(cleanSignature(grey, { ...cleaningLevels(50), margin: 0 })!.height).toBe(30); // fixed white-paper limits keep the whole page
    const r = cleanSignature(grey, { ...cleaningLevels(50, paperLevel(grey)), margin: 0 })!;
    expect([r.width, r.height]).toEqual([11, 8]); // only the ink
  });
});
