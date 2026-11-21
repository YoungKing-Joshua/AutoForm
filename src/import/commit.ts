import { addPerson, createClient, updateRegistration } from '../db/clients';
import { personLabel } from '../schema/person';
import type { ImportRow } from './parse';

/** Create one draft sole-proprietorship client per included row. Incomplete rows import as drafts too. */
export async function commitRows(rows: ImportRow[]): Promise<number> {
  let n = 0;
  for (const r of rows.filter((x) => x.include)) {
    const label = r.businessName ?? (personLabel(r.person) || 'Imported client');
    const client = await createClient('sole', label);
    const person = await addPerson(client.id, r.person as never);
    await updateRegistration(client.id, {
      proprietorId: person.id,
      ...(r.businessName ? { businessName: r.businessName } : {}),
      ...(r.businessDigitalAddress ? { registeredOffice: { digitalAddress: r.businessDigitalAddress } } : {}),
      ...(r.boxNumber ? { postal: { number: r.boxNumber } } : {}),
    } as never);
    n++;
  }
  return n;
}
