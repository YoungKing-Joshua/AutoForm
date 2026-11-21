import type { ClientDoc } from '../domain/client';
import { sampleCompanyClient, sampleSoleClient } from '../forms/sample';
import { db } from './db';
import { deleteClient } from './clients';

/**
 * Give a sample's people ids unique to that sample. Signatures are stored per person id, so two
 * samples sharing "p1" would otherwise share a signature.
 */
function withOwnPersonIds(doc: ClientDoc): ClientDoc {
  const map = new Map(doc.people.map((p) => [p.id, `${doc.id}-${p.id}`]));
  const to = (id: unknown) => (typeof id === 'string' ? (map.get(id) ?? id) : id);
  const reg = { ...doc.registration } as Record<string, unknown>;
  if (reg.proprietorId) reg.proprietorId = to(reg.proprietorId);
  if (reg.secretaryId) reg.secretaryId = to(reg.secretaryId);
  if (Array.isArray(reg.directorIds)) reg.directorIds = reg.directorIds.map(to);
  if (Array.isArray(reg.subscribers)) {
    reg.subscribers = reg.subscribers.map((s: { personId?: string }) => ({ ...s, personId: to(s?.personId) }));
  }
  return {
    ...doc,
    people: doc.people.map((p) => ({ ...p, id: map.get(p.id) ?? p.id })),
    registration: reg as ClientDoc['registration'],
  };
}

/** The sample clients exactly as they are stored: marked as samples, with their own person ids. */
export function sampleClients(now = Date.now()): ClientDoc[] {
  return [sampleCompanyClient(), sampleSoleClient()].map((c) => ({
    ...withOwnPersonIds(c),
    sample: true,
    createdAt: now,
    updatedAt: now,
  }));
}

/**
 * Add the sample company and sole proprietor. A sample that is already there is left as it is
 * (never overwritten, so edits to it survive). Returns the id of the sample company, to open it.
 */
export async function addSampleClients(): Promise<string> {
  const samples = sampleClients();
  await db.transaction('rw', db.clients, async () => {
    const have = await db.clients.bulkGet(samples.map((s) => s.id));
    await db.clients.bulkAdd(samples.filter((_, i) => !have[i]));
  });
  return samples[0]!.id;
}

/** Remove every client marked as a sample (and their signatures). Real clients are never touched. */
export async function removeSampleClients(): Promise<number> {
  const ids = (await db.clients.toArray()).filter((c) => c.sample === true).map((c) => c.id);
  for (const id of ids) await deleteClient(id);
  return ids.length;
}
