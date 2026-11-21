import { db } from '../db/db';
import { validateMapping, type Mapping } from './mapping';

const key = (formId: string) => `mapping:${formId}`;

/** A mapping saved from the calibration tool, if any. It overrides the one bundled with the app. */
export async function loadMappingOverride(formId: string): Promise<Mapping | undefined> {
  const row = await db.settings.get(key(formId));
  if (!row) return undefined;
  return validateMapping(row.value).mapping;
}

export async function saveMappingOverride(formId: string, mapping: Mapping): Promise<void> {
  await db.settings.put({ key: key(formId), value: mapping });
}

export async function clearMappingOverride(formId: string): Promise<void> {
  await db.settings.delete(key(formId));
}

export interface MappingSource {
  id: string;
  mappingUrl: string;
}

/** Saved override first, then the mapping file shipped in /public/forms. */
export async function loadMapping(form: MappingSource): Promise<Mapping> {
  const override = await loadMappingOverride(form.id);
  if (override) return override;
  const res = await fetch(form.mappingUrl);
  if (!res.ok) throw new Error(`Could not load mapping for ${form.id} (${res.status})`);
  const checked = validateMapping(await res.json());
  if (!checked.mapping) throw new Error(`Mapping for ${form.id} is invalid: ${checked.issues.join('; ')}`);
  return checked.mapping;
}

export async function loadPdfBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status}). Is the PDF in public/forms?`);
  return new Uint8Array(await res.arrayBuffer());
}
