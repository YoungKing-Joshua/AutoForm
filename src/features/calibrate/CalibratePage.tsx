import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FORMS, getForm } from '../../forms/registry';
import type { KeyDef } from '../../forms/types';
import { fillForm, stressValues } from '../../engine/fillPdf';
import { findCellRun, gridFromRun, type PageLines } from '../../engine/gridDetect';
import {
  fieldBounds,
  formatMapping,
  nudgeField,
  r2,
  resolveGrid,
  validateMapping,
  type Field,
  type Mapping,
} from '../../engine/mapping';
import { clearMappingOverride, loadMapping, loadPdfBytes, saveMappingOverride } from '../../engine/mappingStore';
import { detectPageLines, openPdf, pageTextAnchors, renderPage, type PdfDoc, type TextAnchor } from '../../engine/pdfRender';
import { loadPrintSettings } from '../../engine/printSettings';

interface Selection {
  key: string;
  /** Index into mapping.fields, or null if the key has no box yet. */
  idx: number | null;
}

type Status = { text: string; bad?: boolean };

const emptyMapping = (form: string): Mapping => ({ form, version: 1, fields: [] });

/**
 * Place and adjust where each value goes on a blank form.
 * Pick a field on the right, click its first box on the page: the tool snaps to the printed boxes.
 */
export function CalibratePage() {
  const [formId, setFormId] = useState(FORMS[0]!.id);
  const form = getForm(formId)!;

  const [pdfBytes, setPdfBytes] = useState<Uint8Array>();
  const [pdf, setPdf] = useState<PdfDoc>();
  const [mapping, setMapping] = useState<Mapping>(emptyMapping(formId));
  const [dirty, setDirty] = useState(false);
  const [page, setPage] = useState(0);
  const [zoom, setZoom] = useState(1.3);
  const [pageSz, setPageSz] = useState({ width: 612, height: 792 });
  const [lines, setLines] = useState<PageLines>();
  const [anchors, setAnchors] = useState<TextAnchor[]>([]);
  const [sel, setSel] = useState<Selection>();
  const [armed, setArmed] = useState(false);
  const [addNew, setAddNew] = useState(false);
  const [showAnchors, setShowAnchors] = useState(false);
  const [showLines, setShowLines] = useState(false);
  const [filter, setFilter] = useState('');
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const [status, setStatus] = useState<Status>();
  const [previewUrl, setPreviewUrl] = useState<string>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const linesCache = useRef(new Map<string, PageLines>());

  // ---- load the form's PDF and mapping -------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    setPdf(undefined);
    setSel(undefined);
    setArmed(false);
    setPage(0);
    linesCache.current.clear();
    (async () => {
      try {
        const bytes = await loadPdfBytes(form.pdfUrl);
        const doc = await openPdf(bytes);
        if (cancelled) return;
        setPdfBytes(bytes);
        setPdf(doc);
      } catch (e) {
        setStatus({ text: e instanceof Error ? e.message : 'Could not open the PDF', bad: true });
      }
      try {
        const m = await loadMapping(form);
        if (!cancelled) {
          setMapping(m);
          setDirty(false);
          setStatus({ text: `Loaded ${m.fields.length} placed fields.` });
        }
      } catch {
        if (!cancelled) {
          setMapping(emptyMapping(form.id));
          setDirty(false);
          setStatus({ text: 'No mapping yet: pick a field on the right, then click its first box.' });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [form]);

  // ---- draw the page, find its boxes and printed words --------------------------------------
  useEffect(() => {
    if (!pdf || !canvasRef.current) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    (async () => {
      const dpr = window.devicePixelRatio || 1;
      const size = await renderPage(pdf, page, canvas, zoom * dpr);
      if (cancelled) return;
      canvas.style.width = `${size.width * zoom}px`;
      canvas.style.height = `${size.height * zoom}px`;
      setPageSz(size);
      setAnchors(await pageTextAnchors(pdf, page));
      const cacheKey = `${formId}:${page}`;
      let l = linesCache.current.get(cacheKey);
      if (!l) {
        setLines(undefined);
        l = await detectPageLines(pdf, page);
        linesCache.current.set(cacheKey, l);
      }
      if (!cancelled) setLines(l);
    })();
    return () => {
      cancelled = true;
    };
  }, [pdf, page, zoom, formId]);

  // ---- editing helpers ----------------------------------------------------------------------
  const commit = useCallback((fields: Field[]) => {
    setMapping((m) => ({ ...m, fields }));
    setDirty(true);
  }, []);

  const selectedField = sel && sel.idx !== null ? mapping.fields[sel.idx] : undefined;
  const selectedDef: KeyDef | undefined = sel ? form.keys.find((k) => k.key === sel.key) : undefined;

  function replaceSelected(next: Field) {
    if (!sel || sel.idx === null) return;
    commit(mapping.fields.map((f, i) => (i === sel.idx ? next : f)));
  }

  function removeSelected() {
    if (!sel || sel.idx === null) return;
    commit(mapping.fields.filter((_, i) => i !== sel.idx));
    setSel({ key: sel.key, idx: null });
  }

  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (!sel || sel.idx === null) return;
      const f = mapping.fields[sel.idx];
      if (f) commit(mapping.fields.map((g, i) => (i === sel.idx ? nudgeField(g, dx, dy) : g)));
    },
    [sel, mapping.fields, commit],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (['input', 'select', 'textarea'].includes(tag)) return;
      const step = e.shiftKey ? 1 : 0.25;
      const map: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      };
      const d = map[e.key];
      if (d) {
        e.preventDefault();
        nudge(d[0], d[1]);
      }
      if (e.key === 'Escape') setArmed(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [nudge]);

  // ---- placing a field by clicking the page -------------------------------------------------
  function place(x: number, y: number) {
    if (!sel) return;
    const def = selectedDef;
    const type = def?.type ?? 'grid';
    const run = lines ? findCellRun(lines, x, y) : null;
    let field: Field;
    let note = '';

    if (type === 'grid') {
      if (run) {
        const g = gridFromRun(run, def?.cols, def?.rows);
        field = { type: 'grid', key: sel.key, page, ...g } as Field;
        if (def?.cols && g.cols < def.cols) note = ` Only ${g.cols} boxes available from there (expected ${def.cols}).`;
      } else {
        field = { type: 'grid', key: sel.key, page, cols: def?.cols ?? 10, rows: def?.rows ?? 1, x: r2(x), y: r2(y), cellW: 18.48, cellH: 14.52 };
        note = ' No printed boxes found there, so I used a default grid: adjust it by hand.';
      }
    } else if (type === 'check') {
      if (run) {
        const x0 = run.colEdges[run.ci]!;
        const y0 = run.rowEdges[run.ri]!;
        field = { type: 'check', key: sel.key, page, x: r2(x0), y: r2(y0), w: r2(run.colEdges[run.ci + 1]! - x0), h: r2(run.rowEdges[run.ri + 1]! - y0) };
      } else {
        field = { type: 'check', key: sel.key, page, x: r2(x - 6), y: r2(y - 6), w: 12, h: 12 };
        note = ' No printed box found there, so I used a 12 pt square.';
      }
    } else if (type === 'signature') {
      // Signatures sit above the dotted line you click: a default box that you then nudge or resize.
      field = { type: 'signature', key: sel.key, page, x: r2(x - 60), y: r2(y - 36), w: 120, h: 38 };
      note = ' Signature box placed above the click: resize it so it sits on the dotted line.';
    } else if (type === 'paragraph') {
      if (run) {
        const x0 = run.colEdges[run.ci]!;
        const y0 = run.rowEdges[run.ri]!;
        const availRows = run.rowEdges.length - 1 - run.ri;
        field = {
          type: 'paragraph', key: sel.key, page, x: r2(x0), y: r2(y0),
          w: r2(run.colEdges[run.ci + 1]! - x0), lineH: r2(run.rowEdges[run.ri + 1]! - y0),
          lines: Math.max(1, Math.min(def?.lines ?? 1, availRows)),
        };
      } else {
        field = { type: 'paragraph', key: sel.key, page, x: r2(x), y: r2(y), w: 300, lineH: 14.5, lines: def?.lines ?? 3 };
        note = ' No printed lines found there: adjust by hand.';
      }
    } else {
      field = { type: 'text', key: sel.key, page, x: r2(x), y: r2(y - 7), w: 200, h: 14 };
    }

    if (sel.idx !== null && !addNew) {
      commit(mapping.fields.map((f, i) => (i === sel.idx ? field : f)));
      setSel({ key: sel.key, idx: sel.idx });
    } else {
      commit([...mapping.fields, field]);
      setSel({ key: sel.key, idx: mapping.fields.length });
    }
    setArmed(false);
    setAddNew(false);
    setStatus({ text: `Placed ${sel.key}.${note}`, bad: !!note });
  }

  function onPageClick(e: React.MouseEvent<SVGSVGElement>) {
    if (!armed) return;
    const r = e.currentTarget.getBoundingClientRect();
    place((e.clientX - r.left) / zoom, (e.clientY - r.top) / zoom);
  }

  function pickKey(key: string) {
    const idx = mapping.fields.findIndex((f) => f.key === key);
    setSel({ key, idx: idx >= 0 ? idx : null });
    setAddNew(false);
    if (idx >= 0) {
      setArmed(false);
      setPage(mapping.fields[idx]!.page);
    } else {
      const def = form.keys.find((k) => k.key === key);
      if (def) setPage(def.page);
      setArmed(true);
    }
  }

  // ---- save / export / import / preview -----------------------------------------------------
  async function save() {
    const checked = validateMapping(mapping);
    if (!checked.mapping) return setStatus({ text: `Not saved: ${checked.issues[0]}`, bad: true });
    await saveMappingOverride(form.id, checked.mapping);
    setDirty(false);
    setStatus({ text: 'Saved in this browser. The app now uses it for printing. Export to keep a copy.' });
  }

  function exportJson() {
    const url = URL.createObjectURL(new Blob([formatMapping(mapping)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${form.id}.mapping.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    try {
      const checked = validateMapping(JSON.parse(await file.text()));
      if (!checked.mapping) return setStatus({ text: `Invalid mapping: ${checked.issues[0]}`, bad: true });
      setMapping(checked.mapping);
      setDirty(true);
      setStatus({ text: `Imported ${checked.mapping.fields.length} fields. Save to use them.` });
    } catch {
      setStatus({ text: 'That file is not valid JSON', bad: true });
    }
  }

  async function resetToBundled() {
    if (!confirm('Discard the saved calibration in this browser and go back to the mapping shipped with the app?')) return;
    await clearMappingOverride(form.id);
    try {
      setMapping(await loadMapping(form));
    } catch {
      setMapping(emptyMapping(form.id));
    }
    setDirty(false);
    setStatus({ text: 'Back to the bundled mapping.' });
  }

  async function preview(kind: 'sample' | 'boxes') {
    if (!pdfBytes) return;
    const values = kind === 'boxes' ? stressValues(mapping) : form.buildValues(form.sampleClient());
    const settings = await loadPrintSettings(form.id);
    const { bytes, warnings } = await fillForm(pdfBytes, mapping, values, { settings, debug: kind === 'boxes' });
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' })));
    setStatus(warnings.length ? { text: `Preview made. ${warnings.length} warnings, e.g. ${warnings[0]!.key}: ${warnings[0]!.message}`, bad: true } : { text: 'Preview made.' });
  }

  // ---- derived ------------------------------------------------------------------------------
  const mappedKeys = useMemo(() => new Set(mapping.fields.map((f) => f.key)), [mapping.fields]);
  const sections = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const out = new Map<string, KeyDef[]>();
    for (const k of form.keys) {
      if (onlyUnmapped && mappedKeys.has(k.key)) continue;
      if (q && !k.label.toLowerCase().includes(q) && !k.key.toLowerCase().includes(q)) continue;
      out.set(k.section, [...(out.get(k.section) ?? []), k]);
    }
    return [...out.entries()];
  }, [form.keys, filter, onlyUnmapped, mappedKeys]);
  const extraKeys = useMemo(
    () => [...mappedKeys].filter((k) => !form.keys.some((d) => d.key === k)),
    [mappedKeys, form.keys],
  );

  const pageCount = pdf?.numPages ?? 0;
  const onPage = mapping.fields.map((f, i) => ({ f, i })).filter(({ f }) => f.page === page);

  return (
    <div className="cal">
      <div className="cal-stage">
        <div className="row cal-bar">
          <select value={formId} onChange={(e) => setFormId(e.target.value)}>
            {FORMS.map((f) => (
              <option key={f.id} value={f.id}>{f.title}</option>
            ))}
          </select>
          <button className="ghost" disabled={page <= 0} onClick={() => setPage(page - 1)}>‹</button>
          <span data-testid="page-label">Page {page + 1} / {pageCount || '…'}</span>
          <button className="ghost" disabled={page + 1 >= pageCount} onClick={() => setPage(page + 1)}>›</button>
          <label className="meta">Zoom <input type="range" min={0.8} max={2.4} step={0.1} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
          <label className="meta"><input type="checkbox" checked={showAnchors} onChange={(e) => setShowAnchors(e.target.checked)} /> Printed words</label>
          <label className="meta"><input type="checkbox" checked={showLines} onChange={(e) => setShowLines(e.target.checked)} /> Detected lines</label>
        </div>
        {status && <p className={`msg ${status.bad ? 'bad' : ''}`} data-testid="status">{status.text}</p>}
        {armed && sel && (
          <p className="msg ok" data-testid="armed">Click the first box of “{selectedDef?.label ?? sel.key}” on the page (Esc to cancel).</p>
        )}

        <div className="cal-page" style={{ width: pageSz.width * zoom, height: pageSz.height * zoom }}>
          <canvas ref={canvasRef} />
          <svg
            data-testid="overlay"
            viewBox={`0 0 ${pageSz.width} ${pageSz.height}`}
            width={pageSz.width * zoom}
            height={pageSz.height * zoom}
            className={armed ? 'armed' : ''}
            onClick={onPageClick}
          >
            {showLines && lines && (
              <g stroke="#16a34a" strokeWidth={0.4} opacity={0.8}>
                {lines.v.map((v, i) => <line key={`v${i}`} x1={v.x} x2={v.x} y1={v.y0} y2={v.y1} />)}
                {lines.h.map((h, i) => <line key={`h${i}`} y1={h.y} y2={h.y} x1={h.x0} x2={h.x1} />)}
              </g>
            )}
            {showAnchors && anchors.map((a, i) => (
              <rect key={i} x={a.x} y={a.y} width={a.w} height={a.h} fill="#facc15" opacity={0.35} pointerEvents="none" />
            ))}
            {onPage.map(({ f, i }) => {
              const b = fieldBounds(f);
              const active = sel?.idx === i;
              return (
                <g key={i} onClick={(e) => { if (!armed) { e.stopPropagation(); setSel({ key: f.key, idx: i }); } }} style={{ cursor: armed ? 'crosshair' : 'pointer' }}>
                  <rect
                    data-field={f.key}
                    x={b.x} y={b.y} width={b.w} height={b.h}
                    fill={active ? 'rgba(220,38,38,0.12)' : 'rgba(37,99,235,0.10)'}
                    stroke={active ? '#dc2626' : '#2563eb'}
                    strokeWidth={active ? 0.9 : 0.5}
                  />
                  {f.type === 'grid' && active && (() => {
                    const g = resolveGrid(f);
                    return g.colEdges.map((x, c) => <line key={c} x1={x} x2={x} y1={b.y} y2={b.y + b.h} stroke="#dc2626" strokeWidth={0.3} />);
                  })()}
                  {active && <text x={b.x} y={b.y - 1.5} fontSize={4.5} fill="#dc2626">{f.key}</text>}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      <aside className="cal-side">
        <div className="row">
          <button onClick={save} disabled={!dirty} data-testid="save">Save{dirty ? ' •' : ''}</button>
          <button className="ghost" onClick={exportJson}>Export JSON</button>
          <label className="ghost-btn">Import<input type="file" accept="application/json" hidden onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} /></label>
        </div>
        <div className="row">
          <button className="ghost" onClick={() => preview('sample')}>Preview: sample client</button>
          <button className="ghost" onClick={() => preview('boxes')}>Preview: fill every box</button>
        </div>

        {sel && (
          <section className="card" data-testid="editor">
            <strong>{selectedDef?.label ?? sel.key}</strong>
            <div className="meta">{sel.key}</div>
            {selectedField ? (
              <>
                <FieldEditor field={selectedField} onChange={replaceSelected} />
                <div className="row nudge">
                  <span className="meta">Nudge (Shift = 1 pt)</span>
                  <button className="ghost" onClick={() => nudge(-0.25, 0)}>←</button>
                  <button className="ghost" onClick={() => nudge(0, -0.25)}>↑</button>
                  <button className="ghost" onClick={() => nudge(0, 0.25)}>↓</button>
                  <button className="ghost" onClick={() => nudge(0.25, 0)}>→</button>
                </div>
                <div className="row">
                  <button className="ghost" onClick={() => { setArmed(true); setAddNew(false); }}>Re-place</button>
                  <button className="ghost" onClick={() => { setArmed(true); setAddNew(true); }}>Add another box</button>
                  <button className="danger" onClick={removeSelected}>Remove</button>
                </div>
              </>
            ) : (
              <button onClick={() => setArmed(true)}>Place on page</button>
            )}
          </section>
        )}

        <div className="row">
          <input placeholder="Filter fields" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <label className="meta"><input type="checkbox" checked={onlyUnmapped} onChange={(e) => setOnlyUnmapped(e.target.checked)} /> Unplaced only</label>
        </div>
        <div className="meta" data-testid="progress">{[...mappedKeys].filter((k) => form.keys.some((d) => d.key === k)).length} of {form.keys.length} placed</div>

        <div className="cal-list">
          {sections.map(([section, keys]) => (
            <div key={section}>
              <div className="cal-section">Section {section}</div>
              {keys.map((k) => (
                <button
                  key={k.key}
                  className={`cal-key ${sel?.key === k.key ? 'on' : ''}`}
                  onClick={() => pickKey(k.key)}
                  data-key={k.key}
                >
                  <span className={mappedKeys.has(k.key) ? 'ok' : 'meta'}>{mappedKeys.has(k.key) ? '●' : '○'}</span> {k.label}
                  <span className="meta"> · p{k.page + 1}</span>
                </button>
              ))}
            </div>
          ))}
          {extraKeys.length > 0 && (
            <div>
              <div className="cal-section">Not in the key list</div>
              {extraKeys.map((k) => <button key={k} className="cal-key" onClick={() => pickKey(k)}>{k}</button>)}
            </div>
          )}
        </div>
        <button className="danger" onClick={resetToBundled}>Reset to bundled mapping</button>
      </aside>

      {previewUrl && (
        <div className="cal-preview">
          <div className="row">
            <strong>Preview</strong>
            <a href={previewUrl} target="_blank" rel="noreferrer">Open in new tab</a>
            <button className="ghost" onClick={() => setPreviewUrl(undefined)}>Close</button>
          </div>
          <iframe title="Preview" src={previewUrl} />
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------------------------------------

function Num({ label, value, onChange, step = 0.25, disabled }: { label: string; value: number | undefined; onChange: (n: number) => void; step?: number; disabled?: boolean }) {
  return (
    <label className="num">
      <span>{label}</span>
      <input type="number" step={step} value={value ?? ''} disabled={disabled} onChange={(e) => e.target.value !== '' && onChange(Number(e.target.value))} />
    </label>
  );
}

function FieldEditor({ field, onChange }: { field: Field; onChange: (f: Field) => void }) {
  const set = <K extends string>(k: K, v: number) => onChange({ ...field, [k]: v } as Field);
  if (field.type === 'grid') {
    const irregularX = !!field.colEdges;
    const irregularY = !!field.rowEdges;
    return (
      <div className="nums">
        <Num label="x" value={field.x} onChange={(n) => set('x', n)} disabled={irregularX} />
        <Num label="y" value={field.y} onChange={(n) => set('y', n)} disabled={irregularY} />
        <Num label="box w" value={field.cellW} onChange={(n) => set('cellW', n)} disabled={irregularX} />
        <Num label="box h" value={field.cellH} onChange={(n) => set('cellH', n)} disabled={irregularY} />
        <Num label="cols" value={field.cols} step={1} onChange={(n) => set('cols', n)} disabled={irregularX} />
        <Num label="rows" value={field.rows ?? 1} step={1} onChange={(n) => set('rows', n)} disabled={irregularY} />
        <Num label="font" value={field.size ?? 10} step={0.5} onChange={(n) => set('size', n)} />
        <label className="meta" style={{ gridColumn: '1 / -1' }}>
          <input type="checkbox" checked={!!field.clear} onChange={(e) => onChange({ ...field, clear: e.target.checked })} /> Cover printed letters in the boxes
        </label>
        {(irregularX || irregularY) && <div className="meta" style={{ gridColumn: '1 / -1' }}>Irregular boxes: positions are fixed edges. Use the nudge buttons.</div>}
      </div>
    );
  }
  if (field.type === 'check' || field.type === 'signature') {
    return (
      <div className="nums">
        <Num label="x" value={field.x} onChange={(n) => set('x', n)} />
        <Num label="y" value={field.y} onChange={(n) => set('y', n)} />
        <Num label="w" value={field.w} onChange={(n) => set('w', n)} />
        <Num label="h" value={field.h} onChange={(n) => set('h', n)} />
      </div>
    );
  }
  if (field.type === 'text') {
    return (
      <div className="nums">
        <Num label="x" value={field.x} onChange={(n) => set('x', n)} />
        <Num label="y" value={field.y} onChange={(n) => set('y', n)} />
        <Num label="w" value={field.w} onChange={(n) => set('w', n)} />
        <Num label="h" value={field.h} onChange={(n) => set('h', n)} />
        <Num label="font" value={field.size ?? 9} step={0.5} onChange={(n) => set('size', n)} />
      </div>
    );
  }
  return (
    <div className="nums">
      <Num label="x" value={field.x} onChange={(n) => set('x', n)} />
      <Num label="y" value={field.y} onChange={(n) => set('y', n)} />
      <Num label="w" value={field.w} onChange={(n) => set('w', n)} />
      <Num label="line h" value={field.lineH} onChange={(n) => set('lineH', n)} />
      <Num label="lines" value={field.lines} step={1} onChange={(n) => set('lines', n)} />
      <Num label="font" value={field.size ?? 9} step={0.5} onChange={(n) => set('size', n)} />
    </div>
  );
}
