import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getClient } from '../db/clients';
import { db } from '../db/db';
import { checkReadiness } from '../domain/readiness';
import { commitReviewed, startReview } from './commitMessage';
import { readMessage, type ReadField, type ReadResult } from './message';

/**
 * Client-message fixtures, in two sets with the same file names and the same structure:
 *  - invented/: made-up details in the formats real clients use. Tracked in git; always tested.
 *  - private/:  the owner's real messages (details partly real), copied byte for byte from samples.txt. Git-ignored;
 *               tested only on a machine that has them, and skipped cleanly on a fresh checkout.
 * These tests check structure only: how many people, which details were recognised, what was flagged and why.
 * They never state a value from the messages (CLAUDE.md section 9).
 */
const FILES = ['sole-labelled-form.txt', 'company-three-people-forwarded.txt', 'company-person-dash-bullets.txt', 'company-person-spaced-bullets.txt'];
const SETS = [
  { dir: 'src/import/fixtures/invented', name: 'invented fixtures', required: true },
  { dir: 'src/import/fixtures/private', name: 'private fixtures (real messages)', required: false },
];

const keys = (fields: Partial<Record<string, ReadField>>) => Object.keys(fields).sort();
const flagged = (fields: Partial<Record<string, ReadField>>) =>
  Object.fromEntries(Object.values(fields).filter((f) => f!.status !== 'ok').map((f) => [f!.key, f!.status]));
const NAME_PARTS = ['firstName', 'lastName', 'middleName'];
const TEMPLATE_PERSON = ['dob', 'digitalAddress', 'email', 'ghanaCard', 'houseNo', 'mobile1', 'mothersFullName', 'placeOfBirth'];
/** The company template asks no region or district: both are suggested from the digital address (phase 14). */
const SUGGESTED = ['district', 'region'];
const SUGGESTED_FLAGS = { region: 'check', district: 'check' };

for (const set of SETS) {
  const present = FILES.every((f) => existsSync(`${set.dir}/${f}`));
  if (!present) {
    if (set.required) throw new Error(`Missing ${set.name} in ${set.dir}`);
    describe(set.name, () => {
      it.skip(`not on this machine (${set.dir} is git-ignored); the invented fixtures cover the same formats`, () => {});
    });
    continue;
  }
  describe(set.name, () => fixtureSuite(set.dir));
}

function fixtureSuite(dir: string) {
  const read = (name: string): ReadResult => readMessage(readFileSync(`${dir}/${name}`, 'utf8'));

  describe('sole proprietor, labelled form', () => {
    const r = read('sole-labelled-form.txt');
    it('is a sole proprietor with one person and nothing left over', () => {
      expect(r).toMatchObject({ kind: 'sole', kindSure: true, notUnderstood: [], addressBeforePerson: true });
      expect(r.people).toHaveLength(1);
    });
    it('recognises every business and personal detail, all valid', () => {
      expect(keys(r.business)).toEqual(['activityDescription', 'businessName', 'employeesEnvisaged', 'ownership', 'partRented', 'revenueEnvisaged']);
      expect(keys(r.people[0]!.fields)).toEqual(
        ['boxNumber', 'city', 'digitalAddress', 'district', 'dob', 'email', 'firstName', 'ghanaCard', 'houseNo', 'lastName', 'middleName', 'mobile1', 'occupation', 'region', 'streetName', 'tin'],
      );
      expect(flagged(r.business)).toEqual({});
      expect(flagged(r.people[0]!.fields)).toEqual({}); // the typed region and district agree with the digital address
    });
  });

  describe('company template forwarded three times in one paste', () => {
    const r = read('company-three-people-forwarded.txt');
    it('finds a company with three people and skips all the template text', () => {
      expect(r).toMatchObject({ kind: 'company', kindSure: true, notUnderstood: [] });
      expect(r.people).toHaveLength(3);
      expect(r.templateLines).toBe(27); // 9 template lines in each of the three forwards
    });
    it('merges the business details repeated in each forward', () => {
      expect(keys(r.business)).toEqual(['activityDescription', 'businessDigitalAddress', 'businessName']);
      expect(flagged(r.business)).toEqual({});
    });
    it('recognises each person, leaving blank answers out', () => {
      expect(keys(r.people[0]!.fields)).toEqual([...TEMPLATE_PERSON, ...SUGGESTED, 'boxNumber', 'landmark', 'firstName', 'lastName'].sort());
      expect(keys(r.people[1]!.fields)).toEqual([...TEMPLATE_PERSON, ...SUGGESTED, 'boxNumber', 'landmark', ...NAME_PARTS].sort());
      expect(keys(r.people[2]!.fields)).toEqual([...TEMPLATE_PERSON, ...SUGGESTED, ...NAME_PARTS].sort());
    });
    it('flags exactly the real problems, plus the region and district suggested from each digital address', () => {
      expect(flagged(r.people[0]!.fields)).toEqual({ email: 'invalid', ...SUGGESTED_FLAGS }); // email without an ending
      expect(flagged(r.people[1]!.fields)).toEqual({ firstName: 'check', middleName: 'check', lastName: 'check', ...SUGGESTED_FLAGS }); // 4-part name
      expect(flagged(r.people[2]!.fields)).toEqual({
        firstName: 'check', middleName: 'check', lastName: 'check', // name possibly surname-first
        houseNo: 'check', // house number field also holds a digital address
        digitalAddress: 'check', // digital address taken out of a longer text
        ...SUGGESTED_FLAGS,
      });
      expect(r.people[0]!.fields.email!.reason).toMatch(/ending/);
      expect(r.people[2]!.fields.digitalAddress!.reason).toMatch(/rest was left out/);
      for (const p of r.people) {
        expect(p.fields.region!.reason).toMatch(/Suggested from the digital address/);
        expect(p.fields.district!.reason).toMatch(/check the district/);
      }
    });
  });

  describe('one person, dash after each label', () => {
    const r = read('company-person-dash-bullets.txt');
    it('finds a company with one person and nothing left over', () => {
      expect(r).toMatchObject({ kind: 'company', kindSure: true, notUnderstood: [] });
      expect(r.people).toHaveLength(1);
    });
    it('drops the "None" box number and keeps everything else', () => {
      expect(keys(r.people[0]!.fields)).toEqual([...TEMPLATE_PERSON, ...SUGGESTED, 'landmark', 'tin', ...NAME_PARTS].sort());
      expect(keys(r.business)).toEqual(['activityDescription', 'businessDigitalAddress', 'businessName']);
    });
    it('flags the unreadable business digital address, the maiden name with its remark, and the name order', () => {
      expect(flagged(r.business)).toEqual({ businessDigitalAddress: 'invalid' });
      expect(flagged(r.people[0]!.fields)).toEqual({ firstName: 'check', middleName: 'check', lastName: 'check', mothersFullName: 'check', ...SUGGESTED_FLAGS });
      expect(r.people[0]!.fields.mothersFullName!.reason).toMatch(/maiden name.*remark/s);
    });
  });

  describe('one person, spaced bullets', () => {
    const r = read('company-person-spaced-bullets.txt');
    it('finds a company with one person and nothing left over', () => {
      expect(r).toMatchObject({ kind: 'company', kindSure: true, notUnderstood: [] });
      expect(r.people).toHaveLength(1);
    });
    it('recognises the person and the business digital address only', () => {
      expect(keys(r.people[0]!.fields)).toEqual([...TEMPLATE_PERSON, ...SUGGESTED, 'boxNumber', 'landmark', 'firstName', 'lastName'].sort());
      expect(keys(r.business)).toEqual(['businessDigitalAddress']);
    });
    it('flags the short Ghana Card, the mistyped digital address and the maiden name', () => {
      expect(flagged(r.people[0]!.fields)).toEqual({ ghanaCard: 'invalid', mothersFullName: 'check', ...SUGGESTED_FLAGS });
      expect(r.people[0]!.fields.ghanaCard!.reason).toMatch(/9 digits/);
      expect(flagged(r.business)).toEqual({ businessDigitalAddress: 'invalid' });
      expect(r.business.businessDigitalAddress!.reason).toMatch(/two letters/);
    });
  });

  describe('end to end', () => {
    it('each becomes a draft client with all its people that the readiness check can handle', async () => {
      await db.clients.clear();
      for (const [f, kind, n] of [
        ['sole-labelled-form.txt', 'sole', 1],
        ['company-three-people-forwarded.txt', 'company', 3],
        ['company-person-dash-bullets.txt', 'company', 1],
        ['company-person-spaced-bullets.txt', 'company', 1],
      ] as const) {
        const id = await commitReviewed(startReview(read(f)));
        const c = (await getClient(id))!;
        expect(c).toMatchObject({ kind, status: 'draft' });
        expect(c.people).toHaveLength(n);
        expect(() => checkReadiness(c)).not.toThrow();
      }
      const sole = (await db.clients.toArray()).find((c) => c.kind === 'sole')!;
      // the address came with the business details, so it became the business address too
      expect(Object.keys((sole.registration as { registeredOffice?: object }).registeredOffice ?? {}).length).toBeGreaterThan(3);
    });

    it('read the same with Windows or plain line endings', () => {
      for (const f of ['sole-labelled-form.txt', 'company-three-people-forwarded.txt']) {
        const text = readFileSync(`${dir}/${f}`, 'utf8');
        expect(text).toContain('\r\n');
        expect(readMessage(text.replace(/\r\n/g, '\n'))).toEqual(readMessage(text));
      }
    });
  });
}
