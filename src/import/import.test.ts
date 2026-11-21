import { describe, it, expect } from 'vitest';
import { db } from '../db/db';
import { COLUMNS, columnForHeader } from './columns';
import { commitRows } from './commit';
import { buildImportRow, markDuplicates, parseDate, parseTable, withName } from './parse';
import { buildTemplate, readTable } from './xlsx';

const good = {
  fullName: 'Kofi Asante Mensah', gender: 'Male', dob: '14/05/1990', placeOfBirth: 'Takoradi', occupation: 'Trader',
  ghanaCard: 'gha1234567890', mobile1: '+233 24 412 3456', email: 'Kofi@Example.com', houseNo: 'H/NO 7',
  streetName: 'Liberation Rd', city: 'Takoradi', district: 'Sekondi-Takoradi', region: 'western region', digitalAddress: 'ws0213345',
};

describe('parseDate', () => {
  it('handles the common formats', () => {
    expect(parseDate('14/05/1990')).toBe('1990-05-14');
    expect(parseDate('1-2-1990')).toBe('1990-02-01');
    expect(parseDate('1990-05-14')).toBe('1990-05-14');
    expect(parseDate('14 May 1990')).toBe('1990-05-14');
    expect(parseDate('32874')).toBe('1990-01-01');
    expect(parseDate('14/05/90')).toBeUndefined();
  });
});

describe('buildImportRow', () => {
  it('normalises a clean row with no issues', () => {
    const r = buildImportRow(good, 2);
    expect(r.issues).toEqual([]);
    expect(r.person).toMatchObject({
      firstName: 'Kofi', middleName: 'Asante', lastName: 'Mensah', title: 'Mr', gender: 'Male', dob: '1990-05-14',
      ghanaCard: 'GHA-123456789-0', mobile1: '0244123456', email: 'kofi@example.com', nationality: 'Ghanaian',
    });
    expect(r.person.residential).toMatchObject({ region: 'Western', digitalAddress: 'WS-021-3345' });
    expect(r.needsReview).toBe(true);
  });
  it('reports problems instead of throwing', () => {
    const r = buildImportRow({ fullName: 'Madonna', gender: 'x', dob: 'soon', region: 'Mars' }, 5);
    expect(r.issues.join('|')).toMatch(/Gender "x"/);
    expect(r.issues.join('|')).toMatch(/Date of birth "soon"/);
    expect(r.issues.join('|')).toMatch(/Region "Mars"/);
    expect(r.issues.join('|')).toMatch(/at least a first and last name/);
  });
  it('asks for a title for women rather than guessing', () => {
    const r = buildImportRow({ ...good, fullName: 'Ama Serwaa', gender: 'F' }, 2);
    expect(r.person.title).toBeUndefined();
    expect(r.issues.join('|')).toMatch(/Title/);
    expect(r.notes.join('|')).toMatch(/Mrs, Miss or Ms/);
  });
  it('re-splitting a name clears the review flag', () => {
    const r = withName(buildImportRow(good, 2), { firstName: 'Kofi Asante', middleName: '' });
    expect(r.person.firstName).toBe('Kofi Asante');
    expect(r.person.middleName).toBeUndefined();
    expect(r.needsReview).toBe(false);
  });
});

describe('parseTable / headers', () => {
  it('matches template headings and common alternatives', () => {
    expect(columnForHeader('Full Name*')).toBe('fullName');
    expect(columnForHeader('Ghana Card No.')).toBe('ghanaCard');
    expect(columnForHeader("Mother's Full Name")).toBe('mothersFullName');
    expect(columnForHeader('Digital Address (Business)')).toBe('businessDigitalAddress');
    expect(columnForHeader('Whatever')).toBeUndefined();
  });
  it('skips blank rows and reports missing columns', () => {
    const t = parseTable([['Full Name', 'Gender', 'Colour'], ['Ama Boateng', 'F', 'red'], ['', '', '']]);
    expect(t.rows).toHaveLength(1);
    expect(t.ignoredHeaders).toEqual(['Colour']);
    expect(t.missingRequired).toContain('Email');
  });
  it('flags duplicate Ghana Cards', () => {
    const a = buildImportRow(good, 2);
    const b = buildImportRow(good, 3);
    const rows = markDuplicates([a, b], ['GHA-999999999-9']);
    expect(rows[0]!.include).toBe(true);
    expect(rows[1]!.include).toBe(false);
    expect(markDuplicates([a], ['GHA-123456789-0'])[0]!.include).toBe(false);
  });
});

describe('xlsx template round trip', () => {
  it('builds a template whose headings the importer understands', async () => {
    const bytes = await buildTemplate();
    const table = await readTable(bytes);
    expect(table[0]).toHaveLength(COLUMNS.length);
    const t = parseTable(table);
    expect(t.missingRequired).toEqual([]);
    expect(t.ignoredHeaders).toEqual([]);
    expect(t.rows).toHaveLength(1); // the grey example row
    expect(t.rows[0]!.issues).toEqual([]);
  }, 20_000); // loading exceljs cold takes ~5 s when the whole suite runs in parallel
});

describe('commitRows', () => {
  it('creates a draft client with the person as proprietor', async () => {
    await db.clients.clear();
    const row = buildImportRow({ ...good, businessName: 'Kofi Fresh', businessDigitalAddress: 'ws1436447', boxNumber: '12' }, 2);
    expect(await commitRows([row, { ...row, include: false }])).toBe(1);
    const [c] = await db.clients.toArray();
    expect(c!.label).toBe('Kofi Fresh');
    expect(c!.people).toHaveLength(1);
    const reg = c!.registration as { proprietorId?: string; businessName?: string; registeredOffice?: { digitalAddress?: string }; postal?: { number?: string } };
    expect(reg.proprietorId).toBe(c!.people[0]!.id);
    expect(reg.businessName).toBe('Kofi Fresh');
    expect(reg.registeredOffice?.digitalAddress).toBe('WS-143-6447');
    expect(reg.postal?.number).toBe('12');
  });
});
