import { describe, expect, it } from 'vitest';
import { sanitizeForPdf, wrapGrid } from './text';

describe('sanitizeForPdf', () => {
  it('leaves plain ASCII alone', () => {
    expect(sanitizeForPdf('KOFI MENSAH 12/B').text).toBe('KOFI MENSAH 12/B');
  });
  it('maps Ghanaian letters and strips accents', () => {
    expect(sanitizeForPdf('ƐDƐM Ɔ').text).toBe('EDEM O');
    expect(sanitizeForPdf('José Zoë').text).toBe('Jose Zoe');
  });
  it('replaces anything else with ? and says so', () => {
    const r = sanitizeForPdf('A漢B');
    expect(r.text).toBe('A?B');
    expect(r.replaced).toEqual(['漢']);
  });
  it('turns curly quotes and tabs into safe characters', () => {
    expect(sanitizeForPdf('O’NEIL\tX').text).toBe("O'NEIL X");
  });
});

describe('wrapGrid', () => {
  it('cuts a single row at the box count', () => {
    expect(wrapGrid('ABCDEFGHIJ', 4, 1)).toEqual({ lines: ['ABCD'], truncated: true });
    expect(wrapGrid('ABC', 4, 1)).toEqual({ lines: ['ABC'], truncated: false });
  });
  it('keeps words together across rows and drops the space at a wrap', () => {
    const r = wrapGrid('KOFI AND SONS FARM', 10, 3);
    expect(r.lines).toEqual(['KOFI AND', 'SONS FARM']);
    expect(r.truncated).toBe(false);
  });
  it('splits a word longer than a row', () => {
    expect(wrapGrid('ABCDEFGHIJKLM', 5, 3).lines).toEqual(['ABCDE', 'FGHIJ', 'KLM']);
  });
  it('flags overflow past the last row', () => {
    const r = wrapGrid('ONE TWO THREE FOUR FIVE SIX', 7, 2);
    expect(r.lines).toEqual(['ONE TWO', 'THREE']);
    expect(r.truncated).toBe(true);
  });
  it('collapses extra whitespace', () => {
    expect(wrapGrid('  A   B ', 10, 2).lines).toEqual(['A B']);
  });
});
