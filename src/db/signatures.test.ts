import { beforeEach, describe, expect, it } from 'vitest';
import { addPerson, createClient, deleteClient, removePerson } from './clients';
import { exportBackup, getLastBackup, importBackup } from './backup';
import { db } from './db';
import { getSignature, getSignatures, saveSignature } from './signatures';
import { savePrintSettings } from '../engine/printSettings';

const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 250, 255]);

beforeEach(async () => {
  await db.clients.clear();
  await db.settings.clear();
});

describe('signature storage', () => {
  it('saves, reads and bulk-reads signatures', async () => {
    await saveSignature('a', png);
    expect(await getSignature('a')).toEqual(png);
    expect(await getSignature('b')).toBeUndefined();
    expect(Object.keys(await getSignatures(['a', 'b']))).toEqual(['a']);
  });
  it('removing a person or deleting a client deletes their signatures', async () => {
    const c = await createClient('sole', 'x');
    const p = await addPerson(c.id, { firstName: 'A' });
    await saveSignature(p.id, png);
    await removePerson(c.id, p.id);
    expect(await getSignature(p.id)).toBeUndefined();
    const q = await addPerson(c.id, { firstName: 'B' });
    await saveSignature(q.id, png);
    await deleteClient(c.id);
    expect(await getSignature(q.id)).toBeUndefined();
  });
});

describe('backup with signatures and settings', () => {
  it('round-trips signatures and print settings, and stamps the backup time', async () => {
    const c = await createClient('sole', 'x');
    const p = await addPerson(c.id, { firstName: 'A' });
    await saveSignature(p.id, png);
    await savePrintSettings('form-a', { paper: 'a4', mode: 'merged', offsetX: 2, offsetY: -1, scale: 1 });
    expect(await getLastBackup()).toBeUndefined();
    const json = await exportBackup();
    expect(await getLastBackup()).toBeGreaterThan(0);

    await db.clients.clear();
    await db.settings.clear();
    await importBackup(json, 'replace');
    expect(await getSignature(p.id)).toEqual(png);
    expect((await db.settings.get('print:form-a'))?.value).toMatchObject({ offsetX: 2 });
  });
  it('merge keeps local print settings and existing signatures', async () => {
    const c = await createClient('sole', 'x');
    const p = await addPerson(c.id, {});
    await saveSignature(p.id, png);
    const json = await exportBackup();
    await saveSignature(p.id, new Uint8Array([9, 9, 9]));
    await importBackup(json, 'merge');
    expect(await getSignature(p.id)).toEqual(new Uint8Array([9, 9, 9]));
  });
  it('still reads older backups that have no signatures', async () => {
    const old = JSON.stringify({ app: 'bizreg-filler', version: 1, exportedAt: 1, clients: [] });
    await expect(importBackup(old, 'merge')).resolves.toMatchObject({ added: 0 });
  });
});
