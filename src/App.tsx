import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/db';
import { createClient, deleteClient } from './db/clients';
import { exportBackup, getLastBackup, importBackup } from './db/backup';
import { checkReadiness } from './domain/readiness';
import type { RegistrationKind } from './schema/registration';
import { CalibratePage } from './features/calibrate/CalibratePage';
import { ImportPage } from './features/import/ImportPage';
import { ClientPage } from './features/client/ClientPage';

/**
 * Phase 1 shell: proves the schema, database, readiness check and backup work end to end.
 * The real intake and form screens arrive in Phases 3 to 5.
 */
export function App() {
  const [view, setView] = useState<'clients' | 'import' | 'calibrate'>('clients');
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className={`wrap ${view === 'calibrate' ? 'wide' : ''}`}>
      <nav className="nav">
        <button className={view === 'clients' ? 'on' : ''} onClick={() => setView('clients')}>Clients</button>
        <button className={view === 'import' ? 'on' : ''} onClick={() => setView('import')}>Import</button>
        <button className={view === 'calibrate' ? 'on' : ''} onClick={() => setView('calibrate')}>Calibrate forms</button>
      </nav>
      {view === 'calibrate' ? <CalibratePage /> : view === 'import' ? <ImportPage onDone={() => { setOpenId(null); setView('clients'); }} /> : openId ? <ClientPage id={openId} onBack={() => setOpenId(null)} /> : <ClientsPage onOpen={setOpenId} />}
    </div>
  );
}

function ClientsPage({ onOpen }: { onOpen: (id: string) => void }) {
  const clients = useLiveQuery(() => db.clients.orderBy('updatedAt').reverse().toArray(), []);
  const lastBackup = useLiveQuery(async () => (await getLastBackup()) ?? 0, [], undefined);
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<RegistrationKind>('sole');
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onCreate() {
    const c = await createClient(kind, label);
    setLabel('');
    onOpen(c.id);
  }

  async function onExport() {
    const json = await exportBackup();
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bizreg-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ text: 'Backup downloaded. It contains personal data: keep it somewhere safe.' });
  }

  async function onImport(file: File) {
    try {
      const r = await importBackup(await file.text(), 'merge');
      setMessage({ text: `Imported: ${r.added} added, ${r.updated} updated, ${r.skipped} unchanged.` });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'Import failed', bad: true });
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <>
      <header>
        <h1>BizReg Filler</h1>
        <p>Data stays on this device.</p>
      </header>

      <section className="card">
        <div className="row">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Client / business name"
            onKeyDown={(e) => e.key === 'Enter' && onCreate()}
          />
          <select value={kind} onChange={(e) => setKind(e.target.value as RegistrationKind)}>
            <option value="sole">Sole proprietorship (Form A)</option>
            <option value="company">Company with shares (Form 3)</option>
          </select>
          <button onClick={onCreate}>Add client</button>
        </div>
      </section>

      {clients && clients.length > 0 && lastBackup !== undefined && Date.now() - lastBackup > 7 * 86400000 && (
        <p className="card warn">
          {lastBackup === 0 ? 'No backup yet.' : `Last backup was ${Math.floor((Date.now() - lastBackup) / 86400000)} days ago.`}{' '}
          Clearing browser data erases everything here: export a backup below.
        </p>
      )}
      {clients?.length === 0 && <p className="meta">No clients yet.</p>}
      {clients?.map((c) => {
        const r = checkReadiness(c);
        return (
          <article className="card client" key={c.id}>
            <div>
              <h3>{c.label}</h3>
              <div className="meta">
                {c.kind === 'sole' ? 'Form A' : 'Form 3'} · {c.people.length} people ·{' '}
                <span className="pill">{c.status}</span>
              </div>
              <div className="meta">
                {r.ready ? (
                  <span className="ok">Ready to print</span>
                ) : (
                  <span className="bad">{r.errors.length} missing/invalid</span>
                )}
                {r.warnings.length > 0 && <span className="warn"> · {r.warnings.length} to check</span>}
              </div>
            </div>
            <div className="row">
              <button onClick={() => onOpen(c.id)}>Open</button>
              <button className="danger" onClick={() => confirm(`Delete "${c.label}"?`) && deleteClient(c.id)}>
                Delete
              </button>
            </div>
          </article>
        );
      })}

      <section className="card">
        <div className="row">
          <button className="ghost" onClick={onExport}>Export backup</button>
          <button className="ghost" onClick={() => fileRef.current?.click()}>Import backup</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])}
          />
        </div>
        {message && <p className={`msg ${message.bad ? 'bad' : ''}`}>{message.text}</p>}
      </section>
    </>
  );
}
