import { describe, it, expect } from 'vitest';
import raw from '../../../public/forms/form-a.mapping.json?raw';
import { validateMapping } from '../../engine/mapping';
import { FORM_A_KEYS } from './keys';

describe('shipped Form A mapping', () => {
  const m = (() => { const r = validateMapping(JSON.parse(raw)); if (!r.mapping) throw new Error(r.issues.join('; ')); return r.mapping; })();
  it('maps every catalogue key exactly once', () => {
    const keys = m.fields.map((f) => f.key);
    const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
    expect(dupes).toEqual(['sector.Estate/Housing']); // printed twice on the form; both boxes tick together
    const known = FORM_A_KEYS.map((k) => k.key);
    expect(keys.filter((k) => !known.includes(k))).toEqual([]);
    expect(known.filter((k) => !keys.includes(k))).toEqual([]);
  });
});
