import { describe, expect, it } from 'vitest';
import type { ClientDoc } from '../../domain/client';
import { sampleSoleClient } from '../sample';
import { FORM_A_KEYS } from './keys';
import { buildFormAValues } from './values';

describe('Form A key list', () => {
  it('has unique keys', () => {
    const keys = FORM_A_KEYS.map((k) => k.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe('buildFormAValues', () => {
  const v = buildFormAValues(sampleSoleClient());

  it('writes text in block capitals', () => {
    expect(v['business.name']).toBe('KOFI AND SONS FRESH FARM PRODUCE AND GENERAL MERCHANDISE');
    expect(v['proprietor.firstName']).toBe('KOFI');
    expect(v['contact.email']).toBe('INFO@KOFIFRESH.EXAMPLE.COM');
    expect(v['declaration.name']).toBe('KOFI ASANTE MENSAH');
  });

  it('formats identifiers for the boxes', () => {
    expect(v['proprietor.ghanaCard']).toBe('123456789-0');
    expect(v['proprietor.tin']).toBe('GHA1234567890');
    expect(v['proprietor.dob']).toBe('14051990');
    expect(v['commencement.date']).toBe('01122026');
    expect(v['office.digitalAddress']).toBe('WS-143-6447');
    expect(v['proprietor.mobile1']).toBe('0244123456');
    expect(v['msme.revenue']).toBe('50000');
    expect(v['msme.employees']).toBe('3');
  });

  it('sets the right tick boxes', () => {
    expect(v['sector.Food Industry']).toBe(true);
    expect(v['sector.Commerce/ Trading']).toBe(true);
    expect(v['sector.Legal']).toBe(false);
    expect(v['proprietor.title.mr']).toBe(true);
    expect(v['proprietor.title.mrs']).toBe(false);
    expect(v['proprietor.gender.male']).toBe(true);
    expect(v['premises.rented']).toBe(true);
    expect(v['bop.later']).toBe(true);
    expect(v['bop.now']).toBe(false);
    expect(v['principal.same']).toBe(true);
    expect(v['postal.type.poBox']).toBe(true);
  });

  it('leaves the principal place blank when it is the same as the registered office', () => {
    expect(v['principal.houseNo']).toBeUndefined();
  });

  it('fills the principal place when it differs', () => {
    const doc = sampleSoleClient();
    Object.assign(doc.registration, {
      principalSameAsRegistered: false,
      principalPlace: { houseNo: 'Plot 9', streetName: 'Market Rd', city: 'Tarkwa', district: 'Tarkwa-Nsuaem', region: 'Western', digitalAddress: 'ws0010002' },
    });
    const w = buildFormAValues(doc);
    expect(w['principal.same']).toBe(false);
    expect(w['principal.houseNo']).toBe('PLOT 9');
    expect(w['principal.digitalAddress']).toBe('WS-001-0002');
  });

  it('leaves the TIN boxes empty when the proprietor has none', () => {
    const doc = sampleSoleClient();
    delete doc.people[0]!.tin;
    const w = buildFormAValues(doc);
    expect(w['proprietor.tin']).toBe('');
  });

  it('records part-rented landlord details only for owner-occupied premises', () => {
    const doc = sampleSoleClient();
    Object.assign(doc.registration, { ownership: 'Owner Occupied', partRented: true, landlordName: 'Ama Boateng' });
    const w = buildFormAValues(doc);
    expect(w['premises.ownerOccupied']).toBe(true);
    expect(w['premises.partRented.yes']).toBe(true);
    expect(w['landlord.name']).toBe('AMA BOATENG');
  });

  it('copes with a blank draft', () => {
    const empty: ClientDoc = { id: 'e', label: 'e', kind: 'sole', status: 'draft', people: [], registration: { kind: 'sole' }, createdAt: 1, updatedAt: 1 };
    const w = buildFormAValues(empty);
    expect(w['business.name']).toBe('');
    expect(w['proprietor.firstName']).toBe('');
  });

  it('only produces keys that exist in the key list', () => {
    const known = new Set(FORM_A_KEYS.map((k) => k.key));
    const unknown = Object.keys(v).filter((k) => !known.has(k));
    expect(unknown).toEqual([]);
  });

  it('every non-empty value type matches the key type (text for boxes, boolean for ticks)', () => {
    for (const def of FORM_A_KEYS) {
      const val = v[def.key];
      if (val === undefined) continue;
      if (def.type === 'check') expect(typeof val, def.key).toBe('boolean');
      else expect(typeof val, def.key).toBe('string');
    }
  });
});
