import Dexie, { type EntityTable } from 'dexie';
import type { ClientDoc } from '../domain/client';

export interface SettingRow {
  key: string;
  value: unknown;
}

/**
 * All data lives in this browser's IndexedDB: nothing is sent anywhere.
 * That is deliberate (Ghana Card numbers and TINs), but it means clearing site data
 * deletes everything, so use the backup export regularly.
 */
export class AppDB extends Dexie {
  clients!: EntityTable<ClientDoc, 'id'>;
  /** Phase 2 stores per-form print offsets here. */
  settings!: EntityTable<SettingRow, 'key'>;

  constructor(name = 'bizreg-filler') {
    super(name);
    this.version(1).stores({
      clients: 'id, kind, status, updatedAt',
      settings: 'key',
    });
  }
}

export const db = new AppDB();
