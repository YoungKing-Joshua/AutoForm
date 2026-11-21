import { useRef, useState, type DragEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { things } from '../../domain/plainStatus';
import { commitReviewed, markDuplicatePeople, startReview, type Reviewed, type Roles } from '../../import/commitMessage';
import { ACCEPT, DocumentProblem, extractText, KIND_NAMES, type ExtractedText } from '../../import/documents';
import {
  BUSINESS_KEYS, FIELD_LABELS, PERSON_KEYS, checkValue, readMessage,
  type BusinessKey, type FieldKey, type FieldStatus, type ReadField, type ReadResult,
} from '../../import/message';
import { personLabel } from '../../schema/person';
import { MAX_DIRECTORS, MAX_SUBSCRIBERS } from '../../schema/registration';
import { go } from '../../lib/route';
import { BackLink } from '../ui';

/** A field's badge: the reader's verdict while the value is untouched, a fresh check once the user edits it. */
function verdict(key: FieldKey, value: string, read: ReadField | undefined): { status: FieldStatus; reason?: string } {
  if (read && read.value === value) return { status: read.status, ...(read.reason ? { reason: read.reason } : {}) };
  const c = checkValue(key, value);
  return { status: c.status, ...(c.reason ? { reason: c.reason } : {}) };
}

const BADGE: Record<FieldStatus, string> = { ok: '✓', check: 'Check', invalid: 'Not valid' };

export function PastePage() {
  const [text, setText] = useState('');
  const [read, setRead] = useState<ReadResult>();
  const [review, setReview] = useState<Reviewed>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  /** The file the text came from, if any, and what to know about how it was read. */
  const [source, setSource] = useState<{ name: string } & ExtractedText>();
  const [fileProblem, setFileProblem] = useState<string>();
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const cards = useLiveQuery(async () => {
    const m = new Map<string, string>();
    for (const c of await db.clients.toArray()) for (const p of c.people) if (p.ghanaCard) m.set(p.ghanaCard, c.label);
    return m;
  }, []);

  function readText(t: string) {
    const r = readMessage(t);
    setRead(r);
    setReview(markDuplicatePeople(startReview(r), cards ?? new Map()));
    setError(undefined);
  }

  function onRead() {
    if (source && source.text !== text) setSource(undefined); // edited after loading: it is now pasted text
    readText(text);
  }

  async function onFile(file: File) {
    setFileProblem(undefined);
    setReading(true);
    try {
      const r = await extractText({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      setText(r.text);
      setSource({ name: file.name, ...r });
      readText(r.text);
    } catch (e) {
      setSource(undefined);
      setFileProblem(e instanceof DocumentProblem ? e.message : `“${file.name}” could not be read. Copy the details and paste them instead.`);
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) void onFile(f);
  }

  function startAgain() {
    setRead(undefined);
    setReview(undefined);
  }

  async function onCreate() {
    if (!review) return;
    setBusy(true);
    try {
      go({ page: 'client', id: await commitReviewed(review) });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  if (!read || !review) {
    return (
      <div
        className={`drop-area ${dragging ? 'dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <BackLink to={{ page: 'home' }} label="Home" />
        <h1 className="page-title">Paste details or add a file</h1>
        <label className="fld big-fld">
          Paste the client's message here. Several messages pasted together are fine.
          <textarea className="paste-box" value={text} onChange={(e) => setText(e.target.value)} rows={12}
            placeholder="Full Name: …&#10;Date of Birth: …&#10;Ghana Card Number: …" />
        </label>
        <div className="row">
          <button disabled={!text.trim() || reading} onClick={onRead}>Read the details</button>
          <button className="ghost" disabled={reading} onClick={() => fileRef.current?.click()}>{reading ? 'Reading the file…' : 'Choose a file…'}</button>
          <input ref={fileRef} type="file" hidden accept={ACCEPT} onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
        </div>
        <p className="meta">A Word document, PDF, Excel or text file works too: choose it, or drop it on this page. Scanned papers and photos cannot be read yet.</p>
        {fileProblem && <p className="card notice-bad">{fileProblem}</p>}
        <p className="meta">Nothing is saved until you check the details and tap “Create client”. Everything stays on this device.</p>
      </div>
    );
  }

  const included = review.people.filter((p) => p.include);
  const statuses = [
    ...BUSINESS_KEYS.filter((k) => review.business[k] !== undefined).map((k) => verdict(k, review.business[k]!, read.business[k]).status),
    ...review.people.flatMap((p, i) => (p.include
      ? PERSON_KEYS.filter((k) => p.fields[k] !== undefined).map((k) => verdict(k, p.fields[k]!, read.people[i]!.fields[k]).status)
      : [])),
  ];
  const toCheck = statuses.filter((s) => s !== 'ok').length;
  const count = (role: keyof Roles) => included.filter((p) => p.roles[role]).length;
  const hasBusiness = Object.keys(review.business).length > 0;

  const setBusiness = (k: BusinessKey, v: string) => setReview({ ...review, business: { ...review.business, [k]: v } });
  const setPerson = (i: number, patch: Partial<Reviewed['people'][number]>) =>
    setReview({ ...review, people: review.people.map((p, n) => (n === i ? { ...p, ...patch } : p)) });

  return (
    <>
      <BackLink to={{ page: 'home' }} label="Home" />
      <h1 className="page-title">Check the details</h1>
      <section className="card summary">
        {source && (
          <p className="meta">Read from “{source.name}” ({KIND_NAMES[source.kind]}).</p>
        )}
        {source?.notes.map((n) => <p key={n} className="warn">{n}</p>)}
        <p className="big-msg">
          Found: {review.kind === 'company' ? 'a company' : 'a sole proprietor'} · {review.people.length} {review.people.length === 1 ? 'person' : 'people'}
          {hasBusiness ? ' · business details' : ''}
        </p>
        <p className="meta">
          {toCheck === 0 ? 'Nothing to check.' : `${things(toCheck)} to check.`}
          {read.notUnderstood.length > 0 && ` ${read.notUnderstood.length} ${read.notUnderstood.length === 1 ? 'line' : 'lines'} not understood (listed at the bottom).`}
        </p>
      </section>

      <section className="card">
        <h2>What is being registered?</h2>
        <div className="choices">
          {(['company', 'sole'] as const).map((k) => (
            <label key={k} className={`choice radio ${review.kind === k ? 'on' : ''}`}>
              <input type="radio" name="kind" checked={review.kind === k} onChange={() => setReview({ ...review, kind: k, businessAddressIsHome: k === 'sole' && read.addressBeforePerson })} />
              {k === 'company' ? 'A company' : 'A sole proprietor'}
            </label>
          ))}
        </div>
        <p className={read.kindSure ? 'meta' : 'warn'}>{read.kindReason}.</p>
        {review.kind === 'sole' && included.length > 1 && (
          <p className="warn">A sole proprietorship has one owner: the first person below becomes the proprietor. The others are added to the client too.</p>
        )}
      </section>

      {hasBusiness && (
        <section className="card">
          <h2>Business</h2>
          {BUSINESS_KEYS.filter((k) => review.business[k] !== undefined).map((k) => (
            <Field key={k} label={k === 'businessName' && review.kind === 'company' ? 'Company name' : FIELD_LABELS[k]}
              value={review.business[k]!} onChange={(v) => setBusiness(k, v)} {...verdict(k, review.business[k]!, read.business[k])} />
          ))}
          {review.kind === 'sole' && (
            <label className="chk">
              <input type="checkbox" checked={review.businessAddressIsHome} onChange={(e) => setReview({ ...review, businessAddressIsHome: e.target.checked })} />
              The business is at the owner's home address{read.addressBeforePerson ? ' (the address in the message came with the business details)' : ''}
            </label>
          )}
        </section>
      )}

      {review.people.map((p, i) => (
        <section key={i} className={`card person-review ${p.include ? '' : 'left-out'}`}>
          <header className="row between">
            <h2>Person {i + 1}{personLabel(p.fields) ? ` · ${personLabel(p.fields)}` : ''}</h2>
            <label className="chk">
              <input type="checkbox" checked={!p.include} onChange={(e) => setPerson(i, { include: !e.target.checked })} />
              Leave out
            </label>
          </header>
          {p.duplicate && <p className="warn">{p.duplicate}. Left out unless you untick “Leave out”.</p>}
          {p.include && (
            <>
              {PERSON_KEYS.filter((k) => p.fields[k] !== undefined).map((k) => (
                <Field key={k} label={FIELD_LABELS[k]} value={p.fields[k]!}
                  onChange={(v) => setPerson(i, { fields: { ...p.fields, [k]: v } })} {...verdict(k, p.fields[k]!, read.people[i]!.fields[k])} />
              ))}
              {review.kind === 'company' && (
                <div className="roles">
                  <span className="meta">Roles (optional; you can also choose them later)</span>
                  <div className="row">
                    {(['director', 'secretary', 'subscriber'] as const).map((role) => (
                      <label className="chk" key={role}>
                        <input type="checkbox" checked={p.roles[role]} onChange={(e) => setPerson(i, { roles: { ...p.roles, [role]: e.target.checked } })} />
                        {role === 'director' ? 'Director' : role === 'secretary' ? 'Secretary' : 'Subscriber (shareholder)'}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      ))}

      {review.kind === 'company' && (count('director') > MAX_DIRECTORS || count('subscriber') > MAX_SUBSCRIBERS || count('secretary') > 1) && (
        <p className="card warn">
          Form 3 holds at most {MAX_DIRECTORS} directors, {MAX_SUBSCRIBERS} subscribers and one secretary. Untick the extra ones here, or the client page will ask you to; more people need the Registrar's extra sheets.
        </p>
      )}

      {read.notUnderstood.length > 0 && (
        <section className="card">
          <h2>Not understood</h2>
          <p className="meta">These lines were not placed anywhere. Copy anything important into a field above, or add it on the client page.</p>
          <ul className="issues">{read.notUnderstood.map((l, n) => <li key={n}>{l}</li>)}</ul>
        </section>
      )}
      {read.templateLines > 0 && (
        <p className="meta">{read.templateLines} {read.templateLines === 1 ? 'line' : 'lines'} of headings and instructions were skipped.</p>
      )}

      {error && <p className="bad">{error}</p>}
      <div className="row sticky-actions">
        <button disabled={busy || included.length === 0} onClick={() => void onCreate()}>{busy ? 'Creating…' : 'Create client'}</button>
        <button className="ghost" onClick={startAgain}>Start again</button>
      </div>
      <p className="meta">The client is saved as a draft. Anything still missing shows in its “Check before printing” step.</p>
    </>
  );
}

function Field(p: { label: string; value: string; status: FieldStatus; reason?: string; onChange: (v: string) => void }) {
  return (
    <label className={`review-field ${p.status}`}>
      <span className="review-label">{p.label}</span>
      <span className="review-input">
        <input value={p.value} onChange={(e) => p.onChange(e.target.value)} />
        <span className={`badge-status ${p.status}`}>{BADGE[p.status]}</span>
      </span>
      {p.reason && <span className="review-reason">{p.reason}</span>}
    </label>
  );
}
