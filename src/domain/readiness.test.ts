import { describe, expect, it } from 'vitest';
import { companyClient, person, soleClient } from '../test/fixtures';
import { checkReadiness } from './readiness';

describe('checkReadiness: address against its digital address', () => {
  it('warns (never errors) when the region disagrees with the digital address, and leaves the value alone', () => {
    const c = soleClient();
    c.people[0]!.residential = { ...c.people[0]!.residential, digitalAddress: 'AK-101-2020', region: 'Eastern' };
    const r = checkReadiness(c);
    expect(r.warnings).toContainEqual(expect.objectContaining({ path: 'people[0].residential.region', message: expect.stringMatching(/region is Eastern.*points to Ashanti/) }));
    expect(r.errors.some((e) => /points to/.test(e.message))).toBe(false);
    expect(c.people[0]!.residential.region).toBe('Eastern');
  });
  it('says nothing when they agree', () => {
    const c = soleClient();
    c.people[0]!.residential = { ...c.people[0]!.residential, digitalAddress: 'AK-101-2020', region: 'Ashanti', district: 'Kumasi' };
    expect(checkReadiness(c).warnings.some((w) => /points to|listed as/.test(w.message))).toBe(false);
  });
});

describe('checkReadiness: sole proprietorship', () => {
  it('passes a complete client', () => {
    const r = checkReadiness(soleClient());
    expect(r.errors).toEqual([]);
    expect(r.ready).toBe(true);
  });

  it('reports a missing proprietor field with a path and a plain message', () => {
    const c = soleClient();
    delete c.people[0]!.placeOfBirth;
    const r = checkReadiness(c);
    expect(r.ready).toBe(false);
    expect(r.errors).toContainEqual(
      expect.objectContaining({ path: 'people[0].placeOfBirth', message: 'Required', who: 'Proprietor: Kofi Mensah' }),
    );
  });

  it('reports missing registration fields', () => {
    const c = soleClient();
    delete (c.registration as Record<string, unknown>).businessName;
    expect(checkReadiness(c).errors.map((e) => e.path)).toContain('registration.businessName');
  });

  it('flags a proprietor under 18', () => {
    const c = soleClient();
    c.people[0]!.dob = '2015-01-01';
    expect(checkReadiness(c).errors).toContainEqual(expect.objectContaining({ message: 'Must be 18 or older' }));
  });

  it('warns about a missing TIN and a missing mother\'s name, without blocking', () => {
    const c = soleClient();
    delete c.people[0]!.tin;
    const r = checkReadiness(c);
    expect(r.ready).toBe(true);
    expect(r.warnings.map((w) => w.message)).toEqual(
      expect.arrayContaining([expect.stringMatching(/GRA TIN form/), expect.stringMatching(/Mother's full name/)]),
    );
  });

  it('requires a principal place when it differs from the registered office', () => {
    const c = soleClient();
    (c.registration as Record<string, unknown>).principalSameAsRegistered = false;
    expect(checkReadiness(c).errors.map((e) => e.path)).toContain('registration.principalPlace');
  });

  it('requires an ISIC code or a description', () => {
    const c = soleClient();
    (c.registration as Record<string, unknown>).isicCodes = [];
    expect(checkReadiness(c).errors.map((e) => e.path)).toContain('registration.isicCodes');
    (c.registration as Record<string, unknown>).activityDescription = 'Sells fresh produce';
    expect(checkReadiness(c).errors.map((e) => e.path)).not.toContain('registration.isicCodes');
  });

  it('flags a proprietor id that points at nobody', () => {
    const c = soleClient();
    c.people = [];
    expect(checkReadiness(c).errors).toContainEqual(expect.objectContaining({ message: expect.stringMatching(/no longer exists/) }));
  });
});

describe('checkReadiness: company', () => {
  it('passes a complete company and always reminds about Ghana residency', () => {
    const r = checkReadiness(companyClient());
    expect(r.errors).toEqual([]);
    expect(r.warnings.map((w) => w.message).join(' ')).toMatch(/resident in Ghana/);
  });

  it('rejects the same director twice', () => {
    const c = companyClient();
    (c.registration as Record<string, unknown>).directorIds = ['p1', 'p1'];
    expect(checkReadiness(c).errors.map((e) => e.message)).toContain('The same person is listed as director twice');
  });

  it('rejects a third director with the supplementary-sheet message', () => {
    const c = companyClient();
    c.people.push(person('p3'));
    (c.registration as Record<string, unknown>).directorIds = ['p1', 'p2', 'p3'];
    expect(checkReadiness(c).errors.map((e) => e.message).join(' ')).toMatch(/At most 2 directors/);
  });

  it('checks subscriber shares against authorised shares and stated capital', () => {
    const c = companyClient();
    (c.registration as { shares: { authorisedEquity: number; statedCapital: number } }).shares = {
      authorisedEquity: 600,
      statedCapital: 800,
    };
    const msgs = checkReadiness(c).errors.map((e) => e.message).join(' | ');
    expect(msgs).toMatch(/take 1000 shares but only 600/);
    expect(msgs).toMatch(/exceeds stated capital \(800\)/);
  });

  it('warns about people with no role', () => {
    const c = companyClient();
    c.people.push(person('p9', { firstName: 'Spare' }));
    expect(checkReadiness(c).warnings).toContainEqual(expect.objectContaining({ message: expect.stringMatching(/Not assigned/) }));
  });
});
