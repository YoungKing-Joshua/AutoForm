import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { checkReadiness } from '../../domain/readiness';
import { peopleWithoutTin, tinFormGaps } from '../../domain/tinForm';
import { validateMapping, type Mapping } from '../../engine/mapping';
import { DEFAULT_PRINT } from '../../engine/printSettings';
import { renderForm } from '../render';
import { sampleCompanyClient, sampleSoleClient } from '../sample';
import { formCopies } from '../types';
import { tinForm } from './index';
import { buildTinValues, motherNames, postalBoxes, splitHouse } from './values';

const load = () => {
  const pdf = new Uint8Array(readFileSync('public/forms/tin.pdf'));
  const r = validateMapping(JSON.parse(readFileSync('public/forms/tin.mapping.json', 'utf8')));
  if (!r.mapping) throw new Error(r.issues.join('; '));
  return { pdf, mapping: r.mapping as Mapping };
};

describe('TIN mapping', () => {
  const { mapping } = load();
  it('maps exactly the catalogue keys', () => {
    const keys = mapping.fields.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(tinForm.keys.map((k) => k.key).sort());
  });
  it('only produces mapped keys', () => {
    const keys = new Set(mapping.fields.map((m) => m.key));
    for (const doc of [tinForm.sampleClient(), (() => { const d = sampleSoleClient(); delete d.people[0]!.tin; return d; })()]) {
      for (const c of formCopies(tinForm, doc)) expect(Object.keys(c.values).filter((k) => !keys.has(k))).toEqual([]);
    }
  });
  it('keeps the comb widths the PDF defines', () => {
    const g = (k: string) => mapping.fields.find((m) => m.key === k) as { cols: number };
    expect(g('firstName').cols).toBe(37);
    expect(g('dob').cols).toBe(10);
    expect(g('id.number').cols).toBe(16);
    expect(g('postal.number').cols).toBe(13);
    expect(g('email').cols).toBe(36);
  });
});

describe('helpers', () => {
  it('splits a house number from a house name', () => {
    expect(splitHouse('H/No 12')).toEqual({ number: 'H/NO 12', building: '' });
    expect(splitHouse('H/NO 7 PALM AVENUE')).toEqual({ number: '', building: 'H/NO 7 PALM AVENUE' });
    expect(splitHouse('Palm Court')).toEqual({ number: '', building: 'PALM COURT' });
  });
  it('splits a postal box into prefix and number boxes', () => {
    expect(postalBoxes('P O BOX TK 123')).toBe('TK123');
    expect(postalBoxes('P.O. Box 4567')).toBe('  4567');
    expect(postalBoxes('PMB 12')).toBe('  12');
  });
  it("takes the mother's first and last word as first name and maiden name", () => {
    expect(motherNames({ id: 'x', mothersFullName: 'Abena Serwaa Mensah' })).toEqual({ first: 'ABENA', maiden: 'MENSAH' });
    expect(motherNames({ id: 'x', mothersFullName: 'Abena', tinForm: { mothersMaidenName: 'Boateng' } })).toEqual({ first: 'ABENA', maiden: 'BOATENG' });
  });
});

describe('who gets a TIN form', () => {
  it('one per person in the registration without a TIN', () => {
    const doc = tinForm.sampleClient();
    expect(peopleWithoutTin(doc).map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    doc.people[1]!.tin = 'GHA-111111111-1';
    expect(peopleWithoutTin(doc).map((p) => p.id)).toEqual(['p1', 'p3']);
    expect(formCopies(tinForm, doc)).toHaveLength(2);
  });
  it('a sole proprietor with a TIN needs none, and rendering says so', async () => {
    const doc = sampleSoleClient();
    expect(formCopies(tinForm, doc)).toHaveLength(0);
    const { pdf, mapping } = load();
    await expect(renderForm(tinForm, doc, pdf, mapping, { settings: DEFAULT_PRINT })).rejects.toThrow(/already has a TIN/);
  });
});

describe('TIN values', () => {
  const doc = tinForm.sampleClient();
  const v = buildTinValues(doc, doc.people[0]!);
  it('personal details', () => {
    expect(v.firstName).toBe('KOFI');
    expect(v.middleName).toBe('ASANTE');
    expect(v.lastName).toBe('MENSAH');
    expect(v['title.mr']).toBe(true);
    expect(v['gender.male']).toBe(true);
    expect(v['marital.single']).toBe(true);
    expect(v['marital.married']).toBe(false);
    expect(v.dob).toBe('14/05/1990');
    expect(v.birthCountry).toBe('GHANA');
    expect(v.birthRegion).toBe('WESTERN');
    expect(v['mother.first']).toBe('ABENA');
    expect(v['mother.maiden']).toBe('MENSAH');
    expect(v['registered.no']).toBe(true);
  });
  it('identification, address and contact', () => {
    expect(v['id.national']).toBe(true);
    expect(v['id.number']).toBe('GHA-123456789-0');
    expect(v['id.issueDate']).toBe('10/02/2020');
    expect(v['res.houseNo']).toBe('');
    expect(v['res.building']).toBe('H/NO 7 PALM AVENUE');
    expect(v['res.street']).toBe('LIBERATION ROAD');
    expect(v['postal.pobox']).toBe(true);
    expect(v['postal.number']).toBe('TK123');
    expect(v['postal.same']).toBeUndefined();
    expect(v.mobile).toBe('0244123456');
    expect(v['mobile.purpose']).toBe('P');
    expect(v['declaration.date']).toBe('01/12/2026');
  });
  it('company people are employees of the company; no business section', () => {
    expect(v['category.employee']).toBe(true);
    expect(v['category.employer']).toBe('FRESH FOODS GHANA LTD');
    expect(v['business.name']).toBeUndefined();
    const second = buildTinValues(doc, doc.people[1]!);
    expect(second['title.mrs']).toBe(true);
    expect(second['postal.same']).toBe(true);
    expect(second['marital.married']).toBe(true);
  });
  it('a sole proprietor fills the business section from the registration', () => {
    const d = sampleSoleClient();
    delete d.people[0]!.tin;
    const s = buildTinValues(d, d.people[0]!);
    expect(s['category.self']).toBe(true);
    expect(s['business.name']).toBe('KOFI AND SONS FRESH FARM PRODUCE AND GENERAL MERCHANDISE');
    expect(s['business.turnover']).toBe('50000');
    expect(s['business.employees']).toBe('3');
    expect(s['business.rgd.no']).toBe(true);
    expect(s['business.street']).toBe('LIBERATION ROAD');
  });
  it('a foreign birth country prints N/A for region and district', () => {
    const d = tinForm.sampleClient();
    d.people[0]!.tinForm = { ...d.people[0]!.tinForm, birthCountry: 'Togo' };
    const f = buildTinValues(d, d.people[0]!);
    expect(f.birthCountry).toBe('TOGO');
    expect(f.birthRegion).toBe('N/A');
    expect(f.birthDistrict).toBe('N/A');
    expect(tinFormGaps(d.people[0]!)).not.toContain('birth region and district');
  });
  it('title Miss and Dr use the OTHER box with the title written in', () => {
    const d = tinForm.sampleClient();
    d.people[1]!.title = 'Dr';
    const f = buildTinValues(d, d.people[1]!);
    expect(f['title.other']).toBe(true);
    expect(f['title.specify']).toBe('DR');
  });
});

describe('readiness hints', () => {
  it('lists what the TIN form still needs for people without a TIN', () => {
    const d = sampleCompanyClient();
    const w = checkReadiness(d).warnings.filter((x) => x.path.endsWith('.tinForm'));
    expect(w.length).toBeGreaterThan(0);
    expect(w[0]!.message).toContain('marital status');
    const full = tinForm.sampleClient();
    expect(checkReadiness(full).warnings.filter((x) => x.path.endsWith('.tinForm'))).toEqual([]);
  });
});

describe('rendering', () => {
  it('prints 2 form pages per person (notes pages left out)', async () => {
    const { pdf, mapping } = load();
    const r = await renderForm(tinForm, tinForm.sampleClient(), pdf, mapping, { settings: DEFAULT_PRINT });
    expect((await PDFDocument.load(r.bytes)).getPageCount()).toBe(6);
    expect(r.copies).toBe(3);
    expect(r.warnings.map((w) => `${w.key}: ${w.message}`)).toEqual([]);
  });
});
