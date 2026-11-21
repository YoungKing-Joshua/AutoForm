import { beforeEach, describe, expect, it } from 'vitest';
import { addPerson, createClient, getClient, listClients, patchClient, removePerson, updatePerson, updateRegistration } from './clients';
import { exportBackup, importBackup } from './backup';
import { db } from './db';

beforeEach(async () => {
  await db.clients.clear();
});

describe('client repository', () => {
  it('creates a client with a typed blank registration', async () => {
    const c = await createClient('company', '  Fresh Foods  ');
    expect(c).toMatchObject({ kind: 'company', label: 'Fresh Foods', status: 'draft', people: [] });
    expect(await getClient(c.id)).toBeDefined();
  });

  it('adds and deep-updates a person without losing sibling fields', async () => {
    const c = await createClient('sole', 'x');
    const p = await addPerson(c.id, { firstName: 'Kofi', residential: { city: 'Accra', region: 'Greater Accra' } });
    expect(p.nationality).toBe('Ghanaian');
    await updatePerson(c.id, p.id, { residential: { district: 'Ayawaso' } });
    const doc = await getClient(c.id);
    expect(doc!.people[0]).toMatchObject({
      firstName: 'Kofi',
      residential: { city: 'Accra', region: 'Greater Accra', district: 'Ayawaso' },
    });
  });

  it('removing a person clears every role that pointed at them', async () => {
    const c = await createClient('company', 'x');
    const a = await addPerson(c.id);
    const b = await addPerson(c.id);
    await updateRegistration(c.id, {
      directorIds: [a.id, b.id],
      secretaryId: a.id,
      subscribers: [
        { personId: a.id, sharesToTake: 1, considerationCash: 1 },
        { personId: b.id, sharesToTake: 1, considerationCash: 1 },
      ],
    });
    await removePerson(c.id, a.id);
    const reg = (await getClient(c.id))!.registration as Record<string, unknown>;
    expect(reg.directorIds).toEqual([b.id]);
    expect(reg.secretaryId).toBeUndefined();
    expect(reg.subscribers).toEqual([{ personId: b.id, sharesToTake: 1, considerationCash: 1 }]);
  });

  it('lists most recently edited first and bumps updatedAt on edit', async () => {
    const first = await createClient('sole', 'first');
    await new Promise((r) => setTimeout(r, 5));
    await createClient('sole', 'second');
    await new Promise((r) => setTimeout(r, 5));
    await patchClient(first.id, { status: 'printed' });
    expect((await listClients()).map((c) => c.label)).toEqual(['first', 'second']);
  });
});

describe('backup', () => {
  it('round-trips through replace', async () => {
    const c = await createClient('sole', 'Kofi');
    await addPerson(c.id, { firstName: 'Kofi' });
    const json = await exportBackup();
    await db.clients.clear();
    const r = await importBackup(json, 'replace');
    expect(r.added).toBe(1);
    expect((await getClient(c.id))!.people[0]).toMatchObject({ firstName: 'Kofi' });
  });

  it('merge keeps the newer copy and skips the older', async () => {
    const c = await createClient('sole', 'old name');
    const json = await exportBackup(); // snapshot of "old name"
    await patchClient(c.id, { label: 'newer name' });
    const r = await importBackup(json, 'merge');
    expect(r).toEqual({ added: 0, updated: 0, skipped: 1 });
    expect((await getClient(c.id))!.label).toBe('newer name');
  });

  it('rejects files that are not backups', async () => {
    await expect(importBackup('not json', 'merge')).rejects.toThrow(/not valid JSON/);
    await expect(importBackup('{"hello":1}', 'merge')).rejects.toThrow(/not a BizReg Filler backup/);
  });
});
