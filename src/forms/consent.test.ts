import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { validateMapping, type Mapping } from '../engine/mapping';
import { DEFAULT_PRINT } from '../engine/printSettings';
import { sampleCompanyClient } from './sample';
import { form26a } from './form26a';
import { form26b } from './form26b';
import { form26c } from './form26c';
import { buildForm26cCopies } from './form26c/values';
import { renderForm, signerIds } from './render';
import { formCopies, type FormDef } from './types';
import { formsFor } from './registry';

const load = (f: FormDef) => {
  const pdf = new Uint8Array(readFileSync(`public/forms/${f.pdfUrl.split('/').pop()}`));
  const r = validateMapping(JSON.parse(readFileSync(`public/forms/${f.mappingUrl.split('/').pop()}`, 'utf8')));
  if (!r.mapping) throw new Error(r.issues.join('; '));
  return { pdf, mapping: r.mapping as Mapping };
};

describe.each([form26a, form26b, form26c])('$id mapping', (f) => {
  const { mapping } = load(f);
  it('maps exactly the catalogue keys', () => {
    const keys = mapping.fields.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(f.keys.map((k) => k.key).sort());
  });
  it('only produces mapped keys', () => {
    const keys = new Set(mapping.fields.map((m) => m.key));
    for (const c of formCopies(f, sampleCompanyClient())) {
      expect(Object.keys(c.values).filter((k) => !keys.has(k))).toEqual([]);
    }
  });
});

describe('director and secretary forms', () => {
  const doc = sampleCompanyClient();
  it('print one copy per director, one for the secretary', () => {
    expect(formCopies(form26a, doc).map((c) => c.values['person.name'])).toEqual(['KOFI ASANTE MENSAH', 'AMA SERWAA BOATENG']);
    expect(formCopies(form26c, doc)).toHaveLength(2);
    expect(formCopies(form26b, doc)).toHaveLength(1);
    expect(formCopies(form26a, doc).map((c) => c.signers['person.signature'])).toEqual(['p1', 'p2']);
  });
  it('puts the full company name, address and contact on the forms', () => {
    const v = formCopies(form26a, doc)[0]!.values;
    expect(v['company.name']).toBe('FRESH FOODS GHANA LTD');
    expect(v['person.residence']).toContain('LIBERATION ROAD');
    expect(v['person.residence']).toContain('(WS-021-3345)');
    expect(v['person.contact']).toBe('0244123456');
    expect(v.date).toBe('01/12/2026');
  });
  it('fills the secretary qualification and mobile', () => {
    const v = formCopies(form26b, doc)[0]!.values;
    expect(v['person.qualification']).toBe('TERTIARY LEVEL QUALIFICATION');
    expect(v['person.mobile']).toBe('0201234567');
  });
  it('26C: date parts from the signing date, year defaults to this year', () => {
    const v = formCopies(form26c, doc)[1]!.values;
    expect(v['dated.day']).toBe('1');
    expect(v['dated.month']).toBe('DECEMBER');
    expect(v['dated.year']).toBe('2026');
    expect(v['declared.at']).toBe('TAKORADI');
    const noDate = structuredClone(doc);
    delete (noDate.registration as { signing?: unknown }).signing;
    const w = buildForm26cCopies(noDate, new Date('2027-03-04'))[0]!.values;
    expect(w['dated.year']).toBe('2027');
    expect(w['dated.day']).toBe('');
  });
  it('lists the people whose signatures are used', () => {
    expect(signerIds(form26a, doc).sort()).toEqual(['p1', 'p2']);
  });
  it('lists these forms for companies, not sole proprietors', () => {
    expect(formsFor('company').map((f) => f.id)).toEqual(expect.arrayContaining(['form-3', 'form-26a', 'form-26b', 'form-26c']));
    expect(formsFor('sole').map((f) => f.id)).not.toContain('form-26a');
  });
});

describe('renderForm', () => {
  it('joins the copies into one PDF with a page per director', async () => {
    const doc = sampleCompanyClient();
    for (const [f, pages] of [[form26a, 2], [form26b, 1], [form26c, 2]] as const) {
      const { pdf, mapping } = load(f);
      const r = await renderForm(f, doc, pdf, mapping, { settings: DEFAULT_PRINT });
      expect((await PDFDocument.load(r.bytes)).getPageCount()).toBe(pages);
      expect(r.copies).toBe(pages === 1 ? 1 : 2);
      expect(r.warnings).toEqual([]);
      expect(r.signed.of).toBe(pages === 1 ? 1 : 2);
    }
  });
  it('counts signature spaces filled', async () => {
    const { pdf, mapping } = load(form26a);
    const png = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64'));
    const r = await renderForm(form26a, sampleCompanyClient(), pdf, mapping, { settings: DEFAULT_PRINT, signatures: { p1: png } });
    expect(r.signed).toEqual({ have: 1, of: 2 });
  });
});
