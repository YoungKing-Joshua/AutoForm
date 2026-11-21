import { describe, expect, it } from 'vitest';
import { detectLines, findCellRun, gridFromRun, type PageLines, type RGBA } from './gridDetect';

/** Draw a synthetic page: white, with 1px black lines. */
function page(w: number, h: number, vlines: [number, number, number][], hlines: [number, number, number][]): RGBA {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  const dot = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = 0;
  };
  for (const [x, y0, y1] of vlines) for (let y = y0; y <= y1; y++) dot(x, y);
  for (const [y, x0, x1] of hlines) for (let x = x0; x <= x1; x++) dot(x, y);
  return { data, width: w, height: h };
}

describe('detectLines', () => {
  it('finds long lines at the right positions (in points) and ignores short strokes', () => {
    // scale 2: pixel 40 = 20pt
    const img = page(200, 100, [[40, 10, 60], [80, 10, 60], [120, 30, 36]], [[10, 40, 120], [60, 40, 120]]);
    const r = detectLines(img, 2, { minLenPt: 10 });
    expect(r.v.map((l) => l.x)).toEqual([20.25, 40.25]);
    expect(r.h.map((l) => l.y)).toEqual([5.25, 30.25]);
    expect(r.v[0]).toMatchObject({ y0: 5, y1: 30.5 });
  });
  it('merges a 2px-thick line into one', () => {
    const img = page(100, 100, [[30, 0, 80], [31, 0, 80]], []);
    expect(detectLines(img, 1, { minLenPt: 10 }).v).toHaveLength(1);
  });
});

/** A 5 x 3 grid of 10pt x 8pt boxes starting at (100, 50), plus a wider label cell to its left. */
const lines: PageLines = {
  v: [60, 100, 110, 120, 130, 140, 150].map((x) => ({ x, y0: 50, y1: 74 })),
  h: [50, 58, 66, 74].map((y) => ({ y, x0: 60, x1: 150 })),
};

describe('findCellRun', () => {
  it('finds the run of equal boxes and the rows stacked under the click', () => {
    const run = findCellRun(lines, 125, 54)!;
    expect(run.colEdges).toEqual([100, 110, 120, 130, 140, 150]);
    expect(run.rowEdges).toEqual([50, 58, 66, 74]);
    expect(run.ci).toBe(2);
    expect(run.ri).toBe(0);
  });
  it('treats the differently sized label cell as its own run', () => {
    const run = findCellRun(lines, 80, 54)!;
    expect(run.colEdges).toEqual([60, 100]);
  });
  it('returns null outside any box', () => {
    expect(findCellRun(lines, 300, 54)).toBeNull();
    expect(findCellRun(lines, 125, 10)).toBeNull();
  });
});

describe('gridFromRun', () => {
  const run = findCellRun(lines, 115, 62)!; // 2nd box of the 2nd row
  it('starts at the clicked box and limits to what exists', () => {
    expect(gridFromRun(run, 3, 1)).toEqual({ cols: 3, rows: 1, x: 110, cellW: 10, y: 58, cellH: 8 });
    expect(gridFromRun(run, 99, 99)).toMatchObject({ cols: 4, rows: 2 });
  });
  it('uses explicit edges for irregular boxes', () => {
    const odd: PageLines = {
      v: [0, 10, 25, 45].map((x) => ({ x, y0: 0, y1: 20 })),
      h: [0, 10].map((y) => ({ y, x0: 0, x1: 45 })),
    };
    const g = gridFromRun({ colEdges: [0, 10, 25, 45], rowEdges: [0, 10], ci: 0, ri: 0 }, 3, 1);
    expect(odd.v).toHaveLength(4);
    expect(g.colEdges).toEqual([0, 10, 25, 45]);
    expect(g.x).toBeUndefined();
  });
});
