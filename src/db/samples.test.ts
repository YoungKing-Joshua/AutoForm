import { beforeEach, describe, expect, it } from 'vitest';
import { checkReadiness } from '../domain/readiness';
import { sampleCompanyClient, sampleSoleClient } from '../forms/sample';
import { createClient, getClient, patchClient } from './clients';
import { db } from './db';
import { addSampleClients, removeSampleClients, sampleClients } from './samples';
import { getSignatures, saveSignature } from './signatures';

beforeEach(async () => {
  await db.clients.clear();
  await db.settings.clear();
});

describe('sample clients', () => {
  it('adds a sample company and a sole proprietor, marked as samples, and returns the company', async () => {
    const id = await addSampleClients();
    const all = await db.clients.toArray();
    expect(all.map((c) => c.kind).sort()).toEqual(['company', 'sole']);
    expect(all.every((c) => c.sample === true && c.label.startsWith('Sample:'))).toBe(true);
    expect((await getClient(id))?.kind).toBe('company');
  });

  it('gives each sample its own person ids, with every role still pointing at the right person', () => {
    const [co, sole] = sampleClients();
    const ids = [...co!.people, ...sole!.people].map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const reg = co!.registration as { directorIds: string[]; secretaryId: string; subscribers: { personId: string }[] };
    const names = (id: string) => co!.people.find((p) => p.id === id)?.firstName;
    expect(reg.directorIds.map(names)).toEqual(['Kofi', 'Ama']);
    expect(names(reg.secretaryId)).toBe('Yaw');
    expect(reg.subscribers.map((s) => names(s.personId))).toEqual(['Kofi', 'Ama']);
    const proprietor = (sole!.registration as { proprietorId: string }).proprietorId;
    expect(sole!.people.find((p) => p.id === proprietor)?.firstName).toBe('Kofi');
  });

  it('is as complete as the built-in sample data (same readiness result)', () => {
    const [co, sole] = sampleClients();
    for (const [stored, original] of [[co!, sampleCompanyClient()], [sole!, sampleSoleClient()]] as const) {
      const a = checkReadiness(stored);
      const b = checkReadiness(original);
      expect(a.ready).toBe(b.ready);
      expect(a.errors.map((i) => i.message)).toEqual(b.errors.map((i) => i.message));
      expect(a.warnings.map((i) => i.message)).toEqual(b.warnings.map((i) => i.message));
    }
  });

  it('does not duplicate or overwrite samples that are already there', async () => {
    const id = await addSampleClients();
    await patchClient(id, { label: 'Sample: renamed by the user' });
    await addSampleClients();
    expect(await db.clients.count()).toBe(2);
    expect((await getClient(id))?.label).toBe('Sample: renamed by the user');
  });

  it('removes only samples (and their signatures), never real clients', async () => {
    const real = await createClient('sole', 'Real client');
    await addSampleClients();
    const samplePerson = sampleClients()[0]!.people[0]!.id;
    await saveSignature(samplePerson, new Uint8Array([1, 2, 3]));
    expect(await removeSampleClients()).toBe(2);
    expect((await db.clients.toArray()).map((c) => c.id)).toEqual([real.id]);
    expect(await getSignatures([samplePerson])).toEqual({});
  });
});
