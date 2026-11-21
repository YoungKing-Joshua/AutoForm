import { describe, expect, it } from 'vitest';
import { sampleCompanyClient, sampleSoleClient } from '../forms/sample';
import type { ClientDoc } from './client';
import { countUnder, fieldName, groupByWho, plainIssue, statusLine, stepOf, things } from './plainStatus';
import { checkReadiness } from './readiness';

describe('plain-language issues', () => {
  it('names fields in everyday words, with the address they belong to', () => {
    expect(fieldName('people[0].dob')).toBe('date of birth');
    expect(fieldName('people[1].residential.city')).toBe('home address: city or town');
    expect(fieldName('registration.registeredOffice.digitalAddress')).toBe('business address: digital address');
    expect(fieldName('registration.somethingUnknown')).toBeUndefined();
  });

  it('turns "Required" into "... is missing" and keeps sentences that already stand alone', () => {
    expect(plainIssue({ path: 'people[0].dob', message: 'Required' })).toBe('Date of birth is missing');
    expect(plainIssue({ path: 'people[0].otherDirectorships', message: 'Required (write NONE if there are none)' }))
      .toBe('Other directorships is missing (write NONE if there are none)');
    expect(plainIssue({ path: 'people[0].dob', message: 'Use YYYY-MM-DD' })).toBe('Date of birth: enter the full date');
    expect(plainIssue({ path: 'registration.shares.statedCapital', message: 'Cannot be negative' })).toBe('Shares: stated capital: cannot be negative');
    expect(plainIssue({ path: 'people[0].ghanaCard', message: 'Ghana Card must look like GHA-123456789-0' }))
      .toBe('Ghana Card must look like GHA-123456789-0');
  });

  it('never shows a developer path for a field it does not know', () => {
    expect(plainIssue({ path: 'registration.mystery', message: 'Required' })).toBe('Required');
  });

  it('groups issues by the person they concern and drops repeats', () => {
    const groups = groupByWho([
      { path: 'people[0].dob', message: 'Required', who: 'Director 1: Kofi Mensah' },
      { path: 'registration.companyName', message: 'Required' },
      { path: 'people[0].dob', message: 'Required', who: 'Director 1: Kofi Mensah' },
    ]);
    expect(groups).toEqual([
      { who: 'Director 1: Kofi Mensah', items: ['Date of birth is missing'] },
      { who: 'Business details', items: ['Company name is missing'] },
    ]);
  });

  it('counts the issues inside a folded section, including nested fields, and nothing else', () => {
    const issues = [
      { path: 'registration.registeredOffice.city', message: 'Required' },
      { path: 'registration.registeredOffice.region', message: 'Required' },
      { path: 'registration.registeredOfficeNote', message: 'Required' }, // a different field that only starts the same
      { path: 'registration.subscribers[0].sharesToTake', message: 'Required' },
      { path: 'registration.sectors', message: 'Pick at least one sector' },
      { path: 'people[0].registeredOffice', message: 'x' },
    ];
    expect(countUnder(issues, ['registeredOffice'])).toBe(2);
    expect(countUnder(issues, ['subscribers'])).toBe(1);
    expect(countUnder(issues, ['sectors', 'otherSector'])).toBe(1);
    expect(countUnder(issues, ['auditor'])).toBe(0);
  });

  it('sorts issues into the people step or the business step', () => {
    expect(stepOf({ path: 'people[2].tin', message: 'x' })).toBe('people');
    expect(stepOf({ path: 'registration.directorIds', message: 'x' })).toBe('business');
  });

  it('every message for an empty client reads without code-like paths', () => {
    const blank: ClientDoc = { id: 'x', label: 'x', kind: 'company', status: 'draft', people: [{ id: 'a' }], registration: { kind: 'company', directorIds: ['a'] }, createdAt: 0, updatedAt: 0 };
    const r = checkReadiness(blank);
    for (const i of [...r.errors, ...r.warnings]) expect(plainIssue(i)).not.toMatch(/[[\]]|\w\.\w|^Required$/);
  });
});

describe('client status line', () => {
  const base = sampleSoleClient();
  it('says ready, printed or filed', () => {
    expect(statusLine(base).text).toBe(checkReadiness(base).ready ? 'Ready to print' : expect.any(String));
    expect(statusLine({ ...base, status: 'printed' })).toEqual({ text: 'Printed, waiting to be filed', tone: 'done' });
    expect(statusLine({ ...base, status: 'filed' })).toEqual({ text: 'Filed', tone: 'done' });
  });
  it('counts what is still needed', () => {
    const doc = { ...sampleCompanyClient(), registration: { ...sampleCompanyClient().registration, companyName: undefined } } as ClientDoc;
    const n = checkReadiness(doc).errors.length;
    expect(n).toBeGreaterThan(0);
    expect(statusLine(doc)).toEqual({ text: `${things(n)} still needed`, tone: 'todo' });
  });
  it('says a client with nobody added has just started', () => {
    expect(statusLine({ ...base, people: [] }).tone).toBe('new');
  });
  it('uses singular and plural correctly', () => {
    expect(things(1)).toBe('1 thing');
    expect(things(3)).toBe('3 things');
  });
});
