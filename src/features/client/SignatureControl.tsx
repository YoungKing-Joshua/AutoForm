import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { deleteSignature, getSignature, saveSignature } from '../../db/signatures';
import {
  NO_INK, NO_TRIM, cleaningLevels, cleanSignature, cropRgba, decodeImage, drawRgba, paperLevel, rgbaToPng, rotateRgba,
  type Rgba, type Trim,
} from '../../lib/signatureImage';

/**
 * A person's signature: take a photo or choose a picture, see it before and after the background is removed,
 * adjust the cleaning, turn and crop it, then save. Kept on this device only.
 */
export function SignatureControl({ personId }: { personId: string }) {
  const png = useLiveQuery(() => getSignature(personId), [personId]);
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState<string>();
  const [original, setOriginal] = useState<Rgba>();
  const cameraRef = useRef<HTMLInputElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!png) return setUrl(undefined);
    const u = URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [png]);

  async function onFile(file: File | undefined) {
    if (cameraRef.current) cameraRef.current.value = '';
    if (pickRef.current) pickRef.current.value = '';
    if (!file) return;
    setError(undefined);
    try {
      setOriginal(await decodeImage(file));
    } catch {
      setError('That picture could not be opened. Try a JPEG or PNG photo.');
    }
  }

  const inputs = (
    <>
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
      <input ref={pickRef} type="file" accept="image/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
    </>
  );

  if (original) {
    return (
      <div className="sig">
        <h4>Signature</h4>
        <SignatureEditor
          original={original}
          onCancel={() => setOriginal(undefined)}
          onSave={async (bytes) => { await saveSignature(personId, bytes); setOriginal(undefined); }}
        />
      </div>
    );
  }

  return (
    <div className="sig">
      <h4>Signature</h4>
      {url ? <img className="sig-img" src={url} alt="Saved signature" /> : <p className="meta">No signature saved: the signature spaces stay blank for a pen.</p>}
      <div className="row">
        <button className="ghost" onClick={() => cameraRef.current?.click()}>{url ? 'Take a new photo' : 'Take a photo'}</button>
        <button className="ghost" onClick={() => pickRef.current?.click()}>{url ? 'Choose another picture' : 'Choose a picture'}</button>
        {url && <button className="danger" onClick={() => confirm('Remove this signature?') && void deleteSignature(personId)}>Remove</button>}
        {inputs}
      </div>
      {error && <p className="bad">{error}</p>}
      <p className="meta">Sign in dark ink on plain white paper and photograph it flat in good light. You can check and adjust the result before it is saved.</p>
    </div>
  );
}

const TRIM_LABELS: [keyof Trim, string][] = [['left', 'Left'], ['right', 'Right'], ['top', 'Top'], ['bottom', 'Bottom']];

function SignatureEditor(p: { original: Rgba; onCancel: () => void; onSave: (png: Uint8Array) => Promise<void> }) {
  const [strength, setStrength] = useState(50);
  const [turns, setTurns] = useState(0);
  const [trim, setTrim] = useState<Trim>(NO_TRIM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const beforeRef = useRef<HTMLCanvasElement>(null);
  const afterRef = useRef<HTMLCanvasElement>(null);

  const paper = useMemo(() => paperLevel(p.original), [p.original]);
  const before = useMemo(() => cropRgba(rotateRgba(p.original, turns), trim), [p.original, turns, trim]);
  const after = useMemo(() => cleanSignature(before, cleaningLevels(strength, paper)), [before, strength, paper]);

  useEffect(() => { if (beforeRef.current) drawRgba(beforeRef.current, before); }, [before]);
  useEffect(() => { if (afterRef.current && after) drawRgba(afterRef.current, after); }, [after]);

  async function save() {
    if (!after) return;
    setSaving(true);
    setError(undefined);
    try {
      await p.onSave(await rgbaToPng(after));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  }

  return (
    <div className="sig-editor">
      <div className="sig-compare">
        <figure>
          <figcaption>Before</figcaption>
          <canvas ref={beforeRef} className="sig-canvas" />
        </figure>
        <figure>
          <figcaption>After (what prints)</figcaption>
          {after ? <canvas ref={afterRef} className="sig-canvas checker" /> : <p className="bad sig-empty">{NO_INK}. Try less background removal, or crop less.</p>}
        </figure>
      </div>

      <label className="fld slider">
        <span>Background removal: {strength < 35 ? 'gentle (keeps faint ink)' : strength > 65 ? 'strong (removes grey shadows)' : 'normal'}</span>
        <input type="range" min={0} max={100} step={5} value={strength} onChange={(e) => setStrength(Number(e.target.value))} />
      </label>
      <div className="row">
        <button className="ghost" onClick={() => setTurns((t) => t + 1)}>Turn ↻</button>
        <button className="ghost" onClick={() => { setStrength(50); setTurns(0); setTrim(NO_TRIM); }}>Reset</button>
      </div>
      <details className="sub">
        <summary>Crop the edges</summary>
        <p className="meta">Cut away anything that is not the signature: a pen, a shadow, other writing.</p>
        {TRIM_LABELS.map(([k, label]) => (
          <label className="fld slider" key={k}>
            <span>{label}: {Math.round(trim[k] * 100)}%</span>
            <input type="range" min={0} max={45} step={1} value={Math.round(trim[k] * 100)} onChange={(e) => setTrim({ ...trim, [k]: Number(e.target.value) / 100 })} />
          </label>
        ))}
      </details>
      {error && <p className="bad">{error}</p>}
      <div className="row">
        <button disabled={!after || saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save signature'}</button>
        <button className="ghost" onClick={p.onCancel}>Cancel</button>
      </div>
    </div>
  );
}
