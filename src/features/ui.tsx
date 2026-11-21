import type { ReactNode } from 'react';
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

/** One numbered step of the client page. */
export function Step(p: { n: number; title: string; status?: ReactNode; children: ReactNode }) {
  return (
    <section className="step">
      <header className="step-head">
        <span className="step-num" aria-hidden>{p.n}</span>
        <h2>{p.title}</h2>
        {p.status}
      </header>
      {p.children}
    </section>
  );
}
