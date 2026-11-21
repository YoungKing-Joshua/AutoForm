import { z } from 'zod';

/**
 * A mapping says WHERE each value goes on a blank PDF. Coordinates are PDF points measured
 * from the TOP-LEFT of the original (unscaled) page, so they match what you see on screen.
 *
 * Four field types:
 *  - grid:      one character per box, wrapping across rows (most fields on the ORC forms)
 *  - check:     a tick drawn in a box when the value is true
 *  - text:      one line of text in a rectangle, shrunk to fit
 *  - paragraph: word-wrapped text over ruled lines
 */
const base = { key: z.string().min(1), page: z.number().int().min(0) };
const num = z.number();

export const gridFieldSchema = z.object({
  type: z.literal('grid'),
  ...base,
  cols: z.number().int().min(1),
  rows: z.number().int().min(1).optional(),
  /** Uniform grid: top-left of the first cell and the cell size. */
  x: num.optional(),
  y: num.optional(),
  cellW: num.positive().optional(),
  cellH: num.positive().optional(),
  /** Irregular grid: explicit edges (cols + 1 values / rows + 1 values). Overrides x/cellW and y/cellH. */
  colEdges: z.array(num).min(2).optional(),
  rowEdges: z.array(num).min(2).optional(),
  size: num.positive().optional(),
  /** Paint over each box's printed content (e.g. the blue "D D M M Y Y Y Y" hints) before writing in it. */
  clear: z.boolean().optional(),
});

export const checkFieldSchema = z.object({
  type: z.literal('check'),
  ...base,
  x: num,
  y: num,
  w: num.positive(),
  h: num.positive(),
});

export const textFieldSchema = z.object({
  type: z.literal('text'),
  ...base,
  x: num,
  y: num,
  w: num.positive(),
  h: num.positive(),
  size: num.positive().optional(),
  /** Paint the rectangle white first, to cover printed text (e.g. the year "2020" on Form 26C). Only when there is a value. */
  clear: z.boolean().optional(),
});

export const paragraphFieldSchema = z.object({
  type: z.literal('paragraph'),
  ...base,
  x: num,
  y: num,
  w: num.positive(),
  lineH: num.positive(),
  lines: z.number().int().min(1),
  size: num.positive().optional(),
});

/** A rectangle where a person's signature image is placed (above the dotted line). */
export const signatureFieldSchema = z.object({
  type: z.literal('signature'),
  ...base,
  x: num,
  y: num,
  w: num.positive(),
  h: num.positive(),
});

export const fieldSchema = z.discriminatedUnion('type', [
  gridFieldSchema,
  checkFieldSchema,
  textFieldSchema,
  paragraphFieldSchema,
  signatureFieldSchema,
]);

export const mappingSchema = z.object({
  form: z.string().min(1),
  version: z.literal(1),
  fields: z.array(fieldSchema),
});

export type GridField = z.infer<typeof gridFieldSchema>;
export type CheckField = z.infer<typeof checkFieldSchema>;
export type TextField = z.infer<typeof textFieldSchema>;
export type ParagraphField = z.infer<typeof paragraphFieldSchema>;
export type SignatureField = z.infer<typeof signatureFieldSchema>;
export type Field = z.infer<typeof fieldSchema>;
export type Mapping = z.infer<typeof mappingSchema>;
export type FieldType = Field['type'];

export interface ResolvedGrid {
  cols: number;
  rows: number;
  colEdges: number[];
  rowEdges: number[];
}

function uniform(start: number | undefined, step: number | undefined, n: number, what: string): number[] {
  if (start === undefined || step === undefined) {
    throw new Error(`grid needs ${what} edges, or both its start and cell size`);
  }
  return Array.from({ length: n + 1 }, (_, i) => start + i * step);
}

/** Turn a grid field into explicit column and row edges. Throws if it is inconsistent. */
export function resolveGrid(f: GridField): ResolvedGrid {
  const rows = f.rows ?? 1;
  const colEdges = f.colEdges ?? uniform(f.x, f.cellW, f.cols, 'column');
  const rowEdges = f.rowEdges ?? uniform(f.y, f.cellH, rows, 'row');
  if (colEdges.length !== f.cols + 1) throw new Error(`colEdges has ${colEdges.length} values, expected ${f.cols + 1}`);
  if (rowEdges.length !== rows + 1) throw new Error(`rowEdges has ${rowEdges.length} values, expected ${rows + 1}`);
  return { cols: f.cols, rows, colEdges, rowEdges };
}

export interface MappingCheck {
  mapping?: Mapping;
  issues: string[];
}

/** Parse and sanity-check a mapping from untrusted JSON (a file, or an edit in the calibration tool). */
export function validateMapping(raw: unknown): MappingCheck {
  const parsed = mappingSchema.safeParse(raw);
  if (!parsed.success) {
    return { issues: parsed.error.issues.map((i) => `${i.path.join('.') || 'mapping'}: ${i.message}`) };
  }
  const issues: string[] = [];
  parsed.data.fields.forEach((f, i) => {
    if (f.type !== 'grid') return;
    try {
      resolveGrid(f);
    } catch (e) {
      issues.push(`fields.${i} (${f.key}): ${e instanceof Error ? e.message : String(e)}`);
    }
  });
  return issues.length ? { issues } : { mapping: parsed.data, issues };
}

/** Bounding box of a field in page points (top-left origin). */
export function fieldBounds(f: Field): { x: number; y: number; w: number; h: number } {
  switch (f.type) {
    case 'grid': {
      const g = resolveGrid(f);
      const x0 = g.colEdges[0]!;
      const y0 = g.rowEdges[0]!;
      return { x: x0, y: y0, w: g.colEdges[g.cols]! - x0, h: g.rowEdges[g.rows]! - y0 };
    }
    case 'check':
    case 'text':
    case 'signature':
      return { x: f.x, y: f.y, w: f.w, h: f.h };
    case 'paragraph':
      return { x: f.x, y: f.y, w: f.w, h: f.lineH * f.lines };
  }
}

/** Move a field by (dx, dy) points. Edge arrays move with it. */
export function nudgeField<T extends Field>(f: T, dx: number, dy: number): T {
  const out = { ...f } as Field;
  if (out.type === 'grid') {
    if (out.colEdges) out.colEdges = out.colEdges.map((v) => v + dx);
    if (out.rowEdges) out.rowEdges = out.rowEdges.map((v) => v + dy);
    if (out.x !== undefined) out.x += dx;
    if (out.y !== undefined) out.y += dy;
  } else {
    out.x += dx;
    out.y += dy;
  }
  return out as T;
}

/** Round to 2 decimals so saved mappings stay readable. */
export const r2 = (n: number) => Math.round(n * 100) / 100;

/** One field per line: readable and easy to diff when you commit a calibrated mapping. */
export function formatMapping(m: Mapping): string {
  const head = `{\n "form": ${JSON.stringify(m.form)},\n "version": ${m.version},\n "fields": [\n`;
  return head + m.fields.map((f) => '  ' + JSON.stringify(f)).join(',\n') + '\n ]\n}\n';
}
