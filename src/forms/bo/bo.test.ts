import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { beneficialOwners, fmtPct } from '../../domain/beneficial';
import { validateMapping, type Mapping } from '../../engine/mapping';
import { DEFAULT_PRINT } from '../../engine/printSettings';
import { renderForm } from '../render';
import { sampleCompanyClient } from '../sample';
import type { FormDef } from '../types';
import { formCopies } from '../types';
import { bo1 } from './bo1';
import { bo2 } from './bo2';

const load = (f: FormDef) => {
  const pdf = new Uint8Array(readFileSync(`public/forms/${f.pdfUrl.split('/').pop()}`));
  const r = validateMapping(JSON.parse(readFileSync(`public/forms/${f.mappingUrl.split('/').pop()}`, 'utf8')));
  if (!r.mapping) throw new Error(r.issues.join('; '));
  return { pdf, mapping: r.mapping as Mapping };
};

describe.each([bo1, bo2])('$id mapping', (f) => {
  const { mapping } = load(f);
  it('maps exactly the catalogue keys', () => {
    const keys = mapping.fields.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(f.keys.map((k) => k.key).sort());
  });
  it('only produces mapped keys', () => {
    const keys = new Set(mapping.fields.map((m) => m.key));
    for (const c of formCopies(f, sampleCompanyClient())) expect(Object.keys(c.values).filter((k) => !keys.has(k))).toEqual([]);
  });
});

describe('beneficialOwners', () => {
  const doc = () => sampleCompanyClient(); // p1 600 shares, p2 400
  it('lists subscribers at or above the threshold (default 20%)', () => {
    expect(beneficialOwners(doc()).map((o) => [o.person.id, o.directPct])).toEqual([['p1', 60], ['p2', 40]]);
  });
  it('respects a higher threshold', () => {
    const d = doc();
    (d.registration as { boThreshold?: number }).boThreshold = 50;
    expect(beneficialOwners(d).map((o) => o.person.id)).toEqual(['p1']);
  });
  it('lets a person be forced in or out', () => {
    const d = doc();
    d.people.find((p) => p.id === 'p1')!.beneficialOwner = { include: 'no' };
    d.people.find((p) => p.id === 'p3')!.beneficialOwner = { include: 'yes' };
    expect(beneficialOwners(d).map((o) => o.person.id)).toEqual(['p2', 'p3']);
  });
  it('formats percentages without trailing zeros', () => {
    expect([fmtPct(60), fmtPct(33.333333), fmtPct(12.5)]).toEqual(['60', '33.33', '12.5']);
  });
});

describe('BO1 values', () => {
  const doc = sampleCompanyClient();
  const c = formCopies(bo1, doc);
  it('is one sheet listing the owners', () => {
    expect(c).toHaveLength(1);
    const v = c[0]!.values;
    expect(v['company.name']).toBe('FRESH FOODS GHANA LTD');
    expect(v['type.shares']).toBe(true);
    expect(v['owner1.name']).toBe('KOFI ASANTE MENSAH');
    expect(v['owner2.natural']).toBe(true);
    expect(v['owner3.name']).toBeUndefined();
    expect(v.none).toBe(false);
    expect(v['attest.director.date']).toBe('01122026');
    expect(c[0]!.signers).toEqual({ 'attest.director.signature': 'p1', 'attest.secretary.signature': 'p3' });
  });
  it('ticks "no reportable owners" when nobody qualifies', () => {
    const d = sampleCompanyClient();
    (d.registration as { boThreshold?: number }).boThreshold = 90;
    expect(formCopies(bo1, d)[0]!.values.none).toBe(true);
  });
});

describe('BO2 values', () => {
  const doc = sampleCompanyClient();
  const c = formCopies(bo2, doc);
  it('prints one sheet per owner', () => {
    expect(c).toHaveLength(2);
    expect(c[0]!.label).toContain('KOFI ASANTE MENSAH');
  });
  it('fills the owner particulars', () => {
    const v = c[0]!.values;
    expect(v['bo.firstName']).toBe('KOFI ASANTE');
    expect(v['bo.lastName']).toBe('MENSAH');
    expect(v['bo.dob']).toBe('14-05-1990');
    expect(v['bo.idType']).toBe('GHANA CARD');
    expect(v['bo.idNumber']).toBe('GHA-123456789-0');
    expect(v['bo.idCountry']).toBe('GHANA');
    expect(v['bo.placeOfWork']).toBe('TRADER');
    expect(v['bo.residential']).toContain('WESTERN REGION, GHANA');
    expect(v['bo.service']).toBe(v['bo.residential']);
    expect(v['became.date']).toBe('01/12/2026');
  });
  it('defaults: not a PEP, direct holder, voting rights, majority can appoint directors', () => {
    const v = c[0]!.values;
    expect(v['pep.no']).toBe(true);
    expect(v['pep.domestic']).toBe(false);
    expect(v['share.direct']).toBe(true);
    expect(v['share.pctDirect']).toBe('60');
    expect(v['vote.pct']).toBe('60');
    expect(v['vote.vetoNo']).toBe(true);
    expect(v['appoint.yes']).toBe(true);
    expect(c[1]!.values['appoint.no']).toBe(true);
    expect(v['securities.no']).toBe(true);
    expect(v['control.no']).toBe(true);
  });
  it('fills the PEP block when flagged', () => {
    const d = sampleCompanyClient();
    d.people.find((p) => p.id === 'p2')!.beneficialOwner = {
      pep: 'domestic',
      pepConnection: 'Immediate family of',
      pepReason: 'Judicial Official',
      holder: { firstName: 'Kwame', lastName: 'Boateng', dob: '1960-01-02', role: 'High Court Judge' },
      otherControl: 'Controls the board by agreement',
    };
    const v = formCopies(bo2, d)[1]!.values;
    expect(v['pep.domestic']).toBe(true);
    expect(v['pep.no']).toBe(false);
    expect(v['conn.family']).toBe(true);
    expect(v['reason.judicial']).toBe(true);
    expect(v['holder.firstName']).toBe('KWAME');
    expect(v['holder.dob']).toBe('02-01-1960');
    expect(v['holder.role']).toBe('HIGH COURT JUDGE');
    expect(v['control.yes']).toBe(true);
    expect(v['control.desc']).toBe('CONTROLS THE BOARD BY AGREEMENT');
  });
});

describe('rendering', () => {
  it('prints only the form pages: BO1 2 pages, BO2 2 pages per owner', async () => {
    const doc = sampleCompanyClient();
    for (const [f, pages] of [[bo1, 2], [bo2, 4]] as const) {
      const { pdf, mapping } = load(f);
      const r = await renderForm(f, doc, pdf, mapping, { settings: DEFAULT_PRINT });
      expect((await PDFDocument.load(r.bytes)).getPageCount()).toBe(pages);
      expect(r.warnings).toEqual([]);
    }
  });
});
