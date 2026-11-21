import type { ClientDoc, PersonDraft } from '../domain/client';
import { mergeDeep } from '../lib/merge';
import type { DeepPartial } from '../lib/types';
import type { PersonInput } from '../schema/person';
import type { RegistrationInput, RegistrationKind } from '../schema/registration';
import { db } from './db';
import { deleteSignature } from './signatures';

const newId = () => crypto.randomUUID();

async function mutate(id: string, fn: (doc: ClientDoc) => ClientDoc): Promise<ClientDoc> {
  return db.transaction('rw', db.clients, async () => {
    const doc = await db.clients.get(id);
    if (!doc) throw new Error(`Client ${id} not found`);
    const next = { ...fn(doc), updatedAt: Date.now() };
    await db.clients.put(next);
    return next;
  });
}

export async function createClient(kind: RegistrationKind, label: string): Promise<ClientDoc> {
  const now = Date.now();
  const doc: ClientDoc = {
    id: newId(),
    label: label.trim() || (kind === 'sole' ? 'New sole proprietorship' : 'New company'),
    kind,
    status: 'draft',
    people: [],
    // A company is always "limited by shares" (the only kind the app fills); nothing else on screen sets it.
    registration: (kind === 'company' ? { kind, companyType: 'shares' } : { kind }) as DeepPartial<RegistrationInput>,
    createdAt: now,
    updatedAt: now,
  };
  await db.clients.add(doc);
  return doc;
}

export const getClient = (id: string) => db.clients.get(id);

export const listClients = () => db.clients.orderBy('updatedAt').reverse().toArray();

export async function deleteClient(id: string): Promise<void> {
  const doc = await db.clients.get(id);
  await db.clients.delete(id);
  await Promise.all((doc?.people ?? []).map((p) => deleteSignature(p.id)));
}

export const patchClient = (id: string, patch: Partial<Pick<ClientDoc, 'label' | 'status' | 'notes'>>) =>
  mutate(id, (doc) => ({ ...doc, ...patch }));

export const updateRegistration = (id: string, patch: DeepPartial<RegistrationInput>) =>
  mutate(id, (doc) => ({ ...doc, registration: mergeDeep(doc.registration, patch) }));

export async function addPerson(clientId: string, seed: DeepPartial<PersonInput> = {}): Promise<PersonDraft> {
  const person: PersonDraft = { nationality: 'Ghanaian', ...seed, id: newId() };
  await mutate(clientId, (doc) => ({ ...doc, people: [...doc.people, person] }));
  return person;
}

export const updatePerson = (clientId: string, personId: string, patch: DeepPartial<PersonInput>) =>
  mutate(clientId, (doc) => ({
    ...doc,
    people: doc.people.map((p) => (p.id === personId ? { ...mergeDeep(p, patch), id: personId } : p)),
  }));

/** Remove a person and clear every role that pointed at them, so no form references a ghost. */
export const removePerson = async (clientId: string, personId: string) => {
  await deleteSignature(personId);
  return removePersonFromDoc(clientId, personId);
};

const removePersonFromDoc = (clientId: string, personId: string) =>
  mutate(clientId, (doc) => {
    const r = { ...doc.registration } as Record<string, unknown>;
    if (r.proprietorId === personId) delete r.proprietorId;
    if (r.secretaryId === personId) delete r.secretaryId;
    if (Array.isArray(r.directorIds)) r.directorIds = r.directorIds.filter((id) => id !== personId);
    if (Array.isArray(r.subscribers)) {
      r.subscribers = r.subscribers.filter((s: { personId?: string }) => s?.personId !== personId);
    }
    return {
      ...doc,
      people: doc.people.filter((p) => p.id !== personId),
      registration: r as DeepPartial<RegistrationInput>,
    };
  });
