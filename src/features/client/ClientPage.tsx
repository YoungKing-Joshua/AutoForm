import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addPerson, deleteClient, getClient, patchClient, removePerson } from '../../db/clients';
import { countUnder, groupByWho, stepOf, things } from '../../domain/plainStatus';
import { checkReadiness, type Issue } from '../../domain/readiness';
import { href } from '../../lib/route';
import { BackLink, SampleBadge, Step } from '../ui';
import { CompanyEditor } from './CompanyEditor';
import { PersonEditor } from './PersonEditor';
import { PrintPanel } from './PrintPanel';
import { RegistrationEditor } from './RegistrationEditor';

/** Short status next to a step title: "Done", or how many things are still needed there. */
function StepStatus({ errors }: { errors: Issue[] }) {
  return errors.length === 0
    ? <span className="status ready">✓ Done</span>
    : <span className="status todo">{things(errors.length)} needed</span>;
}

export function ClientPage({ id, onBack, openPrint = false }: { id: string; onBack: () => void; openPrint?: boolean }) {
  const doc = useLiveQuery(() => getClient(id), [id], null);
  // Arriving from "See the printouts": scroll to the print step once the page is there.
  useEffect(() => {
    if (!openPrint || !doc) return;
    const t = setTimeout(() => document.getElementById('print-step')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    return () => clearTimeout(t);
  }, [openPrint, !!doc]);
  if (doc === null) return <p className="meta">Loading…</p>;
  if (!doc) {
    return (
      <>
        <BackLink to={{ page: 'clients' }} label="Your work" />
        <p className="empty">This client is no longer on this device.</p>
      </>
    );
  }
  const r = checkReadiness(doc);
  const issues = [...r.errors, ...r.warnings];
  const issue = (path: string) => r.errors.find((i) => i.path === path) ?? issues.find((i) => i.path === path);
  const reg = doc.registration as {
    proprietorId?: string;
    directorIds?: string[];
    secretaryId?: string;
    subscribers?: { personId?: string }[];
  };
  const rolesOf = (id: string): string[] => {
    if (doc.kind === 'sole') return reg.proprietorId === id ? ['Proprietor'] : [];
    const out: string[] = [];
    (reg.directorIds ?? []).forEach((d, i) => d === id && out.push(`Director ${i + 1}`));
    if (reg.secretaryId === id) out.push('Secretary');
    (reg.subscribers ?? []).forEach((s, i) => s?.personId === id && out.push(`Subscriber ${i + 1}`));
    return out;
  };
  const peopleErrors = r.errors.filter((i) => stepOf(i) === 'people');
  const businessErrors = r.errors.filter((i) => stepOf(i) === 'business');
  /** Required things still missing in some registration fields: shown on a folded section. */
  const needed = (fields: string[]) => countUnder(r.errors, fields);

  async function onDelete() {
    if (!doc || !confirm(`Delete "${doc.label}" and everything saved for it, including signatures? This cannot be undone.`)) return;
    await deleteClient(doc.id);
    onBack();
  }

  return (
    <>
      <BackLink to={{ page: 'clients' }} label="Your work" />
      <div className="client-head">
        <label className="fld big-fld">
          <span>Client name {doc.sample && <SampleBadge />}</span>
          <input
            key={doc.label}
            defaultValue={doc.label}
            onBlur={(e) => e.target.value !== doc.label && void patchClient(doc.id, { label: e.target.value })}
          />
        </label>
        <label className="fld">
          Progress
          <select value={doc.status} onChange={(e) => void patchClient(doc.id, { status: e.target.value as typeof doc.status })}>
            <option value="draft">Being prepared</option>
            <option value="printed">Printed</option>
            <option value="filed">Filed</option>
          </select>
        </label>
      </div>
      <p className="meta">
        {doc.kind === 'company' ? 'Company limited by shares (Form 3 and the forms that go with it)' : 'Sole proprietor (Form A)'}
        {doc.sample && ' · This is a sample with made-up details. Change anything you like to see what happens.'}
      </p>

      <Step n={1} title="People involved" status={doc.people.length > 0 && <StepStatus errors={peopleErrors} />}>
        <p className="meta">
          {doc.kind === 'company'
            ? 'Add everyone involved: directors, the secretary and the subscribers (shareholders). Choose their roles in step 2.'
            : 'Add the owner of the business. Choose them as the proprietor in step 2.'}
        </p>
        {doc.people.map((p, i) => (
          <PersonEditor
            key={p.id}
            clientId={doc.id}
            person={p}
            index={i}
            issue={issue}
            roles={rolesOf(p.id)}
            onRemove={() => confirm('Remove this person?') && void removePerson(doc.id, p.id)}
          />
        ))}
        <button className="ghost" onClick={() => void addPerson(doc.id)}>+ Add a person</button>
      </Step>

      <Step n={2} title="Business details" status={<StepStatus errors={businessErrors} />}>
        {doc.kind === 'company' && <CompanyEditor doc={doc} issue={issue} needed={needed} />}
        <RegistrationEditor doc={doc} issue={issue} needed={needed} />
      </Step>

      <Step n={3} title="Check before printing" status={r.ready ? <span className="status ready">✓ All set</span> : undefined}>
        {r.ready ? (
          <p className="ok big-msg">Everything the forms need is filled in. You can print.</p>
        ) : (
          <>
            <p className="bad big-msg">{things(r.errors.length)} still needed before the forms are complete.</p>
            <IssueList issues={r.errors} />
            <p className="meta">You can still print a draft to look at.</p>
          </>
        )}
        {r.warnings.length > 0 && (
          <details className="worth-checking">
            <summary>{things(r.warnings.length)} worth checking</summary>
            <IssueList issues={r.warnings} tone="warn" />
          </details>
        )}
      </Step>

      <Step n={4} title="Print" id="print-step">
        {openPrint && <p className="notice good-notice">Saved in <a href={href({ page: 'clients' })}>Your work</a> as a draft. Your printouts are being put together below.</p>}
        <PrintPanel doc={doc} autoPack={openPrint} />
      </Step>

      <details className="more">
        <summary>More</summary>
        <button className="danger" onClick={() => void onDelete()}>Delete this client</button>
      </details>
    </>
  );
}

function IssueList({ issues, tone }: { issues: Issue[]; tone?: 'warn' }) {
  return (
    <div className={`issue-groups ${tone ?? ''}`}>
      {groupByWho(issues).map((g) => (
        <div key={g.who}>
          <h4>{g.who}</h4>
          <ul className="issues">{g.items.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}
