/**
 * Find the ruled lines on a rendered page, so the calibration tool can snap a click to a real box.
 * Works on pixels, so it does not depend on how the PDF was built and also works on scanned forms.
 */

export interface RGBA {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}
/** Vertical line at x spanning y0..y1 (points, top-left origin). */
export interface VSeg { x: number; y0: number; y1: number }
/** Horizontal line at y spanning x0..x1 (points, top-left origin). */
export interface HSeg { y: number; x0: number; x1: number }
export interface PageLines { v: VSeg[]; h: HSeg[] }

interface Run { pos: number; a: number; b: number }
interface Group { poses: number[]; a: number; b: number; last: number }

function overlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

/** Join runs found on neighbouring pixel columns (or rows) into single lines. */
function groupRuns(runsByPos: Run[][]): { pos: number; a: number; b: number }[] {
  const done: Group[] = [];
  let active: Group[] = [];
  runsByPos.forEach((runs, idx) => {
    const next: Group[] = [];
    for (const r of runs) {
      const g = active.find(
        (cand) => cand.last === idx - 1 && overlap(cand.a, cand.b, r.a, r.b) >= 0.6 * Math.min(cand.b - cand.a, r.b - r.a),
      );
      if (g) {
        g.poses.push(idx);
        g.a = Math.min(g.a, r.a);
        g.b = Math.max(g.b, r.b);
        g.last = idx;
        next.push(g);
      } else {
        next.push({ poses: [idx], a: r.a, b: r.b, last: idx });
      }
    }
    for (const g of active) if (!next.includes(g)) done.push(g);
    active = next;
  });
  done.push(...active);
  return done.map((g) => ({ pos: g.poses.reduce((s, p) => s + p, 0) / g.poses.length + 0.5, a: g.a, b: g.b + 1 }));
}

/**
 * Detect long straight dark lines.
 * @param scale pixels per PDF point of the rendered image
 */
export function detectLines(img: RGBA, scale: number, opts: { minLenPt?: number; dark?: number } = {}): PageLines {
  const { width: w, height: h, data } = img;
  const minLen = Math.max(4, Math.round((opts.minLenPt ?? 10) * scale));
  const dark = opts.dark ?? 205;
  const isDark = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return data[i + 3]! > 0 && data[i]! * 0.299 + data[i + 1]! * 0.587 + data[i + 2]! * 0.114 < dark;
  };

  const vRuns: Run[][] = [];
  for (let x = 0; x < w; x++) {
    const runs: Run[] = [];
    let start = -1;
    for (let y = 0; y <= h; y++) {
      const on = y < h && isDark(x, y);
      if (on && start < 0) start = y;
      if (!on && start >= 0) {
        if (y - start >= minLen) runs.push({ pos: x, a: start, b: y - 1 });
        start = -1;
      }
    }
    vRuns.push(runs);
  }
  const hRuns: Run[][] = [];
  for (let y = 0; y < h; y++) {
    const runs: Run[] = [];
    let start = -1;
    for (let x = 0; x <= w; x++) {
      const on = x < w && isDark(x, y);
      if (on && start < 0) start = x;
      if (!on && start >= 0) {
        if (x - start >= minLen) runs.push({ pos: y, a: start, b: x - 1 });
        start = -1;
      }
    }
    hRuns.push(runs);
  }

  return {
    v: groupRuns(vRuns).map((g) => ({ x: g.pos / scale, y0: g.a / scale, y1: g.b / scale })),
    h: groupRuns(hRuns).map((g) => ({ y: g.pos / scale, x0: g.a / scale, x1: g.b / scale })),
  };
}

// ---------------------------------------------------------------------------

export interface CellRun {
  /** All column edges of the run the click landed in, left to right. */
  colEdges: number[];
  /** All row edges, top to bottom. */
  rowEdges: number[];
  /** Index (within the edges) of the clicked cell. */
  ci: number;
  ri: number;
}

const TOL = 1.2;

/** Merge near-equal numbers (line positions) into one value each. */
function uniq(vals: number[], tol = 0.9): number[] {
  const sorted = [...vals].sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const v of sorted) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(v - last[last.length - 1]!) <= tol) last.push(v);
    else groups.push([v]);
  }
  return groups.map((g) => g.reduce((s, v) => s + v, 0) / g.length);
}

function verticalsAt(lines: PageLines, y: number): number[] {
  return uniq(lines.v.filter((v) => v.y0 - TOL <= y && v.y1 + TOL >= y).map((v) => v.x));
}

/**
 * Starting from a click at (px, py) in page points, find the run of equal-width boxes in that row,
 * and how many rows of the same box layout stack above and below it.
 */
export function findCellRun(lines: PageLines, px: number, py: number): CellRun | null {
  const hs = uniq(lines.h.filter((l) => px >= l.x0 - TOL && px <= l.x1 + TOL).map((l) => l.y));
  const top = [...hs].reverse().find((y) => y <= py);
  const bottom = hs.find((y) => y > py);
  if (top === undefined || bottom === undefined || bottom - top > 90) return null;

  const xs = verticalsAt(lines, (top + bottom) / 2);
  const i = xs.findIndex((x, n) => x <= px && n + 1 < xs.length && px < xs[n + 1]!);
  if (i < 0) return null;

  // Extend sideways over cells of the same width.
  const w0 = xs[i + 1]! - xs[i]!;
  let j = i;
  while (j > 0 && Math.abs(xs[j]! - xs[j - 1]! - w0) <= 1) j--;
  let k = i + 1;
  while (k < xs.length - 1 && Math.abs(xs[k + 1]! - xs[k]! - w0) <= 1) k++;
  const colEdges = xs.slice(j, k + 1);
  const ci = i - j;

  // Extend vertically over rows with the same column layout.
  const cx = (colEdges[0]! + colEdges[1]!) / 2;
  const ys = uniq(lines.h.filter((l) => cx >= l.x0 - TOL && cx <= l.x1 + TOL).map((l) => l.y));
  const hBand = bottom - top;
  const sameLayout = (a: number, b: number) => {
    const found = verticalsAt(lines, (a + b) / 2);
    return colEdges.every((e) => found.some((f) => Math.abs(f - e) <= 1));
  };
  let r0 = ys.findIndex((y) => Math.abs(y - top) <= 0.9);
  let r1 = r0 + 1;
  if (r0 < 0) return null;
  while (r0 > 0 && Math.abs(ys[r0]! - ys[r0 - 1]! - hBand) <= 1 && sameLayout(ys[r0 - 1]!, ys[r0]!)) r0--;
  while (r1 < ys.length - 1 && Math.abs(ys[r1 + 1]! - ys[r1]! - hBand) <= 1 && sameLayout(ys[r1]!, ys[r1 + 1]!)) r1++;
  const rowEdges = ys.slice(r0, r1 + 1);
  const ri = ys.findIndex((y) => Math.abs(y - top) <= 0.9) - r0;

  return { colEdges, rowEdges, ci, ri };
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const isUniform = (edges: number[], tol = 0.4) => {
  const widths = edges.slice(1).map((e, i) => e - edges[i]!);
  return Math.max(...widths) - Math.min(...widths) <= tol;
};

export interface GridShape {
  cols: number;
  rows: number;
  x?: number; y?: number; cellW?: number; cellH?: number;
  colEdges?: number[]; rowEdges?: number[];
}

/**
 * Turn a detected run into grid geometry, starting at the clicked cell.
 * @param cols how many boxes the field uses (default: to the end of the run)
 * @param rows how many rows the field uses (default: 1)
 */
export function gridFromRun(run: CellRun, cols?: number, rows?: number): GridShape {
  const availCols = run.colEdges.length - 1 - run.ci;
  const availRows = run.rowEdges.length - 1 - run.ri;
  const c = Math.max(1, Math.min(cols ?? availCols, availCols));
  const r = Math.max(1, Math.min(rows ?? 1, availRows));
  const colEdges = run.colEdges.slice(run.ci, run.ci + c + 1).map(r2);
  const rowEdges = run.rowEdges.slice(run.ri, run.ri + r + 1).map(r2);
  const shape: GridShape = { cols: c, rows: r };
  if (isUniform(colEdges)) {
    shape.x = colEdges[0]!;
    shape.cellW = r2((colEdges[c]! - colEdges[0]!) / c);
  } else shape.colEdges = colEdges;
  if (isUniform(rowEdges)) {
    shape.y = rowEdges[0]!;
    shape.cellH = r2((rowEdges[r]! - rowEdges[0]!) / r);
  } else shape.rowEdges = rowEdges;
  return shape;
}
