import { PDFDocument, StandardFonts } from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { describe, expect, it } from 'vitest';
import { fillForm, stressValues } from './fillPdf';
import type { Mapping } from './mapping';
import { DEFAULT_PRINT, computeTransform } from './printSettings';

/** A 2-page Letter "form" with some printed text, so merged vs overlay can be told apart. */
async function blankForm(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < 2; i++) {
    const p = doc.addPage([612, 792]);
    p.drawText(`BLANKFORM${i + 1}`, { x: 50, y: 700, size: 14, font });
  }
  return doc.save();
}

const mapping: Mapping = {
  form: 't',
  version: 1,
  fields: [
    { type: 'grid', key: 'name', page: 0, cols: 5, rows: 2, x: 100, y: 100, cellW: 10, cellH: 10 },
    { type: 'check', key: 'tick', page: 0, x: 200, y: 100, w: 10, h: 10 },
    { type: 'text', key: 'line', page: 0, x: 100, y: 200, w: 120, h: 12 },
    { type: 'paragraph', key: 'para', page: 0, x: 100, y: 300, w: 150, lineH: 12, lines: 2 },
    { type: 'grid', key: 'second', page: 1, cols: 4, x: 50, y: 50, cellW: 12, cellH: 12 },
  ],
};

async function textItems(bytes: Uint8Array, pageNo: number) {
  const doc = await pdfjs.getDocument({ data: bytes.slice(), useSystemFonts: true, verbosity: 0 }).promise;
  const page = await doc.getPage(pageNo);
  const content = await page.getTextContent();
  return content.items
    .filter((i) => 'str' in i)
    .map((i) => {
      const t = (i as { str: string; transform: number[] }).transform;
      return { str: (i as { str: string }).str, x: t[4] as number, y: t[5] as number };
    });
}

describe('fillForm', () => {
  it('outputs A4 pages with the blank form merged in', async () => {
    const { bytes } = await fillForm(await blankForm(), mapping, { name: 'KOFI' });
    const out = await PDFDocument.load(bytes);
    expect(out.getPageCount()).toBe(2);
    const { width, height } = out.getPage(0).getSize();
    expect(width).toBeCloseTo(595.276, 2);
    expect(height).toBeCloseTo(841.89, 2);
    const all = (await textItems(bytes, 1)).map((i) => i.str).join('|');
    expect(all).toContain('BLANKFORM1');
  });

  it('places each grid character at the centre of its box, with the page transform applied', async () => {
    const { bytes } = await fillForm(await blankForm(), mapping, { name: 'KOFI' });
    const items = await textItems(bytes, 1);
    const T = computeTransform(DEFAULT_PRINT, 612, 792);
    const size = 7.2; // min(10, cellH 10 * .72, cellW 10 * .9)
    const font = await (async () => {
      const d = await PDFDocument.create();
      return d.embedFont(StandardFonts.Helvetica);
    })();
    // "K" is the first box: centre x = 105, centre y = 105
    const k = items.find((i) => i.str.startsWith('K'))!;
    const expectedX = T.ox + (105 - font.widthOfTextAtSize('K', size) / 2) * T.s;
    const expectedY = T.outH - (T.oy + (105 + (0.716 * size) / 2) * T.s);
    expect(k.x).toBeCloseTo(expectedX, 0);
    expect(k.y).toBeCloseTo(expectedY, 0);
    // "I" (4th char) is 30pt right of "K" in form space
    const iItem = items.find((i) => i.str === 'I')!;
    expect(iItem.x - k.x).toBeGreaterThan(29 * T.s - 2);
    expect(iItem.x - k.x).toBeLessThan(31 * T.s + 2);
  });

  it('wraps onto the second row and skips spaces', async () => {
    const { bytes } = await fillForm(await blankForm(), mapping, { name: 'AB CDEFGH' });
    const items = await textItems(bytes, 1);
    const a = items.find((i) => i.str.startsWith('A'))!;
    const f = items.find((i) => i.str.startsWith('F'))!;
    const T = computeTransform(DEFAULT_PRINT, 612, 792);
    // "AB" row 1; "CDEFG" (5 cols) cannot fit after "AB", so it starts row 2; "F" is 3rd on row 2.
    expect(a.y - f.y).toBeCloseTo(10 * T.s, 0);
  });

  it('overlay mode leaves the printed form out', async () => {
    const { bytes } = await fillForm(await blankForm(), mapping, { name: 'KOFI' }, { settings: { ...DEFAULT_PRINT, mode: 'overlay' } });
    const all = (await textItems(bytes, 1)).map((i) => i.str).join('|');
    expect(all).not.toContain('BLANKFORM');
    expect(all).toContain('K');
  });

  it('draws ticks, text lines and paragraphs, and only for the requested pages', async () => {
    const { bytes, warnings } = await fillForm(
      await blankForm(),
      mapping,
      { tick: true, line: 'HELLO LINE', para: 'ONE TWO THREE FOUR FIVE SIX SEVEN', second: 'ZZ' },
      { pages: [0] },
    );
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
    const all = (await textItems(bytes, 1)).map((i) => i.str).join('|');
    expect(all).toContain('HELLO LINE');
    expect(all).toContain('ONE TWO');
    expect(all).not.toContain('ZZ');
    expect(warnings.map((w) => w.key)).not.toContain('tick');
  });

  it('warns about truncation, unprintable characters and values with no place on the form', async () => {
    const { warnings } = await fillForm(await blankForm(), mapping, {
      name: 'THIS NAME IS FAR TOO LONG FOR TWO ROWS OF FIVE',
      line: 'A漢B',
      nowhere: 'X',
      emptyIsIgnored: '',
    });
    const msgs = warnings.map((w) => `${w.key}: ${w.message}`).join('\n');
    expect(msgs).toMatch(/name: Too long for 5×2 boxes/);
    expect(msgs).toMatch(/line: Characters not printable/);
    expect(msgs).toMatch(/nowhere: .*not mapped/);
    expect(msgs).not.toMatch(/emptyIsIgnored/);
  });

  it('debug mode labels fields with their keys', async () => {
    const { bytes } = await fillForm(await blankForm(), mapping, {}, { debug: true, pages: [0] });
    const all = (await textItems(bytes, 1)).map((i) => i.str).join('|');
    expect(all).toContain('name');
    expect(all).toContain('para');
  });
});

describe('stressValues', () => {
  it('gives every mapped field something to draw', () => {
    const v = stressValues(mapping);
    expect(Object.keys(v).sort()).toEqual(['line', 'name', 'para', 'second', 'tick']);
    expect(v.tick).toBe(true);
    expect(String(v.name)).toHaveLength(10);
  });
});

describe('signature fields', () => {
  // A real 2x1 PNG (red, blue), so pdf-lib can embed it.
  const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAD0lEQVR42mP8z8Dwn4EIAAA5SgP+MfXeAAAAAElFTkSuQmCC'), (c) => c.charCodeAt(0));
  const sigMapping: Mapping = { form: 't', version: 1, fields: [{ type: 'signature', key: 'sig', page: 0, x: 100, y: 500, w: 100, h: 40 }] };

  it('embeds the image once even when used in two places', async () => {
    const two: Mapping = { ...sigMapping, fields: [...sigMapping.fields, { type: 'signature', key: 'sig2', page: 1, x: 100, y: 500, w: 100, h: 40 }] };
    const blank = await blankForm();
    const r = await fillForm(blank, two, {}, { images: { sig: png, sig2: png } });
    expect(r.warnings).toEqual([]);
    const withOne = await fillForm(blank, two, {}, { images: { sig: png } });
    expect(r.bytes.length).toBeGreaterThan(withOne.bytes.length); // drawn on both pages vs one
    const none = await fillForm(blank, two, {}, {});
    expect(withOne.bytes.length).toBeGreaterThan(none.bytes.length);
  });
  it('leaves the space blank without an image and warns on a corrupt one', async () => {
    const blank = await blankForm();
    expect((await fillForm(blank, sigMapping, {}, {})).warnings).toEqual([]);
    const bad = await fillForm(blank, sigMapping, {}, { images: { sig: new Uint8Array([1, 2, 3]) } });
    expect(bad.warnings[0]?.message).toMatch(/Signature image could not be read/);
  });
  it('ignores signature fields when stress-filling', () => {
    expect(stressValues(sigMapping)).toEqual({});
  });
});
