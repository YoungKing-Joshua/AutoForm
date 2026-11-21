import { useState, type ReactNode } from 'react';
import type { StatusTone } from '../domain/plainStatus';
import { href, type Route } from '../lib/route';

/** "← Back" link at the top of a screen. A link (not a button) so it also works with the phone's back gesture. */
export function BackLink({ to, label }: { to: Route; label: string }) {
  return (
    <div className="backbar">
      <a className="back" href={href(to)}>← {label}</a>
    </div>
  );
}

export function Status({ text, tone }: { text: string; tone: StatusTone }) {
  return <span className={`status ${tone}`}>{tone === 'ready' ? '✓ ' : ''}{text}</span>;
}

export const SampleBadge = () => <span className="badge">Sample</span>;

/** Phone-sized screen (same width as the CSS single-column breakpoint). */
const isPhone = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 560px)').matches;

/**
 * A section that folds: closed at first on a phone (so long lists don't push everything down), open on a
 * wider screen. When closed, "N needed" says how many required things inside are still missing.
 */
export function Fold(p: { title: string; needed?: number; children: ReactNode }) {
  const [startOpen] = useState(() => !isPhone());
  return (
    <details className="fold" open={startOpen}>
      <summary>
        <span>{p.title}</span>
        {p.needed ? <span className="status todo">{p.needed} needed</span> : null}
      </summary>
      <div className="fold-body">{p.children}</div>
    </details>
  );
}

/** One numbered step of the client page. */
export function Step(p: { n: number; title: string; status?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="step" id={p.id}>
      <header className="step-head">
        <span className="step-num" aria-hidden>{p.n}</span>
        <h2>{p.title}</h2>
        {p.status}
      </header>
      {p.children}
    </section>
  );
}
