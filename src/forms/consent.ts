import type { ClientDoc, PersonDraft } from '../domain/client';
import { isRealDate } from '../lib/format';
import { B, fullName } from './helpers';
import { phone } from './helpers';

type Reg = {
  companyName?: string;
  ending?: string;
  signing?: { place?: string; date?: string };
  directorIds?: string[];
  secretaryId?: string;
};

export const companyReg = (doc: ClientDoc) => doc.registration as Reg;
export const personById = (doc: ClientDoc, id: string | undefined): PersonDraft | undefined =>
  doc.people.find((x) => x.id === id);

/** "FRESH FOODS GHANA LTD" as it will appear on the Registrar's certificate. */
export function companyFullName(reg: Reg): string {
  return B([reg.companyName, reg.ending].filter(Boolean).join(' '));
}

/** One-line residential address: house, landmark, street, town, district, with the GPS code in brackets. */
export function residenceLine(p: PersonDraft | undefined): string {
  const a = p?.residential;
  if (!a) return '';
  const main = [a.houseNo, a.streetName, a.city, a.district].filter(Boolean).join(', ');
  return B(a.digitalAddress ? `${main} (${a.digitalAddress})` : main);
}

export function contactLine(p: PersonDraft | undefined): string {
  return [phone(p?.mobile1), phone(p?.mobile2)].filter(Boolean).join(' / ');
}

/** "DD/MM/YYYY" for a signing date, '' when unset or not a real date. */
export function slashDate(iso: string | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso) || !isRealDate(iso)) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export const MONTHS = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];

export { fullName };
