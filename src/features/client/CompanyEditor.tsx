import type { ClientDoc } from '../../domain/client';
import { updateRegistration } from '../../db/clients';
import { GHANA_REGIONS as REGIONS } from '../../schema/common';
import { ATTESTATIONS, ENDINGS, MAX_SUBSCRIBERS, SECRETARY_QUALIFICATIONS } from '../../schema/registration';
import { personLabel } from '../../schema/person';
import { Fold } from '../ui';
import { AddressHint, CheckField, SelectField, TextArea, TextField, getPath, nest, type IssueFor } from './fields';

const clean = (v: string) => (v.trim() === '' ? undefined : v);
const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Number(v));

interface Sub { personId?: string; sharesToTake?: number; considerationCash?: number }

/** Form 3 company-only details: name, directors, secretary, subscribers, auditor, shares. */
export function CompanyEditor({ doc, issue, needed = () => 0 }: {
  doc: ClientDoc;
  issue: (path: string) => ReturnType<IssueFor>;
  /** How many required things are missing under these registration fields (for the folded sections). */
  needed?: (fields: string[]) => number;
}) {
  const reg = doc.registration as Record<string, unknown> & { directorIds?: string[]; subscribers?: Sub[]; secretaryQualifications?: string[] };
  const set = (path: string, v: unknown) => void updateRegistration(doc.id, nest(path, v) as never);
  const err = (path: string) => issue(`registration.${path}`);
  const t = (label: string, path: string, o: { numeric?: boolean; wide?: boolean; type?: 'number' | 'tel' | 'email' | 'date' } = {}) => (
    <TextField label={label} value={getPath(reg, path)} type={o.type} wide={o.wide} error={err(path)} onSave={(v) => set(path, o.numeric ? num(v) : clean(v))} />
  );
  const personName = (id: string | undefined) => personLabel(doc.people.find((p) => p.id === id)) || '(unnamed)';
  const PersonSelect = (p: { label: string; value?: string; onPick: (id: string | undefined) => void; error?: ReturnType<IssueFor> }) => (
    <label className="fld">
      <span>{p.label}</span>
      <select value={p.value ?? ''} onChange={(e) => p.onPick(clean(e.target.value))}>
        <option value="">Choose…</option>
        {doc.people.map((x) => (<option key={x.id} value={x.id}>{personName(x.id)}</option>))}
      </select>
      {p.error && <em className="err">{p.error.message}</em>}
    </label>
  );

  const dirs = reg.directorIds ?? [];
  const setDir = (i: number, id: string | undefined) => {
    const next = [0, 1].map((n) => (n === i ? id : dirs[n])).filter((x): x is string => !!x);
    set('directorIds', next);
  };
  const subs: Sub[] = reg.subscribers ?? [];
  const setSub = (i: number, patch: Sub) => {
    const next = Array.from({ length: MAX_SUBSCRIBERS }, (_, n) => (n === i ? { ...subs[n], ...patch } : subs[n])).filter((s): s is Sub => !!s && !!s.personId);
    set('subscribers', next);
  };
  const quals = reg.secretaryQualifications ?? [];

  return (
    <section className="card">
      <h3>Company details (Form 3)</h3>
      <div className="grid2">
        {t('Company name*', 'companyName', { wide: true })}
        <SelectField label="Ending with*" value={reg.ending} options={ENDINGS} onSave={(v) => set('ending', clean(v))} error={err('ending')} />
        <SelectField label="Constitution*" value={reg.constitution} options={['standard', 'registered']} onSave={(v) => set('constitution', clean(v))} error={err('constitution')} />
        {t('Presented by: name*', 'presentedBy.name')}
        {t('Presented by: TIN', 'presentedBy.tin')}
        <TextArea label="Nature of business / objects (optional)" value={reg.objects} onSave={(v) => set('objects', clean(v))} />
        <SelectField label="Authentication" value={reg.attestation ?? 'directors'} options={ATTESTATIONS} blank="Two directors + secretary" onSave={(v) => set('attestation', clean(v))} />
        {t('Beneficial owner threshold, % of shares (default 20)', 'boThreshold', { numeric: true })}
        {t('Signing place (26C "declared at")', 'signing.place')}
        {t('Signing date (26A, 26B, 26C; blank = fill by hand)', 'signing.date', { type: 'date' })}
      </div>

      <Fold title="Directors* (two)" needed={needed(['directorIds'])}>
      <div className="grid2">
        {[0, 1].map((i) => (
          <PersonSelect key={i} label={`Director ${i + 1}`} value={dirs[i]} onPick={(id) => setDir(i, id)} error={i === 0 ? err('directorIds') : undefined} />
        ))}
      </div>
      </Fold>

      <Fold title="Company secretary*" needed={needed(['secretaryId', 'secretaryQualifications'])}>
      <div className="grid2">
        <PersonSelect label="Secretary (individual)" value={reg.secretaryId as string | undefined} onPick={(id) => set('secretaryId', id)} error={err('secretaryId')} />
      </div>
      <div className="chips">
        {SECRETARY_QUALIFICATIONS.map((q) => (
          <CheckField key={q} label={q} checked={quals.includes(q)} onSave={(on) => set('secretaryQualifications', on ? [...quals, q] : quals.filter((x) => x !== q))} />
        ))}
      </div>
      {err('secretaryQualifications') && <em className="err">{err('secretaryQualifications')!.message}</em>}
      </Fold>

      <Fold title={`Subscribers* (up to ${MAX_SUBSCRIBERS})`} needed={needed(['subscribers'])}>
      {Array.from({ length: MAX_SUBSCRIBERS }, (_, i) => (
        <div className="grid3" key={i}>
          <PersonSelect label={`Subscriber ${i + 1}`} value={subs[i]?.personId} onPick={(id) => setSub(i, { personId: id })} error={i === 0 ? err('subscribers') : undefined} />
          <TextField label="Shares to take" type="number" value={subs[i]?.sharesToTake} onSave={(v) => subs[i]?.personId && setSub(i, { sharesToTake: num(v) })} />
          <TextField label="Cash paid (GHS)" type="number" value={subs[i]?.considerationCash} onSave={(v) => subs[i]?.personId && setSub(i, { considerationCash: num(v) })} />
        </div>
      ))}
      </Fold>

      <Fold title="Shares and stated capital" needed={needed(['shares'])}>
      <div className="grid2">
        {t('Authorised equity shares*', 'shares.authorisedEquity', { numeric: true, type: 'number' })}
        {t('Authorised preference shares', 'shares.authorisedPreference', { numeric: true, type: 'number' })}
        {t('Stated capital (GHS)*', 'shares.statedCapital', { numeric: true, type: 'number' })}
      </div>
      <p className="meta">Issued shares and cash paid are totalled from the subscribers.</p>
      </Fold>

      <Fold title="Auditor*" needed={needed(['auditor'])}>
      <div className="grid2">
        {t('Firm name*', 'auditor.firmName', { wide: true })}
        {t('TIN', 'auditor.tin')}
        {t('Ghana Card (individual auditor)', 'auditor.ghanaCard')}
        {t('Mobile*', 'auditor.mobile', { type: 'tel' })}
        {t('Office phone', 'auditor.officePhone', { type: 'tel' })}
        {t('P.O. Box', 'auditor.poBox')}
        {t('PMB / DTD', 'auditor.pmbDtd')}
        {t('House / building / flat*', 'auditor.address.houseNo')}
        {t('Street*', 'auditor.address.streetName')}
        {t('City*', 'auditor.address.city')}
        {t('District*', 'auditor.address.district')}
        <SelectField label="Region*" value={getPath(reg, 'auditor.address.region')} options={REGIONS} onSave={(v) => set('auditor.address.region', clean(v))} error={err('auditor.address.region')} />
        {t('Digital address*', 'auditor.address.digitalAddress')}
        <AddressHint address={getPath(reg, 'auditor.address')} onFill={(patch) => set('auditor.address', patch)} />
      </div>
      </Fold>
    </section>
  );
}
