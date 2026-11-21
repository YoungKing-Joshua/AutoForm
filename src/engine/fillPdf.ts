import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib';
import { fieldBounds, resolveGrid, type Field, type Mapping, type SignatureField } from './mapping';
import { DEFAULT_PRINT, computeTransform, type PrintSettings, type Transform } from './printSettings';
import { sanitizeForPdf, wrapGrid, wrapWords } from './text';

export type FormValue = string | boolean | undefined;
/** What to write, keyed by field key (e.g. "proprietor.firstName"). Text is drawn as given: make it BLOCK CAPITALS first. */
export type FormValues = Record<string, FormValue>;

export interface FillWarning {
  key: string;
  message: string;
}

export interface FillOptions {
  settings?: PrintSettings;
  /** Draw every mapped field's outline and key, to check a mapping against the form. */
  debug?: boolean;
  /** Zero-based page numbers to output (default: all). */
  pages?: number[];
  /** Signature PNGs by signature field key. Fields without an image are left blank for a pen. */
  images?: Record<string, Uint8Array>;
}

export interface FillResult {
  bytes: Uint8Array;
  warnings: FillWarning[];
}

const CAP_HEIGHT = 0.716; // Helvetica cap height, as a fraction of the font size
const INK = rgb(0.04, 0.04, 0.1);

/**
 * Write values onto a blank form PDF.
 * merged mode: output = the blank page (scaled to the paper) plus the text. overlay mode: text only.
 */
export async function fillForm(
  pdfBytes: Uint8Array,
  mapping: Mapping,
  values: FormValues,
  opts: FillOptions = {},
): Promise<FillResult> {
  const settings = opts.settings ?? DEFAULT_PRINT;
  const warnings: FillWarning[] = [];
  const src = await PDFDocument.load(pdfBytes);
  const out = await PDFDocument.create();
  const signatureCache = new Map<Uint8Array, PDFImage>(); // one embed per image, however many places it is used
  const font = await out.embedFont(StandardFonts.Helvetica);
  const labelFont = await out.embedFont(StandardFonts.Helvetica);

  const pageCount = src.getPageCount();
  const pages = opts.pages ?? Array.from({ length: pageCount }, (_, i) => i);

  for (const i of pages) {
    if (i < 0 || i >= pageCount) continue;
    const srcPage = src.getPage(i);
    // Some ORC/GRA PDFs have a MediaBox that does not start at (0,0): embed the visible area, moved to the origin.
    const cb = srcPage.getCropBox();
    const W = cb.width;
    const H = cb.height;
    const T = computeTransform(settings, W, H);
    const page = out.addPage([T.outW, T.outH]);

    if (settings.mode === 'merged') {
      const embedded = await out.embedPage(srcPage, { left: cb.x, bottom: cb.y, right: cb.x + cb.width, top: cb.y + cb.height }, [1, 0, 0, 1, -cb.x, -cb.y]);
      page.drawPage(embedded!, { x: T.ox, y: T.outH - T.oy - H * T.s, width: W * T.s, height: H * T.s });
    }

    for (const f of mapping.fields.filter((m) => m.page === i)) {
      if (opts.debug) drawDebug(page, labelFont, f, T);
      if (f.type === 'signature') {
        const png = opts.images?.[f.key];
        if (png) {
          try {
            let emb = signatureCache.get(png);
            if (!emb) signatureCache.set(png, (emb = await out.embedPng(png)));
            drawSignature(page, emb, f, T);
          } catch {
            warnings.push({ key: f.key, message: 'Signature image could not be read; left blank' });
          }
        }
        continue;
      }
      const v = values[f.key];
      if (v === undefined || v === '' || v === false) continue;
      drawField(page, font, f, v, T, warnings);
    }
  }

  // Values the caller supplied that have nowhere to go on the form.
  const mappedKeys = new Set(mapping.fields.map((f) => f.key));
  for (const [k, v] of Object.entries(values)) {
    if ((v === undefined || v === '' || v === false) || mappedKeys.has(k)) continue;
    warnings.push({ key: k, message: 'Has a value but no place on the form (not mapped yet)' });
  }

  return { bytes: await out.save(), warnings };
}

/** Fit the image inside the field box, keeping its shape, centred and sitting on the bottom edge. */
function drawSignature(page: PDFPage, img: PDFImage, f: SignatureField, T: Transform) {
  const k = Math.min(f.w / img.width, f.h / img.height);
  const w = img.width * k;
  const h = img.height * k;
  const x = f.x + (f.w - w) / 2;
  const yBottom = f.y + f.h;
  page.drawImage(img, { x: T.ox + x * T.s, y: T.outH - (T.oy + yBottom * T.s), width: w * T.s, height: h * T.s });
}

function drawField(page: PDFPage, font: PDFFont, f: Field, v: string | true, T: Transform, warnings: FillWarning[]) {
  const X = (x: number) => T.ox + x * T.s;
  const Y = (y: number) => T.outH - (T.oy + y * T.s);

  if (f.type === 'check') {
    if (v !== true && !/^(true|yes|x|1)$/i.test(String(v))) return;
    const p = (fx: number, fy: number) => ({ x: X(f.x + f.w * fx), y: Y(f.y + f.h * fy) });
    const thickness = Math.max(0.9, Math.min(f.w, f.h) * 0.13) * T.s;
    page.drawLine({ start: p(0.2, 0.55), end: p(0.42, 0.8), thickness, color: INK });
    page.drawLine({ start: p(0.42, 0.8), end: p(0.82, 0.2), thickness, color: INK });
    return;
  }

  if (typeof v !== 'string') return;
  const clean = sanitizeForPdf(v);
  if (clean.replaced.length) {
    warnings.push({ key: f.key, message: `Characters not printable, replaced with "?": ${[...new Set(clean.replaced)].join(' ')}` });
  }
  const text = clean.text;

  if (f.type === 'grid') {
    const g = resolveGrid(f);
    const layout = wrapGrid(text, g.cols, g.rows);
    if (layout.truncated) {
      warnings.push({ key: f.key, message: `Too long for ${g.cols}×${g.rows} boxes; the end was cut off` });
    }
    layout.lines.forEach((line, r) => {
      const top = g.rowEdges[r]!;
      const cellH = g.rowEdges[r + 1]! - top;
      [...line].forEach((ch, c) => {
        if (ch === ' ') return;
        const left = g.colEdges[c]!;
        const cellW = g.colEdges[c + 1]! - left;
        const size = Math.min(f.size ?? 10, cellH * 0.72, cellW * 0.9);
        const w = font.widthOfTextAtSize(ch, size);
        if (f.clear) {
          const inset = 0.9;
          page.drawRectangle({
            x: X(left + inset),
            y: Y(top + cellH - inset),
            width: (cellW - 2 * inset) * T.s,
            height: (cellH - 2 * inset) * T.s,
            color: rgb(1, 1, 1),
          });
        }
        const cx = left + cellW / 2;
        const baseline = top + cellH / 2 + (CAP_HEIGHT * size) / 2;
        page.drawText(ch, { x: X(cx) - (w * T.s) / 2, y: Y(baseline), size: size * T.s, font, color: INK });
      });
    });
    return;
  }

  if (f.type === 'text') {
    if (f.clear) {
      page.drawRectangle({ x: X(f.x), y: Y(f.y + f.h), width: f.w * T.s, height: f.h * T.s, color: rgb(1, 1, 1) });
    }
    let size = Math.min(f.size ?? 9, f.h * 0.8);
    const width = font.widthOfTextAtSize(text, size);
    if (width > f.w) size = Math.max(5.5, (size * f.w) / width);
    let shown = text;
    while (shown.length > 1 && font.widthOfTextAtSize(shown, size) > f.w) shown = shown.slice(0, -1);
    if (shown.length < text.length) warnings.push({ key: f.key, message: 'Too long for the line; the end was cut off' });
    const baseline = f.y + f.h / 2 + (CAP_HEIGHT * size) / 2;
    page.drawText(shown, { x: X(f.x + 1), y: Y(baseline), size: size * T.s, font, color: INK });
    return;
  }

  if (f.type !== 'paragraph') return;
  const size = f.size ?? 9;
  const layout = wrapWords(text, font, size, f.w - 2, f.lines);
  if (layout.truncated) warnings.push({ key: f.key, message: `Too long for ${f.lines} lines; the end was cut off` });
  layout.lines.forEach((line, i) => {
    const baseline = f.y + i * f.lineH + f.lineH / 2 + (CAP_HEIGHT * size) / 2;
    page.drawText(line, { x: X(f.x + 1), y: Y(baseline), size: size * T.s, font, color: INK });
  });
}

function drawDebug(page: PDFPage, font: PDFFont, f: Field, T: Transform) {
  const b = fieldBounds(f);
  const x = T.ox + b.x * T.s;
  const yTop = T.outH - (T.oy + b.y * T.s);
  page.drawRectangle({
    x,
    y: yTop - b.h * T.s,
    width: b.w * T.s,
    height: b.h * T.s,
    borderColor: rgb(0.85, 0.1, 0.1),
    borderWidth: 0.5,
    opacity: 0,
    borderOpacity: 0.8,
  });
  page.drawText(sanitizeForPdf(f.key).text, { x: x + 1, y: yTop + 1, size: 3.6 * T.s, font, color: rgb(0.85, 0.1, 0.1) });
}

/**
 * Values that fill every mapped box with characters and tick every check, to eyeball a mapping's
 * alignment (and wrapping) without any client data.
 */
export function stressValues(mapping: Mapping): FormValues {
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const out: FormValues = {};
  for (const f of mapping.fields) {
    if (f.type === 'check') out[f.key] = true;
    else if (f.type === 'grid') out[f.key] = alphabet.repeat(Math.ceil((f.cols * (f.rows ?? 1)) / alphabet.length)).slice(0, f.cols * (f.rows ?? 1));
    else if (f.type === 'text') out[f.key] = 'SAMPLE TEXT';
    else if (f.type === 'paragraph') out[f.key] = 'SAMPLE PARAGRAPH TEXT '.repeat(40);
  }
  return out;
}
