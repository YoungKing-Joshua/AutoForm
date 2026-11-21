import type { ClientDoc, PersonDraft } from './client';

type Reg = {
  proprietorId?: string;
  directorIds?: (string | undefined)[];
  secretaryId?: string;
  subscribers?: ({ personId?: string } | undefined)[];
};

/** Everyone in the registration, in filing order, once. */
export function registrationPeople(doc: ClientDoc): PersonDraft[] {
  const reg = doc.registration as Reg;
  const ids =
    doc.kind === 'sole'
      ? [reg.proprietorId]
      : [...(reg.directorIds ?? []), reg.secretaryId, ...(reg.subscribers ?? []).map((s) => s?.personId)];
  const seen = new Set<string>();
  const out: PersonDraft[] = [];
  for (const id of ids) {
    const p = id ? doc.people.find((x) => x.id === id) : undefined;
    if (p && !seen.has(p.id)) {
      seen.add(p.id);
      out.push(p);
    }
  }
  return out;
}

/** The people who need the GRA TIN form: those without a TIN. */
export const peopleWithoutTin = (doc: ClientDoc): PersonDraft[] => registrationPeople(doc).filter((p) => !p.tin);

/** Things the TIN form needs that are still empty for this person (informational). */
export function tinFormGaps(p: PersonDraft): string[] {
  const t = p.tinForm;
  const gaps: string[] = [];
  const notGhana = !!t?.birthCountry && !/^ghana$/i.test(t.birthCountry.trim());
  if (!t?.maritalStatus) gaps.push('marital status');
  if (!notGhana && (!t?.birthRegion || !t?.birthDistrict)) gaps.push('birth region and district');
  if (!t?.idIssueDate || !t?.idExpiryDate) gaps.push('ID issue and expiry dates');
  return gaps;
}
