import type { PersonDraft } from '../../domain/client';
import { updatePerson } from '../../db/clients';
import { GENDERS, GHANA_REGIONS, TITLES } from '../../schema/common';
import { MARITAL_STATUSES, PEP_CONNECTIONS, PEP_REASONS, PEP_STATUSES, TIN_CATEGORIES, TIN_ID_TYPES, personLabel } from '../../schema/person';
import { SignatureControl } from './SignatureControl';
import { AddressHint, CheckField, SelectField, TextField, getPath, nest, type IssueFor } from './fields';

const clean = (v: string) => (v.trim() === '' ? undefined : v);

export function PersonEditor(p: {
  clientId: string;
  person: PersonDraft;
  index: number;
  roles: string[];
  issue: (path: string) => ReturnType<IssueFor>;
  onRemove: () => void;
}) {
  const { person, clientId } = p;
  const base = `people[${p.index}]`;
  const save = (path: string) => (v: string) => void updatePerson(clientId, person.id, nest(path, clean(v)) as never);
  const t = (label: string, path: string, extra: { type?: 'date' | 'email' | 'tel'; wide?: boolean; placeholder?: string } = {}) => (
    <TextField label={label} value={getPath(person, path)} onSave={save(path)} error={p.issue(`${base}.${path}`)} {...extra} />
  );
  /** Fill suggested region/district into an address (AddressHint only passes fields that are empty). */
  const fill = (path: string) => (patch: { region?: string; district?: string }) => void updatePerson(clientId, person.id, nest(path, patch) as never);
  const noTin = !person.tin;
  return (
    <details className="card person" open={!person.firstName}>
      <summary>
        <strong>{personLabel(person) || 'New person'}</strong>
        {p.roles.map((r) => (
          <span className="pill" key={r}>{r}</span>
        ))}
      </summary>
      <div className="grid2">
        <SelectField label="Title*" value={person.title} options={TITLES} onSave={save('title')} error={p.issue(`${base}.title`)} />
        <SelectField label="Gender*" value={person.gender} options={GENDERS} onSave={save('gender')} error={p.issue(`${base}.gender`)} />
        {t('First name*', 'firstName')}
        {t('Middle name', 'middleName')}
        {t('Last name*', 'lastName')}
        {t('Former name', 'formerName')}
        {t('Date of birth*', 'dob', { type: 'date' })}
        {t('Place of birth*', 'placeOfBirth')}
        {t('Nationality*', 'nationality')}
        {t('Occupation*', 'occupation')}
        {t('Ghana Card No.*', 'ghanaCard', { placeholder: 'GHA-000000000-0' })}
        {t('TIN (blank = none)', 'tin')}
        {t('Mobile 1*', 'mobile1', { type: 'tel' })}
        {t('Mobile 2', 'mobile2', { type: 'tel' })}
        {t('Email*', 'email', { type: 'email' })}
        {t("Mother's full name (GRA TIN form)", 'mothersFullName')}
      </div>
      {noTin && <p className="meta warn">No TIN: the form says "Fill the GRA TIN form attached".</p>}
      <h4>Residential address</h4>
      <div className="grid2">
        {t('House / building / flat*', 'residential.houseNo')}
        {t('Landmark', 'residential.landmark')}
        {t('Street*', 'residential.streetName')}
        {t('City*', 'residential.city')}
        {t('District*', 'residential.district')}
        <SelectField label="Region*" value={getPath(person, 'residential.region')} options={GHANA_REGIONS} onSave={save('residential.region')} error={p.issue(`${base}.residential.region`)} />
        {t('Digital address*', 'residential.digitalAddress', { placeholder: 'GA-123-4567' })}
        <AddressHint address={person.residential} onFill={fill('residential')} />
      </div>
      {noTin && (
        <details className="sub">
          <summary><strong>GRA TIN form details</strong></summary>
          <p className="meta">Printed on the GRA taxpayer registration form. Blank fields use the defaults shown in brackets or stay empty to write by hand.</p>
          <div className="grid2">
            <SelectField label="Category (sole proprietor: self employed; otherwise employee)" value={person.tinForm?.category} options={TIN_CATEGORIES} blank="Default" onSave={save('tinForm.category')} />
            {t('Employer (default: the company)', 'tinForm.employer')}
            <SelectField label="Marital status*" value={person.tinForm?.maritalStatus} options={MARITAL_STATUSES} onSave={save('tinForm.maritalStatus')} />
            {t('Social security number', 'tinForm.socialSecurityNumber')}
            {t('Birth town (default: place of birth)', 'tinForm.birthTown')}
            {t('Birth country (default: Ghana)', 'tinForm.birthCountry')}
            {t('Birth region*', 'tinForm.birthRegion')}
            {t('Birth district*', 'tinForm.birthDistrict')}
            {t("Mother's first name (default: first word of her full name)", 'tinForm.mothersFirstName')}
            {t("Mother's maiden last name (default: last word)", 'tinForm.mothersMaidenName')}
            <SelectField label="ID type (default: National ID)" value={person.tinForm?.idType} options={TIN_ID_TYPES} blank="Default" onSave={save('tinForm.idType')} />
            {t('ID issue date*', 'tinForm.idIssueDate', { type: 'date' })}
            {t('ID expiry date*', 'tinForm.idExpiryDate', { type: 'date' })}
            {t('Place of issue', 'tinForm.idPlace')}
            {t('Country of issue (default: Ghana)', 'tinForm.idCountry')}
            {t('Location / area (default: landmark)', 'tinForm.locationArea')}
            {t('Postal code', 'tinForm.postalCode')}
          </div>
          <div className="chips">
            <CheckField label="Not tax resident in Ghana" checked={person.tinForm?.resident === false} onSave={(on) => void updatePerson(clientId, person.id, { tinForm: { resident: !on } } as never)} />
          </div>
        </details>
      )}
      {p.roles.some((r) => r.startsWith('Director')) && (
        <>
          <h4>Director details (Form 3)</h4>
          <div className="grid2">
            {t('Other directorships* (NONE if none)', 'otherDirectorships', { wide: true })}
          </div>
          <div className="chips">
            {(['insolvent', 'fraud', 'promotion'] as const).map((k) => (
              <CheckField
                key={k}
                label={{ insolvent: 'Declaration i: director of an insolvent company (YES)', fraud: 'Declaration ii: convicted of fraud/dishonesty (YES)', promotion: 'Declaration iii: convicted re company promotion/management (YES)' }[k]}
                checked={person.declarations?.[k] === true}
                onSave={(on) => void updatePerson(clientId, person.id, { declarations: { [k]: on } } as never)}
              />
            ))}
          </div>
          <h4>Occupational address (workplace)</h4>
          <div className="grid2">
            {t('House / building / flat*', 'occupationalAddress.houseNo')}
            {t('Street*', 'occupationalAddress.streetName')}
            {t('City*', 'occupationalAddress.city')}
            {t('District*', 'occupationalAddress.district')}
            <SelectField label="Region*" value={getPath(person, 'occupationalAddress.region')} options={GHANA_REGIONS} onSave={save('occupationalAddress.region')} error={p.issue(`${base}.occupationalAddress.region`)} />
            {t('Digital address*', 'occupationalAddress.digitalAddress', { placeholder: 'GA-123-4567' })}
            <AddressHint address={person.occupationalAddress} onFill={fill('occupationalAddress')} />
          </div>
        </>
      )}
      {(p.roles.some((r) => r.startsWith('Subscriber')) || person.beneficialOwner?.include === 'yes') && (
        <details className="sub">
          <summary><strong>Beneficial owner details (BO1 / BO2)</strong></summary>
          <p className="meta">Shareholders at or above the company's threshold are listed on BO1 and get a BO2 sheet. Everything here has a default; fill in only what differs.</p>
          <div className="grid2">
            <SelectField label="Include on BO1/BO2" value={person.beneficialOwner?.include} options={['yes', 'no']} blank="Automatic (by shareholding)" onSave={save('beneficialOwner.include')} />
            {t('Service address (default: residential)', 'beneficialOwner.serviceAddress', { wide: true })}
            {t('Place of work and position (default: occupation)', 'beneficialOwner.placeOfWork')}
            {t('Primary ID type (default: Ghana Card)', 'beneficialOwner.idType')}
            {t('ID issuing country (default: Ghana)', 'beneficialOwner.idCountry')}
            {t('Date became beneficial owner (default: signing date)', 'beneficialOwner.becameOwner', { type: 'date' })}
            <SelectField label="Politically exposed person" value={person.beneficialOwner?.pep} options={PEP_STATUSES} blank="No" onSave={save('beneficialOwner.pep')} />
          </div>
          {person.beneficialOwner?.pep && person.beneficialOwner.pep !== 'no' && (
            <div className="grid2">
              <SelectField label="Connection to office holder" value={person.beneficialOwner.pepConnection} options={PEP_CONNECTIONS} onSave={save('beneficialOwner.pepConnection')} />
              <SelectField label="Reason for PEP status" value={person.beneficialOwner.pepReason} options={PEP_REASONS} onSave={save('beneficialOwner.pepReason')} />
              {t('Office holder: first name', 'beneficialOwner.holder.firstName')}
              {t('Office holder: surname', 'beneficialOwner.holder.lastName')}
              {t('Office holder: previous name', 'beneficialOwner.holder.previousName')}
              {t('Office holder: date of birth', 'beneficialOwner.holder.dob', { type: 'date' })}
              {t('Office holder: role title and office', 'beneficialOwner.holder.role', { wide: true })}
            </div>
          )}
          <div className="grid2">
            {t('Other securities issued by the company (description; blank = No)', 'beneficialOwner.otherSecurities', { wide: true })}
            {t('Other control or ownership not shown above (description; blank = No)', 'beneficialOwner.otherControl', { wide: true })}
          </div>
          <div className="chips">
            <CheckField label="Right of veto over company decisions" checked={person.beneficialOwner?.veto === true} onSave={(on) => void updatePerson(clientId, person.id, { beneficialOwner: { veto: on } } as never)} />
            <CheckField label="Right to appoint or remove a majority of directors (default: yes above 50% of shares)" checked={person.beneficialOwner?.rightToAppoint === true} onSave={(on) => void updatePerson(clientId, person.id, { beneficialOwner: { rightToAppoint: on } } as never)} />
          </div>
        </details>
      )}
      <SignatureControl personId={person.id} />
      <div className="row end">
        <button className="danger" onClick={p.onRemove}>Remove person</button>
      </div>
    </details>
  );
}
