import { describe, expect, it } from 'vitest';
import { fieldBounds, formatMapping, nudgeField, resolveGrid, validateMapping, type GridField } from './mapping';

const grid: GridField = { type: 'grid', key: 'a', page: 0, cols: 3, rows: 2, x: 10, y: 20, cellW: 5, cellH: 4 };

describe('resolveGrid', () => {
  it('expands a uniform grid into edges', () => {
    const g = resolveGrid(grid);
    expect(g.colEdges).toEqual([10, 15, 20, 25]);
    expect(g.rowEdges).toEqual([20, 24, 28]);
  });
  it('prefers explicit edges and checks their length', () => {
    expect(resolveGrid({ ...grid, colEdges: [0, 1, 3, 6] }).colEdges).toEqual([0, 1, 3, 6]);
    expect(() => resolveGrid({ ...grid, colEdges: [0, 1, 2] })).toThrow(/expected 4/);
  });
  it('rejects a grid with no geometry', () => {
    expect(() => resolveGrid({ type: 'grid', key: 'a', page: 0, cols: 2 })).toThrow(/needs column edges/);
  });
});

describe('validateMapping', () => {
  const good = { form: 'f', version: 1, fields: [grid, { type: 'check', key: 'c', page: 0, x: 1, y: 2, w: 3, h: 3 }] };
  it('accepts a good mapping', () => {
    expect(validateMapping(good).mapping?.fields).toHaveLength(2);
  });
  it('reports schema problems with a path', () => {
    const r = validateMapping({ ...good, fields: [{ type: 'check', key: 'c', page: 0 }] });
    expect(r.mapping).toBeUndefined();
    expect(r.issues.join(' ')).toMatch(/fields\.0/);
  });
  it('reports a grid that cannot be resolved', () => {
    const r = validateMapping({ ...good, fields: [{ type: 'grid', key: 'g', page: 0, cols: 2 }] });
    expect(r.issues[0]).toMatch(/g/);
  });
  it('rejects an unknown version', () => {
    expect(validateMapping({ ...good, version: 2 }).mapping).toBeUndefined();
  });
});

describe('field helpers', () => {
  it('measures bounds', () => {
    expect(fieldBounds(grid)).toEqual({ x: 10, y: 20, w: 15, h: 8 });
    expect(fieldBounds({ type: 'paragraph', key: 'p', page: 0, x: 1, y: 2, w: 30, lineH: 5, lines: 4 })).toEqual({ x: 1, y: 2, w: 30, h: 20 });
  });
  it('nudges uniform and edge-based grids', () => {
    expect(nudgeField(grid, 1, -2)).toMatchObject({ x: 11, y: 18 });
    const e = nudgeField({ ...grid, colEdges: [0, 1, 2, 3], rowEdges: [0, 1, 2] }, 5, 5) as GridField;
    expect(e.colEdges).toEqual([5, 6, 7, 8]);
    expect(e.rowEdges).toEqual([5, 6, 7]);
  });
  it('formats one field per line and round-trips', () => {
    const m = validateMapping(JSON.parse(formatMapping({ form: 'f', version: 1, fields: [grid] }))).mapping;
    expect(m?.fields[0]).toEqual(grid);
    expect(formatMapping({ form: 'f', version: 1, fields: [grid, grid] }).split('\n').filter((l) => l.startsWith('  {'))).toHaveLength(2);
  });
});
