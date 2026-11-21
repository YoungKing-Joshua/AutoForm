import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { deleteSignature, getSignature, saveSignature } from '../../db/signatures';
import { fileToSignaturePng } from '../../lib/signatureImage';

/** Upload a photo or scan of the person's signature; the background is removed and it is kept on this device only. */
export function SignatureControl({ personId }: { personId: string }) {
  const png = useLiveQuery(() => getSignature(personId), [personId]);
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!png) return setUrl(undefined);
    const u = URL.createObjectURL(new Blob([png as BlobPart], { type: 'image/png' }));
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [png]);

  async function onFile(file: File) {
    setError(undefined);
    try {
      await saveSignature(personId, await fileToSignaturePng(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <div className="sig">
      <h4>Signature</h4>
      <div className="row">
        {url ? <img className="sig-img" src={url} alt="Signature" /> : <span className="meta">No signature saved: the signature spaces stay blank for a pen.</span>}
        <button className="ghost" onClick={() => fileRef.current?.click()}>{url ? 'Replace…' : 'Upload photo or scan…'}</button>
        {url && <button className="danger" onClick={() => void deleteSignature(personId)}>Remove</button>}
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
      </div>
      {error && <p className="bad">{error}</p>}
      <p className="meta">Sign in dark ink on plain white paper and photograph it flat in good light. The white background is removed automatically.</p>
    </div>
  );
}
