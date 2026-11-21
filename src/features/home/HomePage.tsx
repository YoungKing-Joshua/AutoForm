import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getLastBackup } from '../../db/backup';
import { createClient } from '../../db/clients';
import { db } from '../../db/db';
import { addSampleClients, removeSampleClients } from '../../db/samples';
import { statusLine } from '../../domain/plainStatus';
import type { ClientDoc } from '../../domain/client';
import type { RegistrationKind } from '../../schema/registration';
import { go, href } from '../../lib/route';
import { SampleBadge, Status } from '../ui';

const DAY = 86_400_000;
const kindName = (k: RegistrationKind) => (k === 'company' ? 'Company' : 'Sole proprietor');

export function HomePage() {
  const clients = useLiveQuery(() => db.clients.orderBy('updatedAt').reverse().toArray(), []);
  const lastBackup = useLiveQuery(async () => (await getLastBackup()) ?? 0, [], undefined);
  const [starting, setStarting] = useState(false);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  const hasSamples = !!clients?.some((c) => c.sample);
  const realCount = clients?.filter((c) => !c.sample).length ?? 0;
  const q = search.trim().toLowerCase();
  const shown = q ? clients?.filter((c) => c.label.toLowerCase().includes(q)) : clients;
  const backupDays = lastBackup ? Math.floor((Date.now() - lastBackup) / DAY) : undefined;
  const needsBackup = realCount > 0 && lastBackup !== undefined && (lastBackup === 0 || Date.now() - lastBackup > 7 * DAY);

  async function trySample() {
    setBusy(true);
    try {
      go({ page: 'client', id: await addSampleClients() });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <div>
          <h1>BizReg Filler</h1>
          <p>Fill Ghana registration forms, then print, sign and submit. Everything stays on this device.</p>
        </div>
        <a className="settings-link" href={href({ page: 'settings' })}>Settings</a>
      </header>

      {starting ? (
        <NewClient onCancel={() => setStarting(false)} />
      ) : (
        <div className="actions">
          <button className="big" onClick={() => setStarting(true)}>
            Start a new client
            <small>A company or a sole proprietor</small>
          </button>
          <button className="big ghost" onClick={() => go({ page: 'paste' })}>
            Paste details or add a file
            <small>A WhatsApp message, or a Word, PDF, Excel or text file; you check everything before it is saved</small>
          </button>
          <button className="big ghost" disabled={busy} onClick={trySample}>
            Try a sample client
            <small>See a finished example with made-up details</small>
          </button>
        </div>
      )}

      {needsBackup && (
        <a className="notice" href={href({ page: 'settings' })}>
          {backupDays === undefined ? "You haven't saved a backup yet." : `You haven't saved a backup in ${backupDays} days.`}{' '}
          Clearing this browser's data would erase your clients. <strong>Save a backup</strong>
        </a>
      )}

      <h2 className="section-title">Your clients</h2>
      {clients && clients.length > 5 && (
        <input className="search" type="search" placeholder="Find a client" value={search} onChange={(e) => setSearch(e.target.value)} />
      )}
      {clients?.length === 0 && (
        <p className="empty">No clients yet. Start a new client, or tap <strong>Try a sample client</strong> to see how it works.</p>
      )}
      {q && shown?.length === 0 && <p className="empty">No client matches “{search}”.</p>}
      <ul className="client-list">
        {shown?.map((c) => <ClientCard key={c.id} doc={c} />)}
      </ul>

      {hasSamples && (
        <p className="meta center">
          <button className="link" onClick={() => confirm('Remove the sample clients? Your own clients stay as they are.') && void removeSampleClients()}>
            Remove sample clients
          </button>
        </p>
      )}
    </>
  );
}

function ClientCard({ doc }: { doc: ClientDoc }) {
  const s = statusLine(doc);
  const people = doc.people.length;
  return (
    <li>
      <a className="client-card" href={href({ page: 'client', id: doc.id })}>
        <span className="client-name">{doc.label}{doc.sample && <> <SampleBadge /></>}</span>
        <span className="meta">{kindName(doc.kind)} · {people} {people === 1 ? 'person' : 'people'}</span>
        <Status {...s} />
      </a>
    </li>
  );
}

function NewClient({ onCancel }: { onCancel: () => void }) {
  const [name, setName] = useState('');
  async function start(kind: RegistrationKind) {
    const c = await createClient(kind, name);
    go({ page: 'client', id: c.id });
  }
  return (
    <section className="card new-client">
      <h2>New client</h2>
      <label className="fld big-fld">
        What is the business (or person) called?
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fresh Foods Ghana" />
      </label>
      <p className="question">What is being registered?</p>
      <div className="choices">
        <button className="choice" onClick={() => void start('company')}>
          A company
          <small>Company limited by shares (Form 3)</small>
        </button>
        <button className="choice" onClick={() => void start('sole')}>
          A sole proprietor
          <small>One owner, a business name (Form A)</small>
        </button>
      </div>
      <button className="link" onClick={onCancel}>Cancel</button>
    </section>
  );
}
