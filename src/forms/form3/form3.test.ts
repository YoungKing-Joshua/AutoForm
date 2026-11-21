import { describe, it, expect } from 'vitest';
import raw from '../../../public/forms/form-3.mapping.json?raw';
import { checkReadiness } from '../../domain/readiness';
import { validateMapping } from '../../engine/mapping';
import { sampleCompanyClient } from '../sample';
import { FORM_3_KEYS } from './keys';
import { buildForm3Values } from './values';

const mapping = (() => {
  const r = validateMapping(JSON.parse(raw));
  if (!r.mapping) throw new Error(r.issues.join('; '));
  return r.mapping;
})();

describe('Form 3 mapping', () => {
  it('maps exactly the catalogue keys (sector Estate/Housing is printed twice)', () => {
    const keys = mapping.fields.map((f) => f.key);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual(['sector.Estate/Housing']);
    const known = FORM_3_KEYS.map((k) => k.key);
    expect(keys.filter((k) => !known.includes(k))).toEqual([]);
    expect(known.filter((k) => !keys.includes(k))).toEqual([]);
  });
  it('keeps every field on its page', () => {
    for (const f of mapping.fields) {
      expect(f.page).toBeGreaterThanOrEqual(0);
      expect(f.page).toBeLessThanOrEqual(11);
    }
  });
});

describe('buildForm3Values', () => {
  const doc = sampleCompanyClient();
  const v = buildForm3Values(doc);
  it('sample company is ready to print', () => {
    expect(checkReadiness(doc).errors).toEqual([]);
  });
  it('only produces known keys', () => {
    const known = new Set(FORM_3_KEYS.map((k) => k.key));
    expect(Object.keys(v).filter((k) => !known.has(k))).toEqual([]);
  });
  it('fills company, directors, secretary and subscribers', () => {
    expect(v['company.name']).toBe('FRESH FOODS GHANA');
    expect(v['ending.ltd']).toBe(true);
    expect(v['constitution.standard']).toBe(true);
    expect(v['director1.firstName']).toBe('KOFI');
    expect(v['director2.firstName']).toBe('AMA');
    expect(v['director2.title.mrs']).toBe(true);
    expect(v['director1.decl.insolvent.no']).toBe(true);
    expect(v['director1.decl.insolvent.yes']).toBe(false);
    expect(v['secretary.lastName']).toBe('DARKO');
    expect(v['secretary.qual.0']).toBe(true);
    expect(v['secretary.tin']).toBe('');
    expect(v['subscriber1.shares']).toBe('600');
    expect(v['subscriber2.cash']).toBe('400');
  });
  it('derives share totals from the subscribers', () => {
    expect(v['shares.authorised']).toBe('1000');
    expect(v['shares.issuedEquity']).toBe('1000');
    expect(v['shares.cashEquity']).toBe('1000');
  });
  it('writes digital addresses without hyphens for the short boxes', () => {
    expect(v['office.digitalAddress']).toBe('WS1436447');
    expect(v['director1.res.digitalAddress']).toBe('WS0213345');
  });
  it('uses the alternative attestation by default, the stamp one on request', () => {
    expect(v['attest.alt.director1.name']).toBe('KOFI ASANTE MENSAH');
    expect(v['attest.alt.director2.name']).toBe('AMA SERWAA BOATENG');
    expect(v['attest.alt.secretary.name']).toBe('YAW DARKO');
    expect(v['attest.stamp.director.name']).toBeUndefined();
    const stamped = structuredClone(doc);
    (stamped.registration as { attestation?: string }).attestation = 'stamp';
    const s = buildForm3Values(stamped);
    expect(s['attest.stamp.director.name']).toBe('KOFI ASANTE MENSAH');
    expect(s['attest.alt.director1.name']).toBeUndefined();
  });
  it('requires directors to have an occupational address and other directorships', () => {
    const d = sampleCompanyClient();
    delete d.people[0]!.occupationalAddress;
    delete d.people[0]!.otherDirectorships;
    const msgs = checkReadiness(d).errors.map((e) => e.path);
    expect(msgs.some((p) => p === 'people[0].occupationalAddress')).toBe(true);
    expect(msgs).toContain('people[0].otherDirectorships');
  });
  it('copes with a blank draft', () => {
    const empty = { ...doc, people: [], registration: { kind: 'company' } as never };
    expect(() => buildForm3Values(empty)).not.toThrow();
  });
});
