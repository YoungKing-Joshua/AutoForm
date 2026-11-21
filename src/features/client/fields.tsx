import type { ReactNode } from 'react';
import { checkAgainstTyped, suggestFromDigitalAddress } from '../../domain/digitalAddress';
import type { Issue } from '../../domain/readiness';

/** Build a nested object from a dotted path: nest('a.b', 1) -> { a: { b: 1 } }. */
export function nest(path: string, value: unknown): Record<string, unknown> {
  return path
    .split('.')
    .reverse()
    .reduce<unknown>((acc, k) => ({ [k]: acc }), value) as Record<string, unknown>;
}

export function getPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);
}

export type IssueFor = (path: string) => Issue | undefined;

export function Field({ label, error, wide, children }: { label: string; error?: Issue; wide?: boolean; children: ReactNode }) {
  return (
    <label className={`fld ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      {children}
      {error && <em className="err">{error.message}</em>}
    </label>
  );
}

/** Saves on blur, so typing never fights a database round-trip. */
export function TextField(p: {
  label: string;
  value: unknown;
  onSave: (v: string) => void;
  error?: Issue;
  type?: 'text' | 'date' | 'number' | 'email' | 'tel';
  wide?: boolean;
  placeholder?: string;
}) {
  const v = p.value === undefined || p.value === null ? '' : String(p.value);
  return (
    <Field label={p.label} error={p.error} wide={p.wide}>
      <input
        key={v}
        type={p.type ?? 'text'}
        defaultValue={v}
        placeholder={p.placeholder}
        onBlur={(e) => e.target.value !== v && p.onSave(e.target.value)}
      />
    </Field>
  );
}

export function TextArea(p: { label: string; value: unknown; onSave: (v: string) => void; error?: Issue }) {
  const v = typeof p.value === 'string' ? p.value : '';
  return (
    <Field label={p.label} error={p.error} wide>
      <textarea key={v} rows={4} defaultValue={v} onBlur={(e) => e.target.value !== v && p.onSave(e.target.value)} />
    </Field>
  );
}

export function SelectField(p: {
  label: string;
  value: unknown;
  options: readonly string[];
  onSave: (v: string) => void;
  error?: Issue;
  blank?: string;
}) {
  return (
    <Field label={p.label} error={p.error}>
      <select value={typeof p.value === 'string' ? p.value : ''} onChange={(e) => p.onSave(e.target.value)}>
        <option value="">{p.blank ?? 'Choose…'}</option>
        {p.options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </Field>
  );
}

/**
 * Under an address: what its digital address says about the region and district. "Use this" fills only the
 * empty fields; a typed value that disagrees is pointed out and never changed.
 */
export function AddressHint({ address, onFill }: { address: unknown; onFill: (patch: { region?: string; district?: string }) => void }) {
  const a = (address ?? {}) as { digitalAddress?: string; region?: string; district?: string };
  const s = suggestFromDigitalAddress(a.digitalAddress);
  if (!s) return null;
  const c = checkAgainstTyped(s, a);
  const canFill = Object.keys(c.fill).length > 0;
  if (!canFill && !c.mismatch) return null;
  return (
    <div className={`addr-hint ${c.mismatch ? 'warn' : ''}`}>
      {canFill && (
        <p>
          <strong>From the digital address:</strong> {s.note}{' '}
          <button className="ghost small" onClick={() => onFill(c.fill)}>
            Use this{c.fill.region && c.fill.district ? ' region and district' : c.fill.region ? ' region' : ' district'}
          </button>
        </p>
      )}
      {c.mismatch && <p>{c.mismatch}</p>}
    </div>
  );
}

export function CheckField(p: { label: string; checked: boolean; onSave: (v: boolean) => void }) {
  return (
    <label className="chk">
      <input type="checkbox" checked={p.checked} onChange={(e) => p.onSave(e.target.checked)} />
      {p.label}
    </label>
  );
}
