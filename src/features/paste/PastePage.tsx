import { useMemo, useRef, useState, type DragEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { summarise, verdict } from '../../import/attention';
import { commitReviewed, markDuplicatePeople, startReview, type Reviewed, type Roles } from '../../import/commitMessage';
import { ACCEPT, DocumentProblem, extractText, KIND_NAMES, type ExtractedText } from '../../import/documents';
import {
  BUSINESS_KEYS, FIELD_LABELS, PERSON_KEYS, readMessage,
  type BusinessKey, type FieldKey, type FieldStatus, type ReadField, type ReadResult,
} from '../../import/message';
import { personLabel } from '../../schema/person';
import { MAX_DIRECTORS, MAX_SUBSCRIBERS } from '../../schema/registration';
import { go, href } from '../../lib/route';
import { IconAlert, IconArrowRight, IconCheckCircle, IconDownload, IconEdit, IconPrinter, IconShield, IconTemplate } from '../icons';

const BADGE: Record<FieldStatus, string> = { ok: '✓', check: 'Check', invalid: 'Not valid' };

/** Fields that need a look first, then the rest in their usual order. */
const attentionFirst = <K extends FieldKey>(keys: K[], status: (k: K) => FieldStatus) => {
  const rank = (s: FieldStatus) => (s === 'invalid' ? 0 : s === 'check' ? 1 : 2);
  return [...keys].sort((a, b) => rank(status(a)) - rank(status(b)));
};

export function PastePage() {
  const [text, setText] = useState('');
  const [read, setRead] = useState<ReadResult>();
  const [review, setReview] = useState<Reviewed>();
  const [mode, setMode] = useState<'summary' | 'review'>('summary');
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
  const summary = useMemo(() => (read && review ? summarise(read, review) : undefined), [read, review]);

  function readText(t: string) {
    const r = readMessage(t);
    setRead(r);
    setReview(markDuplicatePeople(startReview(r), cards ?? new Map()));
    setMode('summary');
    setError(undefined);
    window.scrollTo(0, 0);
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
    window.scrollTo(0, 0);
  }

  /** Save the client as a draft (the user's explicit choice) and open its printouts. */
  async function seePrintouts() {
    if (!review) return;
    setBusy(true);
    try {
      go({ page: 'client', id: await commitReviewed(review), print: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  if (!read || !review || !summary) {
    return (
      <div className="stack">
        <header className="page-head">
          <p className="eyebrow">Fill forms</p>
          <h1>Paste details or add a file</h1>
          <p className="lead">Paste the client's message or filled template, or drop in the file they sent. Nothing is saved until you choose to.</p>
        </header>
        <section
          className={`card drop-area ${dragging ? 'dragging' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <label className="fld big-fld">
            <span>The client's message</span>
            <textarea className="paste-box" value={text} onChange={(e) => setText(e.target.value)} rows={10}
              placeholder={'Paste here. Several messages pasted together are fine.\n\nFull name: …\nDate of birth: …\nGhana Card number: …'} />
          </label>
          <div className="action-row">
            <button className="btn primary big" disabled={!text.trim() || reading} onClick={onRead}>Read the details <IconArrowRight /></button>
            <button className="btn" disabled={reading} onClick={() => fileRef.current?.click()}><IconDownload /> {reading ? 'Reading the file…' : 'Choose a file'}</button>
            <input ref={fileRef} type="file" hidden accept={ACCEPT} onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
          </div>
          <p className="meta">Word, PDF, Excel and text files work too. Drop one anywhere on this box. Scanned papers and photos can't be read yet.</p>
          {fileProblem && <p className="notice-bad" role="alert">{fileProblem}</p>}
        </section>
        <div className="info-row">
          <p><IconShield size={20} /> <span>Everything stays on this device.</span></p>
          <p><IconTemplate size={20} /> <span>No details yet? <a href={href({ page: 'templates' })}>Send your client a template</a>.</span></p>
        </div>
      </div>
    );
  }

  const included = review.people.filter((p) => p.include);
  const hasBusiness = Object.keys(review.business).length > 0;
  const kindName = review.kind === 'company' ? 'Company limited by shares' : 'Sole proprietor';
  const name = review.business.businessName || (included[0] ? personLabel(included[0].fields as never) : '');
  const peopleLine = included.map((p) => {
    const roles = (['director', 'secretary', 'subscriber'] as const).filter((r) => p.roles[r]).map((r) => (r === 'subscriber' ? 'shareholder' : r));
    return `${personLabel(p.fields as never) || 'Unnamed person'}${roles.length ? ` (${roles.join(', ')})` : ''}`;
  });

  const actions = (
    <div className="action-row">
      <button className="btn primary big" disabled={busy || included.length === 0} onClick={() => void seePrintouts()}>
        <IconPrinter /> {busy ? 'Saving…' : 'See the printouts'}
      </button>
      {mode === 'summary'
        ? <button className="btn big" onClick={() => { setMode('review'); window.scrollTo(0, 0); }}><IconEdit /> Review or edit details</button>
        : <button className="btn big" onClick={() => { setMode('summary'); window.scrollTo(0, 0); }}>Back to the summary</button>}
    </div>
  );

  if (mode === 'summary') {
    return (
      <div className="stack">
        <section className={`summary-hero ${summary.good ? 'good' : 'todo'}`} aria-live="polite">
          <span className="summary-ico">{summary.good ? <IconCheckCircle size={34} /> : <IconAlert size={32} />}</span>
          <div>
            <h1>{summary.headline}</h1>
            <p className="we-read">
              {kindName}{name ? <> · <strong>{name}</strong></> : null}
              {included.length ? ` · ${included.length} ${included.length === 1 ? 'person' : 'people'}` : ''}
            </p>
            {peopleLine.length > 0 && <p className="meta">{peopleLine.join(' · ')}</p>}
            {source && <p className="meta">Read from “{source.name}” ({KIND_NAMES[source.kind]}).</p>}
          </div>
        </section>
        {source?.notes.map((n) => <p key={n} className="notice">{n}</p>)}
        {actions}

        {summary.fromMessage.length > 0 && (
          <section className="card attention">
            <h2>Look at these first</h2>
            <ul className="attn-list">
              {summary.fromMessage.map((a, i) => (
                <li key={i} className={a.severity}>
                  <span className="attn-who">{a.who}</span>
                  <span>{a.text}</span>
                </li>
              ))}
            </ul>
            <button className="link" onClick={() => setMode('review')}>Fix them in “Review or edit details”</button>
          </section>
        )}

        {summary.missingCount > 0 && (
          <section className="card">
            <h2>Not in the message yet <span className="count">{summary.missingCount}</span></h2>
            <p className="meta">The forms still need these. You can print a draft now and add them later on the client's page, or ask the client using a <a href={href({ page: 'templates' })}>template</a>.</p>
            <details className="missing">
              <summary>Show what is missing</summary>
              {summary.missing.map((g) => (
                <div key={g.who}>
                  <h3>{g.who}</h3>
                  <ul className="issues">{g.items.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>
              ))}
            </details>
          </section>
        )}

        {error && <p className="bad" role="alert">{error}</p>}
        <p className="meta">“See the printouts” saves this client as a draft in <a href={href({ page: 'clients' })}>Your work</a>. <button className="link" onClick={startAgain}>Start again</button></p>
      </div>
    );
  }

  // ---- review or edit, attention first ----
  const count = (role: keyof Roles) => included.filter((p) => p.roles[role]).length;
  const setBusiness = (k: BusinessKey, v: string) => setReview({ ...review, business: { ...review.business, [k]: v } });
  const setPerson = (i: number, patch: Partial<Reviewed['people'][number]>) =>
    setReview({ ...review, people: review.people.map((p, n) => (n === i ? { ...p, ...patch } : p)) });
  const bizStatus = (k: BusinessKey) => verdict(k, review.business[k]!, read.business[k]).status;

  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">{summary.headline}</p>
        <h1>Review or edit details</h1>
        <p className="lead">Anything that needs a look is at the top of each section.</p>
      </header>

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
          {attentionFirst(BUSINESS_KEYS.filter((k) => review.business[k] !== undefined), bizStatus).map((k) => (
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

      {review.people.map((p, i) => {
        const readFields = read.people[i]?.fields ?? {};
        const st = (k: (typeof PERSON_KEYS)[number]) => verdict(k, p.fields[k]!, readFields[k] as ReadField | undefined).status;
        return (
          <section key={i} className={`card person-review ${p.include ? '' : 'left-out'}`}>
            <header className="row between">
              <h2>Person {i + 1}{personLabel(p.fields as never) ? ` · ${personLabel(p.fields as never)}` : ''}</h2>
              <label className="chk">
                <input type="checkbox" checked={!p.include} onChange={(e) => setPerson(i, { include: !e.target.checked })} />
                Leave out
              </label>
            </header>
            {p.duplicate && <p className="warn">{p.duplicate}. Left out unless you untick “Leave out”.</p>}
            {p.include && (
              <>
                {review.kind === 'company' && (
                  <div className="roles">
                    <span className="meta">Roles</span>
                    <div className="row">
                      {(['director', 'secretary', 'subscriber'] as const).map((role) => (
                        <label className="chk" key={role}>
                          <input type="checkbox" checked={p.roles[role]} onChange={(e) => setPerson(i, { roles: { ...p.roles, [role]: e.target.checked } })} />
                          {role === 'director' ? 'Director' : role === 'secretary' ? 'Secretary' : 'Shareholder'}
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                {attentionFirst(PERSON_KEYS.filter((k) => p.fields[k] !== undefined), st).map((k) => (
                  <Field key={k} label={FIELD_LABELS[k]} value={p.fields[k]!}
                    onChange={(v) => setPerson(i, { fields: { ...p.fields, [k]: v } })} {...verdict(k, p.fields[k]!, readFields[k] as ReadField | undefined)} />
                ))}
              </>
            )}
          </section>
        );
      })}

      {review.kind === 'company' && (count('director') > MAX_DIRECTORS || count('subscriber') > MAX_SUBSCRIBERS || count('secretary') > 1) && (
        <p className="notice">
          Form 3 holds at most {MAX_DIRECTORS} directors, {MAX_SUBSCRIBERS} shareholders and one secretary. Untick the extra ones here, or the client page will ask you to; more people need the Registrar's extra sheets.
        </p>
      )}

      {read.notUnderstood.length > 0 && (
        <section className="card">
          <h2>Not understood</h2>
          <p className="meta">These lines were not placed anywhere. Copy anything important into a field above, or add it on the client page.</p>
          <ul className="issues">{read.notUnderstood.map((l, n) => <li key={n}>{l}</li>)}</ul>
        </section>
      )}

      {error && <p className="bad" role="alert">{error}</p>}
      <div className="sticky-actions">{actions}</div>
      <p className="meta">“See the printouts” saves this client as a draft in Your work. <button className="link" onClick={startAgain}>Start again</button></p>
    </div>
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
