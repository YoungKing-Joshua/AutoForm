import { useState } from 'react';
import { TEMPLATES } from '../../import/templates';
import type { RegistrationKind } from '../../schema/registration';
import { href } from '../../lib/route';
import { IconArrowRight, IconBuilding, IconChat, IconCheck, IconCopy, IconDownload, IconPaste, IconPerson } from '../icons';

/**
 * The details templates to send to clients. Only the empty template ever leaves the device (copy, WhatsApp link,
 * text file); client details never do.
 */
export function TemplatesPage() {
  const [kind, setKind] = useState<RegistrationKind>('company');
  const [copied, setCopied] = useState(false);
  const t = TEMPLATES[kind];

  async function copy() {
    try {
      await navigator.clipboard.writeText(t.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      window.prompt('Copy the template:', t.text);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([t.text.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = t.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="stack">
      <header className="page-head">
        <p className="eyebrow">Templates</p>
        <h1>Get a details template</h1>
        <p className="lead">Send it to your client. They fill in their answers and send it back, and you paste it here. It asks for everything the forms need.</p>
      </header>

      <a className="return-card" href={href({ page: 'paste' })}>
        <IconPaste size={26} />
        <span><strong>Already filled in?</strong> Paste it here and it becomes a client.</span>
        <IconArrowRight size={20} />
      </a>

      <div className="segmented" role="tablist" aria-label="Type of business">
        {(['company', 'sole'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={kind === k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); setCopied(false); }}>
            {k === 'company' ? <IconBuilding size={20} /> : <IconPerson size={20} />} {TEMPLATES[k].title}
          </button>
        ))}
      </div>

      <section className="card template-card">
        <div className="template-actions">
          <button className="btn primary" onClick={() => void copy()}>{copied ? <><IconCheck /> Copied</> : <><IconCopy /> Copy</>}</button>
          <a className="btn" href={`https://wa.me/?text=${encodeURIComponent(t.text)}`} target="_blank" rel="noopener noreferrer"><IconChat /> Share on WhatsApp</a>
          <button className="btn" onClick={download}><IconDownload /> Download as text file</button>
        </div>
        <pre className="template-text" tabIndex={0} aria-label={`${t.title} template`}>{t.text}</pre>
        <p className="meta">
          {kind === 'company'
            ? 'For a company, the client copies the PERSON block once for every director, the secretary and every shareholder.'
            : 'For a sole proprietor, the owner fills in one block about the business and one about themselves.'}
        </p>
      </section>

      <section className="band">
        <h2>Registering many sole proprietors at once?</h2>
        <p>Use the spreadsheet template instead: one row per client. <a href={href({ page: 'import' })}>Spreadsheet import</a> turns each row into its own client.</p>
      </section>
    </div>
  );
}
