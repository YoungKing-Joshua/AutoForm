import { describe, expect, it } from 'vitest';
import { ageOn, dateParts, isRealDate, toBlock, toBoxes } from './format';
import { mergeDeep } from './merge';
import { splitFullName } from './names';

describe('splitFullName', () => {
  it('splits two and three part names', () => {
    expect(splitFullName('Kofi Mensah')).toMatchObject({ firstName: 'Kofi', lastName: 'Mensah', needsReview: false });
    const r = splitFullName('Kwame Asante Mensah');
    expect(r).toMatchObject({ firstName: 'Kwame', middleName: 'Asante', lastName: 'Mensah', needsReview: true });
  });
  it('joins multiple middle names', () => {
    expect(splitFullName('Ama Efua Akua Boateng').middleName).toBe('Efua Akua');
  });
  it('strips titles and handles "Last, First"', () => {
    expect(splitFullName('Dr. Ama Boateng')).toMatchObject({ title: 'Dr', firstName: 'Ama', lastName: 'Boateng' });
    expect(splitFullName('Mensah, Kwame Asante')).toMatchObject({ firstName: 'Kwame', middleName: 'Asante', lastName: 'Mensah' });
  });
  it('does not eat a lone token that looks like a title', () => {
    expect(splitFullName('Miss').firstName).toBe('Miss');
  });
  it('copes with empty input and extra spaces', () => {
    expect(splitFullName('')).toMatchObject({ firstName: '', lastName: '' });
    expect(splitFullName('  Kofi   Mensah ').firstName).toBe('Kofi');
  });
});

describe('format', () => {
  it('uppercases and collapses spaces', () => {
    expect(toBlock('  kofi   mensah ')).toBe('KOFI MENSAH');
    expect(toBlock(undefined)).toBe('');
  });
  it('validates real dates', () => {
    expect(isRealDate('2024-02-29')).toBe(true);
    expect(isRealDate('2025-02-29')).toBe(false);
    expect(isRealDate('2025-13-01')).toBe(false);
  });
  it('splits dates for the DD MM YYYY boxes', () => {
    expect(dateParts('1990-05-04').boxes).toEqual(['0', '4', '0', '5', '1', '9', '9', '0']);
  });
  it('computes age around the birthday', () => {
    const on = new Date(Date.UTC(2026, 4, 14));
    expect(ageOn('2008-05-14', on)).toBe(18);
    expect(ageOn('2008-05-15', on)).toBe(17);
  });
  it('spreads text over boxes', () => {
    expect(toBoxes('AB', 4)).toEqual(['A', 'B', '', '']);
    expect(toBoxes('ABCDE', 3)).toEqual(['A', 'B', 'C']);
  });
});

describe('mergeDeep', () => {
  it('merges nested objects, replaces arrays, deletes on undefined', () => {
    const base = { a: { x: 1, y: 2 }, list: [1, 2], keep: 'k' };
    const out = mergeDeep(base, { a: { y: 3 }, list: [9], keep: undefined });
    expect(out).toEqual({ a: { x: 1, y: 3 }, list: [9] });
    expect(base.a.y).toBe(2); // input untouched
  });
});
