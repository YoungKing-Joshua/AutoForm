import { describe, expect, it } from 'vitest';
import { GHANA_REGIONS } from '../schema/common';
import { checkAgainstTyped, districtCode, suggestFromDigitalAddress } from './digitalAddress';
import { GPS_DISTRICT_CODES } from './digitalAddressCodes';

// Digital addresses here are invented (only the two-letter district codes are real, from the public code table).

describe('the code table', () => {
  it('uses only the 16 regions and well-formed codes, with a source for every entry', () => {
    const entries = Object.entries(GPS_DISTRICT_CODES);
    expect(entries.length).toBeGreaterThan(200);
    for (const [code, e] of entries) {
      expect(code).toMatch(/^[A-Z][A-Z0-9]$/);
      expect(GHANA_REGIONS).toContain(e.region);
      expect(e.district.length).toBeGreaterThan(2);
      expect(['official', 'wikipedia']).toContain(e.source);
    }
  });
  it('marks the codes published on ghanapostgps.com as official', () => {
    const official = Object.entries(GPS_DISTRICT_CODES).filter(([, e]) => e.source === 'official').map(([c]) => c).sort();
    expect(official).toEqual(['GA', 'GB', 'GC', 'GD', 'GE', 'GS', 'GX', 'GY']);
  });
});

describe('suggesting from a digital address', () => {
  it('reads the district code however the address is written', () => {
    expect(districtCode('ak-101-2020')).toBe('AK');
    expect(districtCode('AK1012020')).toBe('AK');
    expect(districtCode('A2-0101-2020')).toBe('A2');
    expect(districtCode('opposite the market')).toBeUndefined();
    expect(districtCode(undefined)).toBeUndefined();
  });

  it('suggests region and district, saying how sure it is', () => {
    expect(suggestFromDigitalAddress('GA-101-2020')).toMatchObject({ region: 'Greater Accra', source: 'official', note: expect.stringMatching(/official/) });
    expect(suggestFromDigitalAddress('AK-101-2020')).toMatchObject({
      region: 'Ashanti', district: 'Kumasi Metropolitan District', source: 'wikipedia', note: expect.stringMatching(/unofficial.*confirm/),
    });
  });

  it('gives the new regions created in 2018, not the old ones', () => {
    expect(suggestFromDigitalAddress('BT-101-2020')?.region).toBe('Bono East');
    expect(suggestFromDigitalAddress('VR-101-2020')?.region).toBe('Oti');
    expect(suggestFromDigitalAddress('N4-101-2020')?.region).toBe('Savannah');
  });

  it('falls back to the region letter for a code not in the list', () => {
    const one = suggestFromDigitalAddress('UZ-101-2020');
    expect(one).toMatchObject({ region: 'Upper East', source: 'letter' });
    expect(one?.district).toBeUndefined();
    const split = suggestFromDigitalAddress('BM-101-2020');
    expect(split).toMatchObject({ source: 'letter' });
    expect(split?.region).toBeUndefined();
    expect(split!.possibleRegions!.sort()).toEqual(['Ahafo', 'Bono', 'Bono East']);
    expect(suggestFromDigitalAddress('QQ-101-2020')).toBeUndefined();
  });
});

describe('comparing with what was typed', () => {
  const s = suggestFromDigitalAddress('AK-101-2020')!;
  it('offers to fill only empty fields', () => {
    expect(checkAgainstTyped(s, {})).toEqual({ fill: { region: 'Ashanti', district: 'Kumasi Metropolitan District' } });
    expect(checkAgainstTyped(s, { region: 'Ashanti' })).toEqual({ fill: { district: 'Kumasi Metropolitan District' } });
  });
  it('accepts short district names and points out real disagreements without changing anything', () => {
    expect(checkAgainstTyped(s, { region: 'Ashanti', district: 'Kumasi' })).toEqual({ fill: {} });
    expect(checkAgainstTyped(s, { region: 'Eastern', district: 'Kumasi Metro' }).mismatch).toMatch(/region is Eastern.*points to Ashanti/);
    expect(checkAgainstTyped(s, { region: 'Ashanti', district: 'Obuasi' }).mismatch).toMatch(/district is Obuasi/);
  });
  it('with only the region letter, any of its regions is fine and districts are not compared', () => {
    const letter = suggestFromDigitalAddress('BM-101-2020')!;
    expect(checkAgainstTyped(letter, { region: 'Ahafo', district: 'Anything' })).toEqual({ fill: {} });
    expect(checkAgainstTyped(letter, { region: 'Volta' }).mismatch).toMatch(/Ahafo|Bono/);
  });
});
