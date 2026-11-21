import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { exportBackup, getLastBackup, importBackup } from '../../db/backup';
import { db } from '../../db/db';
import { removeSampleClients } from '../../db/samples';
import { href } from '../../lib/route';
import { BackLink } from '../ui';

export function SettingsPage() {
  const lastBackup = useLiveQuery(async () => (await getLastBackup()) ?? 0, [], undefined);
  const sampleCount = useLiveQuery(async () => (await db.clients.toArray()).filter((c) => c.sample).length, [], 0);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onExport() {
    const json = await exportBackup();
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `bizreg-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({ text: 'Backup saved to your downloads. It contains personal details: keep it somewhere safe.' });
  }

  async function onImport(file: File) {
    try {
      const r = await importBackup(await file.text(), 'merge');
      setMessage({ text: `Backup restored: ${r.added} added, ${r.updated} updated, ${r.skipped} already up to date.` });
    } catch (e) {
      setMessage({ text: e instanceof Error ? e.message : 'That backup could not be restored', bad: true });
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <>
      <BackLink to={{ page: 'home' }} label="Home" />
      <h1 className="page-title">Settings</h1>

      <section className="card">
        <h2>Backup</h2>
        <p className="meta">
          Your clients and signatures are kept only in this browser. Save a backup regularly and keep the file somewhere safe.
          {lastBackup ? ` Last backup: ${new Date(lastBackup).toLocaleDateString()}.` : ' No backup saved yet.'}
        </p>
        <div className="row">
          <button onClick={onExport}>Save a backup</button>
          <button className="ghost" onClick={() => fileRef.current?.click()}>Restore from a backup</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && onImport(e.target.files[0])} />
        </div>
        <p className="meta">Restoring adds clients from the file and keeps whichever copy of a client was changed last. Nothing is deleted.</p>
        {message && <p className={`msg ${message.bad ? 'bad' : ''}`}>{message.text}</p>}
      </section>

      <section className="card">
        <h2>Import clients from a spreadsheet</h2>
        <p className="meta">Send clients the spreadsheet template, then bring the filled file in here.</p>
        <a className="btn ghost" href={href({ page: 'import' })}>Open spreadsheet import</a>
      </section>

      {sampleCount > 0 && (
        <section className="card">
          <h2>Sample clients</h2>
          <p className="meta">{sampleCount === 1 ? 'One sample client is' : `${sampleCount} sample clients are`} in your list.</p>
          <button className="ghost" onClick={() => void removeSampleClients()}>Remove sample clients</button>
        </section>
      )}

      <h2 className="section-title">Advanced</h2>
      <section className="card">
        <h2>Calibrate forms</h2>
        <p className="meta">Adjust where text lands on each blank form. Only needed if a form's layout changes. Printer shift and scale are under “Printer adjustment” in each client's print step.</p>
        <a className="btn ghost" href={href({ page: 'calibrate' })}>Open form calibration</a>
      </section>
    </>
  );
}
