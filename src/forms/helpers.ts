import type { FormValues } from '../engine/fillPdf';
import { dateParts, toBlock } from '../lib/format';
import { normalizeDigitalAddress, normalizeGhanaCard, normalizePhone, normalizeTin } from '../schema/common';

/** BLOCK CAPITALS, single spaces: what the forms ask for. */
export const B = toBlock;

export const phone = (s: string | undefined) => (s ? normalizePhone(s) : '');

/** "gha-123456789-0" -> "123456789-0": the printed "GHA -" already covers the prefix on the form. */
export function ghanaCardTail(s: string | undefined): string {
  if (!s) return '';
  const card = normalizeGhanaCard(s);
  return card.startsWith('GHA-') ? card.slice(4) : card;
}

/** TIN without punctuation, so it fits the boxes ("GHA-123456789-0" -> "GHA1234567890"). */
export function tinBoxes(s: string | undefined): string {
  return s ? normalizeTin(s).replace(/[^A-Z0-9]/g, '') : '';
}

/** ISO date -> "DDMMYYYY" for the 8 date boxes; '' when not a full date yet. */
export function dateBoxes(iso: string | undefined): string {
  return iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dateParts(iso).boxes.join('') : '';
}

export function digitsOnly(n: number | string | undefined): string {
  return n === undefined ? '' : String(n).replace(/[^\d]/g, '');
}

export interface AddressLike {
  houseNo?: string;
  streetName?: string;
  city?: string;
  district?: string;
  region?: string;
  digitalAddress?: string;
}

/** Standard physical-address block: <prefix>.digitalAddress, .houseNo, .street, .city, .district, .region */
export function addressValues(prefix: string, a: AddressLike | undefined): FormValues {
  return {
    [`${prefix}.digitalAddress`]: a?.digitalAddress ? B(normalizeDigitalAddress(a.digitalAddress)) : '',
    [`${prefix}.houseNo`]: B(a?.houseNo),
    [`${prefix}.street`]: B(a?.streetName),
    [`${prefix}.city`]: B(a?.city),
    [`${prefix}.district`]: B(a?.district),
    [`${prefix}.region`]: B(a?.region),
  };
}

export function fullName(p: { firstName?: string; middleName?: string; lastName?: string } | undefined): string {
  return B([p?.firstName, p?.middleName, p?.lastName].filter(Boolean).join(' '));
}
