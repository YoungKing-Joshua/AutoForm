import { describe, expect, it } from 'vitest';
import { cleanSignature, type Rgba } from './signatureImage';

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
