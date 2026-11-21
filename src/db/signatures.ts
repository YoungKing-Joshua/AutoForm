import { db } from './db';

const key = (personId: string) => `signature:${personId}`;

/** Processed signature PNG (transparent background) for one person, kept only in this browser. */
export async function saveSignature(personId: string, png: Uint8Array): Promise<void> {
  await db.settings.put({ key: key(personId), value: png });
}

export async function getSignature(personId: string): Promise<Uint8Array | undefined> {
  const row = await db.settings.get(key(personId));
  return row?.value instanceof Uint8Array ? row.value : undefined;
}

export const deleteSignature = (personId: string) => db.settings.delete(key(personId));

/** Signatures for the given people, as { personId: png }. */
export async function getSignatures(personIds: string[]): Promise<Record<string, Uint8Array>> {
  const rows = await db.settings.bulkGet(personIds.map(key));
  const out: Record<string, Uint8Array> = {};
  rows.forEach((r, i) => {
    if (r?.value instanceof Uint8Array) out[personIds[i]!] = r.value;
  });
  return out;
}
