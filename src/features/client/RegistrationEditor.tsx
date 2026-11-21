import type { ClientDoc } from '../../domain/client';
import { updateRegistration } from '../../db/clients';
import { GHANA_REGIONS } from '../../schema/common';
import { BOP_CHOICES, SECTORS } from '../../schema/business';
import { POSTAL_TYPES } from '../../schema/address';
import { OWNERSHIP } from '../../schema/registration';
import { personLabel } from '../../schema/person';
import { AddressHint, CheckField, SelectField, TextArea, TextField, getPath, nest, type IssueFor } from './fields';

const clean = (v: string) => (v.trim() === '' ? undefined : v);
const num = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? undefined : Number(v));
const BOP_LABEL: Record<string, string> = { now: 'Apply for BOP now', later: 'Apply for BOP later', have: 'Already have a BOP' };

/** Business details shared by Form A and Form 3 (the company-only parts live in CompanyEditor). */
export function RegistrationEditor({ doc, issue }: { doc: ClientDoc; issue: (path: string) => ReturnType<IssueFor> }) {
  const reg = doc.registration as Record<string, unknown>;
  const set = (path: string, v: unknown) => void updateRegistration(doc.id, nest(path, v) as never);
  const err = (path: string) => issue(`registration.${path}`);
  const t = (label: string, path: string, o: { type?: 'date' | 'number' | 'email' | 'tel'; wide?: boolean; numeric?: boolean; placeholder?: string } = {}) => (
    <TextField
      label={label}
      value={getPath(reg, path)}
      type={o.type}
      wide={o.wide}
      placeholder={o.placeholder}
      error={err(path)}
      onSave={(v) => set(path, o.numeric ? num(v) : clean(v))}
    />
  );
  const addr = (base: string) => (
    <div className="grid2">
      {t('House / building / flat*', `${base}.houseNo`)}
      {t('Landmark', `${base}.landmark`)}
      {t('Street*', `${base}.streetName`)}
      {t('City*', `${base}.city`)}
      {t('District*', `${base}.district`)}
      <SelectField label="Region*" value={getPath(reg, `${base}.region`)} options={GHANA_REGIONS} onSave={(v) => set(`${base}.region`, clean(v))} error={err(`${base}.region`)} />
      {t('Digital address*', `${base}.digitalAddress`, { placeholder: 'GA-123-4567' })}
      <AddressHint address={getPath(reg, base)} onFill={(patch) => set(base, patch)} />
    </div>
  );
  const sectors = (reg.sectors as string[] | undefined) ?? [];
  const isic = ((reg.isicCodes as string[] | undefined) ?? []).join(', ');
  const same = reg.principalSameAsRegistered === true;
  const owner = reg.ownership === 'Owner Occupied';
  const proprietors = doc.people.map((p) => p.id);
  const sole = doc.kind === 'sole';

  return (
    <section className="card">
      <h3>{sole ? 'Business details (Form A)' : 'Business details (Form 3)'}</h3>
      {sole && <div className="grid2">
        {t('Business name*', 'businessName', { wide: true })}
        {t('Date of commencement*', 'commencementDate', { type: 'date' })}
        <label className="fld">
          <span>Proprietor*</span>
          <select value={(reg.proprietorId as string) ?? ''} onChange={(e) => set('proprietorId', clean(e.target.value))}>
            <option value="">Choose…</option>
            {proprietors.map((id) => (
              <option key={id} value={id}>{personLabel(doc.people.find((p) => p.id === id)) || '(unnamed)'}</option>
            ))}
          </select>
          {err('proprietorId') && <em className="err">{err('proprietorId')!.message}</em>}
        </label>
      </div>}

      <h4>Sector(s)*</h4>
      <div className="chips">
        {SECTORS.map((s) => (
          <CheckField key={s} label={s} checked={sectors.includes(s)} onSave={(on) => set('sectors', on ? [...sectors, s] : sectors.filter((x) => x !== s))} />
        ))}
      </div>
      {sectors.includes('Others') && <div className="grid2">{t('Other sector (write-in)', 'otherSector', { wide: true })}</div>}
      {err('sectors') && <em className="err">{err('sectors')!.message}</em>}

      <h4>Principal activities</h4>
      <div className="grid2">
        <TextField
          label="ISIC codes (4 digits, up to 3, comma-separated)"
          value={isic}
          wide
          error={err('isicCodes')}
          onSave={(v) => set('isicCodes', v.split(/[\s,;]+/).filter(Boolean))}
        />
        <TextArea label="Brief description of business activities (if no ISIC code)" value={reg.activityDescription} onSave={(v) => set('activityDescription', clean(v))} error={err('activityDescription')} />
      </div>

      <h4>Registered office</h4>
      {addr('registeredOffice')}
      {sole && <div className="grid2">
        <SelectField label="Ownership of premises*" value={reg.ownership} options={OWNERSHIP} onSave={(v) => set('ownership', clean(v))} error={err('ownership')} />
        {owner && (
          <>
            <CheckField label="Part of it is rented out" checked={reg.partRented === true} onSave={(on) => set('partRented', on)} />
            {reg.partRented === true && t('Landlord / tenant details', 'landlordName', { wide: true })}
          </>
        )}
      </div>}

      <h4>Principal place of business</h4>
      <CheckField label="Same as registered office" checked={same} onSave={(on) => set('principalSameAsRegistered', on)} />
      {reg.principalSameAsRegistered === false && addr('principalPlace')}

      <h4>Postal address</h4>
      <div className="grid2">
        {t('C/O', 'postal.careOf')}
        <SelectField label="Type*" value={getPath(reg, 'postal.type')} options={POSTAL_TYPES} onSave={(v) => set('postal.type', clean(v))} error={err('postal.type')} />
        {t('Number*', 'postal.number')}
        {t('Town*', 'postal.town')}
        <SelectField label="Region*" value={getPath(reg, 'postal.region')} options={GHANA_REGIONS} onSave={(v) => set('postal.region', clean(v))} error={err('postal.region')} />
      </div>

      <h4>Business contact</h4>
      <div className="grid2">
        {t('Email*', 'contact.email', { type: 'email' })}
        {t('Mobile 1*', 'contact.mobile1', { type: 'tel' })}
        {t('Mobile 2', 'contact.mobile2', { type: 'tel' })}
        {t('Phone 1', 'contact.phone1', { type: 'tel' })}
        {t('Phone 2', 'contact.phone2', { type: 'tel' })}
        {t('Fax', 'contact.fax')}
        {t('Website', 'contact.website')}
      </div>

      <h4>MSME and BOP</h4>
      <div className="grid2">
        {t('Revenue envisaged (GHS)*', 'revenueEnvisaged', { numeric: true, type: 'number' })}
        {t('Employees envisaged*', 'employeesEnvisaged', { numeric: true, type: 'number' })}
        <label className="fld">
          <span>Business operating permit*</span>
          <select value={(reg.bop as string) ?? ''} onChange={(e) => set('bop', clean(e.target.value))}>
            <option value="">Choose…</option>
            {BOP_CHOICES.map((b) => (
              <option key={b} value={b}>{BOP_LABEL[b]}</option>
            ))}
          </select>
          {err('bop') && <em className="err">{err('bop')!.message}</em>}
        </label>
        {reg.bop === 'have' && t('BOP reference no.', 'bopReference')}
      </div>
    </section>
  );
}
