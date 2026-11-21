import type { GHANA_REGIONS } from '../schema/common';
import { normalizeDigitalAddress } from '../schema/common';
import { GPS_DISTRICT_CODES, type CodeSource } from './digitalAddressCodes';

type Region = (typeof GHANA_REGIONS)[number];

/**
 * What a Ghana Post GPS digital address says about where a place is. Only a suggestion: it is shown to the
 * user to confirm, never written into a field on its own, and never replaces what the user typed.
 */
export interface AddressSuggestion {
  /** The two-character district code, e.g. "AK". */
  code: string;
  region?: Region;
  district?: string;
  /** When only the region letter is known and it covers several of today's regions. */
  possibleRegions?: Region[];
  /** 'official' (ghanapostgps.com), 'wikipedia' (unverified list) or 'letter' (region letter only). */
  source: CodeSource | 'letter';
  /** One sentence for the user: what is suggested and how sure it is. */
  note: string;
}

/** Regions per first letter, as they appear in the code table (old regions were split in 2018). */
const BY_LETTER = new Map<string, Region[]>();
for (const [code, e] of Object.entries(GPS_DISTRICT_CODES)) {
  const list = BY_LETTER.get(code[0]!) ?? [];
  if (!list.includes(e.region)) list.push(e.region);
  BY_LETTER.set(code[0]!, list);
}

const SOURCE_NOTE: Record<CodeSource, string> = {
  official: 'from the official Ghana Post GPS code guide',
  wikipedia: 'from an unofficial list of codes; please confirm',
};

/** The district code of a digital address, if it looks like one ("AK-039-5028", "ak0395028" -> "AK"). */
export function districtCode(digitalAddress: string | undefined): string | undefined {
  if (!digitalAddress) return undefined;
  const n = normalizeDigitalAddress(digitalAddress);
  return /^[A-Z][A-Z0-9]-\d{3,4}-\d{4}$/.test(n) ? n.slice(0, 2) : undefined;
}

export function suggestFromDigitalAddress(digitalAddress: string | undefined): AddressSuggestion | undefined {
  const code = districtCode(digitalAddress);
  if (!code) return undefined;
  const hit = GPS_DISTRICT_CODES[code];
  if (hit) {
    return {
      code, region: hit.region, district: hit.district, source: hit.source,
      note: `${code} is ${hit.district}, ${hit.region} Region (${SOURCE_NOTE[hit.source]}). Districts have changed since 2017, so check the district.`,
    };
  }
  const regions = BY_LETTER.get(code[0]!);
  if (!regions) return undefined;
  if (regions.length === 1) {
    return {
      code, region: regions[0], source: 'letter',
      note: `${code} is not in the list of district codes; its first letter points to the ${regions[0]} Region. Please confirm.`,
    };
  }
  return {
    code, possibleRegions: regions, source: 'letter',
    note: `${code} is not in the list of district codes; its first letter points to one of: ${regions.join(', ')}. Choose the right one.`,
  };
}

/** Loose comparison of district names: "Sekondi-Takoradi" matches "Sekondi-Takoradi Metropolitan District". */
const districtWords = (s: string) =>
  s.toLowerCase().replace(/\b(metropolitan|metropolis|municipal|district|assembly|area)\b/g, ' ').replace(/[^a-z0-9]+/g, '');

export interface AddressCheck {
  /** Fill these only into empty fields, and only when the user taps to use them. */
  fill: { region?: Region; district?: string };
  /** A typed value that disagrees with the digital address: pointed out, never changed. */
  mismatch?: string;
}

/** Compare the suggestion with what the user typed. */
export function checkAgainstTyped(s: AddressSuggestion, typed: { region?: string; district?: string }): AddressCheck {
  const fill: AddressCheck['fill'] = {};
  if (!typed.region && s.region) fill.region = s.region;
  if (!typed.district && s.district) fill.district = s.district;
  const problems: string[] = [];
  const possible = s.region ? [s.region] : (s.possibleRegions ?? []);
  if (typed.region && possible.length && !possible.includes(typed.region as Region)) {
    problems.push(`the region is ${typed.region}, but ${s.code} points to ${possible.join(' or ')}`);
  }
  if (typed.district && s.district && s.source !== 'letter') {
    const a = districtWords(typed.district);
    const b = districtWords(s.district);
    if (a && b && !a.includes(b) && !b.includes(a)) problems.push(`the district is ${typed.district}, but ${s.code} is listed as ${s.district}`);
  }
  return { fill, ...(problems.length ? { mismatch: `Check the address: ${problems.join('; ')}.` } : {}) };
}
