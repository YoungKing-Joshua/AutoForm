import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/db';
import type { Mapping } from './mapping';
import { clearMappingOverride, loadMapping, loadMappingOverride, saveMappingOverride } from './mappingStore';

const m: Mapping = { form: 'form-x', version: 1, fields: [{ type: 'check', key: 'k', page: 0, x: 1, y: 2, w: 3, h: 3 }] };

beforeEach(async () => {
  await db.settings.clear();
});

describe('mapping overrides', () => {
  it('saves, loads (without touching the network) and clears', async () => {
    expect(await loadMappingOverride('form-x')).toBeUndefined();
    await saveMappingOverride('form-x', m);
    expect(await loadMappingOverride('form-x')).toEqual(m);
    expect(await loadMapping({ id: 'form-x', mappingUrl: 'http://invalid.test/none.json' })).toEqual(m);
    await clearMappingOverride('form-x');
    expect(await loadMappingOverride('form-x')).toBeUndefined();
  });
  it('ignores a corrupt override', async () => {
    await db.settings.put({ key: 'mapping:form-x', value: { nonsense: true } });
    expect(await loadMappingOverride('form-x')).toBeUndefined();
  });
});
