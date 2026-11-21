import type { ClientDoc, PersonDraft } from './client';

export const DEFAULT_BO_THRESHOLD = 20;

export interface BeneficialOwner {
  person: PersonDraft;
  shares: number;
  /** Direct shareholding as a percentage of the issued shares (0 for someone added by hand). */
  directPct: number;
}

type Reg = { boThreshold?: number; subscribers?: ({ personId?: string; sharesToTake?: number } | undefined)[] };

/** "60" or "33.33": no trailing zeros. */
export function fmtPct(n: number): string {
  return String(Number(n.toFixed(2)));
}

/**
 * The natural persons BO1 lists and BO2 is printed for: subscribers holding at least the threshold of the issued
 * shares, plus anyone marked "include", minus anyone marked "do not include".
 */
export function beneficialOwners(doc: ClientDoc): BeneficialOwner[] {
  const reg = doc.registration as Reg;
  const subs = (reg.subscribers ?? []).filter((s): s is NonNullable<typeof s> => !!s && !!s.personId);
  const total = subs.reduce((n, s) => n + (s.sharesToTake ?? 0), 0);
  const threshold = reg.boThreshold ?? DEFAULT_BO_THRESHOLD;
  const out: BeneficialOwner[] = [];
  const seen = new Set<string>();
  for (const s of subs) {
    const person = doc.people.find((x) => x.id === s.personId);
    if (!person || seen.has(person.id)) continue;
    const shares = s.sharesToTake ?? 0;
    const pct = total > 0 ? (shares / total) * 100 : 0;
    const flag = person.beneficialOwner?.include;
    if (flag === 'no' || (flag !== 'yes' && pct < threshold)) continue;
    seen.add(person.id);
    out.push({ person, shares, directPct: pct });
  }
  for (const person of doc.people) {
    if (person.beneficialOwner?.include === 'yes' && !seen.has(person.id)) {
      seen.add(person.id);
      out.push({ person, shares: 0, directPct: 0 });
    }
  }
  return out;
}
