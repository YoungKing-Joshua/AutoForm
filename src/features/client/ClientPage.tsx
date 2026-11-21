import { useLiveQuery } from 'dexie-react-hooks';
import { addPerson, getClient, patchClient, removePerson } from '../../db/clients';
import { checkReadiness } from '../../domain/readiness';
import { CompanyEditor } from './CompanyEditor';
import { PersonEditor } from './PersonEditor';
import { PrintPanel } from './PrintPanel';
import { RegistrationEditor } from './RegistrationEditor';

export function ClientPage({ id, onBack }: { id: string; onBack: () => void }) {
  const doc = useLiveQuery(() => getClient(id), [id]);
  if (!doc) return <p className="meta">Loading…</p>;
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

  return (
    <>
      <div className="row">
        <button className="ghost" onClick={onBack}>← Clients</button>
        <input
          key={doc.label}
          defaultValue={doc.label}
          onBlur={(e) => e.target.value !== doc.label && void patchClient(doc.id, { label: e.target.value })}
        />
        <select value={doc.status} onChange={(e) => void patchClient(doc.id, { status: e.target.value as typeof doc.status })}>
          <option value="draft">Draft</option><option value="printed">Printed</option><option value="filed">Filed</option>
        </select>
      </div>

      <h2>People</h2>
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
      <button className="ghost" onClick={() => void addPerson(doc.id)}>+ Add person</button>

      {doc.kind === 'company' && <CompanyEditor doc={doc} issue={issue} />}
      <RegistrationEditor doc={doc} issue={issue} />
      <PrintPanel doc={doc} />
    </>
  );
}
