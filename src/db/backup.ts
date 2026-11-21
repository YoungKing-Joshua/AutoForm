import { z } from 'zod';
import type { ClientDoc } from '../domain/client';
import { db } from './db';

const BACKUP_VERSION = 1;
const LAST_BACKUP = 'lastBackup';

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const fromBase64 = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** When the last backup was downloaded (ms since epoch), if ever. */
export async function getLastBackup(): Promise<number | undefined> {
  const row = await db.settings.get(LAST_BACKUP);
  return typeof row?.value === 'number' ? row.value : undefined;
}

const backupSchema = z.object({
  app: z.literal('bizreg-filler'),
  version: z.literal(BACKUP_VERSION),
  exportedAt: z.number(),
  /** personId -> signature PNG, base64. Added after the first release; older backups simply lack it. */
  signatures: z.record(z.string(), z.string()).optional(),
  /** Print offsets and saved calibrations ("print:*", "mapping:*"). */
  settings: z.record(z.string(), z.unknown()).optional(),
  clients: z.array(
    z.looseObject({
      id: z.string().min(1),
      label: z.string(),
      kind: z.enum(['sole', 'company']),
      status: z.enum(['draft', 'printed', 'filed']),
      people: z.array(z.looseObject({ id: z.string().min(1) })),
      registration: z.looseObject({}),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
});

/** Whole database as a JSON string. Contains personal data: store the file somewhere safe. */
export async function exportBackup(): Promise<string> {
  const clients = await db.clients.toArray();
  const signatures: Record<string, string> = {};
  const settings: Record<string, unknown> = {};
  for (const row of await db.settings.toArray()) {
    if (row.key.startsWith('signature:') && row.value instanceof Uint8Array) signatures[row.key.slice(10)] = toBase64(row.value);
    else if (row.key.startsWith('print:') || row.key.startsWith('mapping:')) settings[row.key] = row.value;
  }
  const now = Date.now();
  await db.settings.put({ key: LAST_BACKUP, value: now });
  return JSON.stringify({ app: 'bizreg-filler', version: BACKUP_VERSION, exportedAt: now, signatures, settings, clients }, null, 2);
}

export interface ImportResult {
  added: number;
  updated: number;
  skipped: number;
}

/**
 * Restore from a backup string.
 * - "merge": keep whichever copy of each client was edited last.
 * - "replace": wipe the database first.
 */
export async function importBackup(json: string, mode: 'merge' | 'replace'): Promise<ImportResult> {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new Error('That file is not valid JSON');
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) throw new Error('That file is not a BizReg Filler backup');
  const incoming = parsed.data.clients as unknown as ClientDoc[];

  const sigRows = Object.entries(parsed.data.signatures ?? {}).map(([id, b64]) => ({ key: `signature:${id}`, value: fromBase64(b64) }));
  const settingRows = Object.entries(parsed.data.settings ?? {}).map(([key, value]) => ({ key, value }));

  return db.transaction('rw', db.clients, db.settings, async () => {
    if (mode === 'replace') {
      await db.clients.clear();
      const old = await db.settings.toCollection().primaryKeys();
      await db.settings.bulkDelete(old.filter((k) => /^(signature|print|mapping):/.test(String(k))));
      await db.clients.bulkAdd(incoming);
      await db.settings.bulkPut([...sigRows, ...settingRows]);
      return { added: incoming.length, updated: 0, skipped: 0 };
    }
    // merge: signatures are filled in only where this device has none; local print settings win
    const have = new Set((await db.settings.toCollection().primaryKeys()).map(String));
    await db.settings.bulkPut([...sigRows, ...settingRows].filter((r) => !have.has(r.key)));
    const existing = await db.clients.bulkGet(incoming.map((c) => c.id));
    const result: ImportResult = { added: 0, updated: 0, skipped: 0 };
    const toPut: ClientDoc[] = [];
    incoming.forEach((c, i) => {
      const cur = existing[i];
      if (!cur) {
        result.added++;
        toPut.push(c);
      } else if (c.updatedAt > cur.updatedAt) {
        result.updated++;
        toPut.push(c);
      } else {
        result.skipped++;
      }
    });
    await db.clients.bulkPut(toPut);
    return result;
  });
}
