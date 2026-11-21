import { describe, expect, it } from 'vitest';
import { summarise } from './attention';
import { markDuplicatePeople, startReview } from './commitMessage';
import { readMessage } from './message';
import { COMPANY_TEMPLATE } from './templates';

// Invented details only (CLAUDE.md section 9).

const read = (text: string) => {
  const r = readMessage(text);
  return { r, review: startReview(r) };
};

describe('summary after reading', () => {
  it('puts wrong values first, then lines not understood, then a guessed type; then what the forms still need', () => {
    const { r, review } = read('Full name: Yaa Boakye\nEmail: yaa@mailbox\nDigital Address: BS-101-2020\nI will send the rest later');
    const s = summarise(r, review);
    expect(s.good).toBe(false);
    expect(s.fromMessage[0]).toMatchObject({ severity: 'invalid', text: 'Email address “yaa@mailbox”: Is missing its ending, such as .com' });
    expect(s.fromMessage.filter((i) => i.severity === 'invalid')).toHaveLength(1);
    expect(s.fromMessage.some((i) => /^Region “Bono”: Suggested from the digital address/.test(i.text))).toBe(true);
    expect(s.fromMessage.some((i) => i.text === 'Not understood: “I will send the rest later”')).toBe(true);
    expect(s.fromMessage.at(-1)!.who).toBe('Registration type');
    expect(s.missingCount).toBeGreaterThan(5);
    expect(s.headline).toBe(`${s.fromMessage.length + s.missingCount} things to check`);
  });

  it('says "Everything looks good" only when nothing is wrong and nothing is missing', () => {
    const empty = read(COMPANY_TEMPLATE);
    const s = summarise(empty.r, empty.review);
    expect(s.good).toBe(false);
    expect(s.fromMessage[0]).toMatchObject({ severity: 'invalid', text: expect.stringMatching(/No person was found/) });
  });

  it('shows a full name split by position once, not once per name part', () => {
    const { r, review } = read('Full name: Yaa Serwaa Boakye\nPhone: 0207000111');
    const names = summarise(r, review).fromMessage.filter((i) => /name/i.test(i.text));
    expect(names).toEqual([expect.objectContaining({ text: expect.stringMatching(/^Name “Yaa Serwaa Boakye”: Split by position/) })]);
  });

  it('lists a person left out as a duplicate', () => {
    const { r, review } = read('Full name: Yaa Boakye\nGhana Card: GHA-100200300-4');
    const s = summarise(r, markDuplicatePeople(review, new Map([['GHA-100200300-4', 'Hilltop Bakes']])));
    expect(s.fromMessage[0]!.text).toMatch(/Everyone in the message is left out/); // the only person is the duplicate
    expect(s.fromMessage).toContainEqual(expect.objectContaining({ who: 'Person 1 · Yaa Boakye', text: expect.stringMatching(/already saved.*left out/) }));
  });
});
