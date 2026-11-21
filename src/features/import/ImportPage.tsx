import { useRef, useState } from 'react';
import { db } from '../../db/db';
import { commitRows } from '../../import/commit';
import { markDuplicates, parseTable, withName, type ImportRow } from '../../import/parse';
import { buildTemplate, readTable } from '../../import/xlsx';

async function existingCards(): Promise<string[]> {
  const all = await db.clients.toArray();
  return all.flatMap((c) => c.people.map((p) => p.ghanaCard).filter((x): x is string => !!x));
}

export function ImportPage({ onDone }: { onDone: () => void }) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [info, setInfo] = useState<{ text: string; bad?: boolean }>();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function downloadTemplate() {
    const bytes = await buildTemplate();
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'client-template.xlsx';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function onFile(file: File) {
    setBusy(true);
    try {
      const parsed = parseTable(await readTable(await file.arrayBuffer()));
      setRows(markDuplicates(parsed.rows, await existingCards()));
      const bits = [`${parsed.rows.length} row(s) read.`];
      if (parsed.missingRequired.length) bits.push(`Missing columns: ${parsed.missingRequired.join(', ')}.`);
      if (parsed.ignoredHeaders.length) bits.push(`Ignored columns: ${parsed.ignoredHeaders.join(', ')}.`);
      setInfo({ text: bits.join(' '), bad: parsed.missingRequired.length > 0 });
    } catch (e) {
      setRows([]);
      setInfo({ text: `Could not read that file: ${e instanceof Error ? e.message : String(e)}`, bad: true });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  const update = (i: number, fn: (r: ImportRow) => ImportRow) => setRows((rs) => rs.map((r, n) => (n === i ? fn(r) : r)));
  const chosen = rows.filter((r) => r.include).length;

  async function doImport() {
    setBusy(true);
    const n = await commitRows(rows);
    setBusy(false);
    setRows([]);
    setInfo({ text: `${n} client(s) imported as drafts.` });
    onDone();
  }

  const nameInput = (i: number, k: 'firstName' | 'middleName' | 'lastName', r: ImportRow) => (
    <input
      key={`${k}-${r.person[k] ?? ''}`}
      defaultValue={r.person[k] ?? ''}
      placeholder={k === 'middleName' ? 'Middle' : k === 'firstName' ? 'First' : 'Last'}
      onBlur={(e) => e.target.value !== (r.person[k] ?? '') && update(i, (x) => withName(x, { [k]: e.target.value.trim() }))}
    />
  );

  return (
    <>
      <header>
        <h1>Import clients</h1>
        <p>Send clients the template, then import the filled file here. Rows import as drafts; gaps can be fixed in each client.</p>
      </header>
      <section className="card">
        <div className="row">
          <button className="ghost" onClick={downloadTemplate}>Download template (.xlsx)</button>
          <button disabled={busy} onClick={() => fileRef.current?.click()}>Choose filled file…</button>
          <input ref={fileRef} type="file" hidden accept=".xlsx" onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
        </div>
        {info && <p className={`msg ${info.bad ? 'bad' : ''}`}>{info.text}</p>}
      </section>

      {rows.map((r, i) => (
        <article className="card" key={r.row}>
          <label className="chk">
            <input type="checkbox" checked={r.include} onChange={(e) => update(i, (x) => ({ ...x, include: e.target.checked }))} />
            <strong>Row {r.row}</strong>
            {r.businessName && <span className="meta"> · {r.businessName}</span>}
          </label>
          <div className="row names">
            {nameInput(i, 'firstName', r)}
            {nameInput(i, 'middleName', r)}
            {nameInput(i, 'lastName', r)}
          </div>
          <div className="meta">
            {[r.person.ghanaCard, r.person.mobile1, r.person.email].filter(Boolean).join(' · ')}
          </div>
          {r.notes.map((n) => (<div className="meta warn" key={n}>{n}</div>))}
          {r.issues.length > 0 && (
            <ul className="issues bad">{r.issues.map((m) => (<li key={m}>{m}</li>))}</ul>
          )}
        </article>
      ))}

      {rows.length > 0 && (
        <div className="row">
          <button disabled={busy || chosen === 0} onClick={doImport}>Import {chosen} client(s)</button>
          <span className="meta">Rows with problems still import; fix them inside the client.</span>
        </div>
      )}
    </>
  );
}
