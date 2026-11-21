import { useEffect, useRef, useState } from 'react';
import type { ClientDoc } from '../../domain/client';
import { checkReadiness } from '../../domain/readiness';
import { makeAlignmentSheet } from '../../engine/alignmentSheet';
import type { FillWarning } from '../../engine/fillPdf';
import { getSignatures } from '../../db/signatures';
import { loadMapping, loadPdfBytes } from '../../engine/mappingStore';
import { DEFAULT_PRINT, loadPrintSettings, savePrintSettings, type PrintSettings } from '../../engine/printSettings';
import { formsFor } from '../../forms/registry';
import { renderForm, signerIds } from '../../forms/render';
import { renderPack, type PackResult } from '../../forms/pack';

function download(bytes: Uint8Array, name: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PrintPanel({ doc, autoPack = false }: { doc: ClientDoc; autoPack?: boolean }) {
  const available = formsFor(doc.kind);
  const [formId, setFormId] = useState(available[0]?.id);
  const form = available.find((f) => f.id === formId) ?? available[0];
  const [settings, setSettings] = useState<PrintSettings>(DEFAULT_PRINT);
  const [loaded, setLoaded] = useState(false);
  const [url, setUrl] = useState<string>();
  const [warnings, setWarnings] = useState<(FillWarning & { copy?: string })[]>([]);
  const [copies, setCopies] = useState(1);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [withSignatures, setWithSignatures] = useState(true);
  const [signedCount, setSignedCount] = useState<{ have: number; of: number }>();
  const bytes = useRef<Uint8Array | undefined>(undefined);
  const readiness = checkReadiness(doc);

  useEffect(() => {
    if (!form) return;
    setLoaded(false);
    setUrl(undefined);
    setWarnings([]);
    setSignedCount(undefined);
    bytes.current = undefined;
    void loadPrintSettings(form.id).then((s) => { setSettings(s); setLoaded(true); });
  }, [form?.id]);

  // (All state is declared before the early return below, as React requires.)
  const [packOn, setPackOn] = useState<Record<string, boolean>>({});
  const [pack, setPack] = useState<PackResult>();
  const [packUrl, setPackUrl] = useState<string>();
  const [packErr, setPackErr] = useState<string>();
  const [packBusy, setPackBusy] = useState(false);
  const chosen = available.filter((f) => packOn[f.id] !== false);

  // Arriving from "See the printouts": put the whole pack together straight away.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoPack || autoStarted.current || available.length === 0) return;
    autoStarted.current = true;
    void buildPack();
  }, [autoPack]);

  if (!form) return <section className="card"><h3>Print</h3><p className="meta">No forms for this registration.</p></section>;

  const patch = (p: Partial<PrintSettings>) => {
    const next = { ...settings, ...p };
    setSettings(next);
    void savePrintSettings(form.id, next);
  };

  async function generate() {
    if (!form) return;
    setBusy(true);
    setError(undefined);
    try {
      const [pdf, mapping] = await Promise.all([loadPdfBytes(form.pdfUrl), loadMapping(form)]);
      const ids = withSignatures ? signerIds(form, doc) : [];
      const signatures = ids.length ? await getSignatures(ids) : {};
      const r = await renderForm(form, doc, pdf, mapping, { settings, signatures });
      setSignedCount(r.signed);
      setCopies(r.copies);
      bytes.current = r.bytes;
      setWarnings(r.warnings);
      setUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: 'application/pdf' }));
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function buildPack() {
    setPackBusy(true);
    setPackErr(undefined);
    try {
      const ids = withSignatures ? [...new Set(chosen.flatMap((f) => signerIds(f, doc)))] : [];
      const signatures = ids.length ? await getSignatures(ids) : {};
      const r = await renderPack(
        chosen,
        doc,
        async (f) => {
          const [pdf, mapping, st] = await Promise.all([loadPdfBytes(f.pdfUrl), loadMapping(f), loadPrintSettings(f.id)]);
          return { pdf, mapping, settings: st };
        },
        signatures,
      );
      setPack(r);
      setPackUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return URL.createObjectURL(new Blob([r.bytes as BlobPart], { type: 'application/pdf' }));
      });
    } catch (e) {
      setPack(undefined);
      setPackErr(e instanceof Error ? e.message : String(e));
    } finally {
      setPackBusy(false);
    }
  }

  const safe = (doc.label || form.id).replace(/[^\w-]+/g, '_');
  /** The printed field's everyday name instead of its internal key. */
  const fieldLabel = (key: string, f = form) => f.keys.find((k) => k.key === key)?.label ?? key;
  const formByTitle = (title: string) => available.find((f) => f.title === title) ?? form;
  const num = (k: 'offsetX' | 'offsetY' | 'scale', label: string, step: number) => (
    <label className="num">
      {label}
      <input type="number" step={step} value={settings[k]} onChange={(e) => patch({ [k]: Number(e.target.value) || (k === 'scale' ? 1 : 0) })} />
    </label>
  );

  return (
    <section className="card">
      {!readiness.ready && <p className="meta">Some details are still missing (see step 3). You can print a draft to look at.</p>}
      {available.length > 1 && (
        <label className="num">Form
          <select value={form.id} onChange={(e) => setFormId(e.target.value)}>
            {available.map((f) => (<option key={f.id} value={f.id}>{f.title}</option>))}
          </select>
        </label>
      )}
      {available.length <= 1 && <p className="meta">{form.title}</p>}
      <label className="chk">
        <input type="checkbox" checked={withSignatures} onChange={(e) => setWithSignatures(e.target.checked)} />
        Include saved signatures (leave off to sign every space by hand)
      </label>
      <div className="row">
        <button disabled={busy || !loaded} onClick={generate}>{busy ? 'Working…' : 'Preview'}</button>
        <button className="ghost" disabled={!bytes.current} onClick={() => bytes.current && download(bytes.current, `${safe}-${form.id}.pdf`)}>Download PDF</button>
      </div>
      <details className="sub">
        <summary>Printer adjustment (for this form)</summary>
        <div className="row">
          <label className="num">Paper
            <select value={settings.paper} onChange={(e) => patch({ paper: e.target.value as PrintSettings['paper'] })}>
              <option value="a4">A4 (fit)</option><option value="letter">Letter</option><option value="original">Original size</option>
            </select>
          </label>
          <label className="num">Output
            <select value={settings.mode} onChange={(e) => patch({ mode: e.target.value as PrintSettings['mode'] })}>
              <option value="merged">Form + text</option><option value="overlay">Text only (pre-printed form)</option>
            </select>
          </label>
          {num('offsetX', 'Shift right (pt)', 0.5)}
          {num('offsetY', 'Shift down (pt)', 0.5)}
          {num('scale', 'Scale', 0.005)}
        </div>
        <button className="ghost" onClick={async () => download(await makeAlignmentSheet(settings), 'alignment-sheet.pdf')}>Alignment sheet</button>
        <p className="meta">Print the alignment sheet at 100% / "actual size" first, hold it over a printed form against a light, and use the shift boxes until it lines up.</p>
      </details>
      {copies > 1 && <p className="meta">{copies} copies in this PDF, one per person, in order.</p>}
      {signedCount && withSignatures && (
        <p className="meta">{signedCount.have} of {signedCount.of} signature spaces filled from saved signatures; the rest stay blank for a pen.</p>
      )}
      {error && <p className="bad">{error}</p>}
      {warnings.length > 0 && (
        <ul className="issues warn">{warnings.map((w, n) => (<li key={n}>{w.copy ? `${w.copy} · ` : ''}{fieldLabel(w.key)}: {w.message}</li>))}</ul>
      )}
      {url && <iframe className="preview" title="Preview" src={url} />}
      {available.length > 1 && (
        <>
          <h4>Print everything in one go</h4>
          <p className="meta">Tick the forms to include. They come out in filing order, each with the print settings saved for it.</p>
          <div className="chips">
            {available.map((f) => (
              <label className="chk" key={f.id}>
                <input type="checkbox" checked={packOn[f.id] !== false} onChange={(e) => setPackOn({ ...packOn, [f.id]: e.target.checked })} />
                {f.title}
              </label>
            ))}
          </div>
          <div className="row">
            <button disabled={packBusy || chosen.length === 0} onClick={buildPack}>{packBusy ? 'Working…' : 'Build full pack'}</button>
            <button className="ghost" disabled={!pack} onClick={() => pack && download(pack.bytes, `${safe}-pack.pdf`)}>Download pack PDF</button>
          </div>
          {packErr && <p className="bad">{packErr}</p>}
          {pack && (
            <>
              <ul className="issues">
                {pack.sections.map((x) => (
                  <li key={x.id}>{x.title}: pages {x.startPage}–{x.startPage + x.pages - 1}{x.copies > 1 ? ` (${x.copies} copies)` : ''}</li>
                ))}
              </ul>
              {pack.skipped.length > 0 && (
                <ul className="issues warn">{pack.skipped.map((x) => (<li key={x.id}>Left out: {x.title}. {x.reason}</li>))}</ul>
              )}
              {withSignatures && <p className="meta">{pack.signed.have} of {pack.signed.of} signature spaces filled from saved signatures.</p>}
              {pack.warnings.length > 0 && (
                <ul className="issues warn">{pack.warnings.map((w, n) => (<li key={n}>{w.form}{w.copy ? ` · ${w.copy}` : ''} · {fieldLabel(w.key, formByTitle(w.form))}: {w.message}</li>))}</ul>
              )}
              {packUrl && <iframe className="preview" title="Pack preview" src={packUrl} />}
            </>
          )}
        </>
      )}
    </section>
  );
}
