import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { href } from '../../lib/route';
import { ClientCard } from '../clients/ClientsPage';
import {
  IconArrowRight, IconBuilding, IconChat, IconCheckCircle, IconExternal, IconOffline, IconPaste, IconPerson, IconPrinter,
  IconShield, IconTemplate,
} from '../icons';
import { OFFICIAL } from '../site/official';

/** The hub: two main actions, recent work for people coming back, and plain things to know before registering. */
export function HomePage() {
  const recent = useLiveQuery(() => db.clients.orderBy('updatedAt').reverse().limit(3).toArray(), []);
  const total = useLiveQuery(() => db.clients.count(), [], 0);

  return (
    <div className="stack home">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">Business registration in Ghana</p>
          <h1>Registration forms, filled in <span className="accent">minutes</span>.</h1>
          <p className="lead">
            Paste a client's details, or the file they sent. We fill in the official forms so you only print, sign and submit.
          </p>
          <div className="hero-actions">
            <a className="btn primary big" href={href({ page: 'paste' })}><IconPaste /> Paste details or add a file</a>
            <a className="btn big" href={href({ page: 'templates' })}><IconTemplate /> Get a template</a>
          </div>
          <ul className="trust">
            <li><IconShield size={18} /> Details stay on this device</li>
            <li><IconOffline size={18} /> Works without internet</li>
            <li><IconPrinter size={18} /> Prints on A4</li>
          </ul>
        </div>
        <HeroArt />
      </section>

      {!!recent?.length && (
        <section className="band">
          <div className="band-head">
            <h2>Pick up where you left off</h2>
            <a className="more" href={href({ page: 'clients' })}>All your work{total > 3 ? ` (${total})` : ''} <IconArrowRight size={18} /></a>
          </div>
          <ul className="client-list">{recent.map((c) => <ClientCard key={c.id} doc={c} />)}</ul>
          <p className="meta">Has a client sent back a filled template? <a href={href({ page: 'paste' })}>Paste it here</a> and it becomes a new client.</p>
        </section>
      )}

      <section className="band">
        <h2>How it works</h2>
        <ol className="steps">
          <li>
            <span className="step-ico"><IconChat /></span>
            <h3>Send a template</h3>
            <p>Share our details template with your client on WhatsApp. It asks for everything the forms need.</p>
          </li>
          <li>
            <span className="step-ico"><IconPaste /></span>
            <h3>Paste what comes back</h3>
            <p>Paste their reply, or drop in a Word, PDF, Excel or text file. Days later is fine.</p>
          </li>
          <li>
            <span className="step-ico"><IconCheckCircle /></span>
            <h3>Glance and print</h3>
            <p>See what needs a second look, fix it, then print every form in filing order.</p>
          </li>
        </ol>
      </section>

      <section className="band">
        <h2>Which type of business?</h2>
        <p className="lead small">This app fills the forms for the two most common types. For anything else, the official office has the details.</p>
        <div className="type-cards">
          <a className="type-card" href={href({ page: 'guide', topic: 'sole' })}>
            <span className="type-ico sole"><IconPerson size={26} /></span>
            <h3>Sole proprietor</h3>
            <p>A business name registered by one person, who takes all business decisions.</p>
            <span className="type-forms">Form A</span>
            <span className="more">Read the guide <IconArrowRight size={18} /></span>
          </a>
          <a className="type-card" href={href({ page: 'guide', topic: 'company' })}>
            <span className="type-ico company"><IconBuilding size={26} /></span>
            <h3>Company limited by shares</h3>
            <p>A company with shareholders, directors and a company secretary.</p>
            <span className="type-forms">Form 3, 26A, 26B, 26C, BO1, BO2</span>
            <span className="more">Read the guide <IconArrowRight size={18} /></span>
          </a>
        </div>
        <details className="other-types">
          <summary>Something else? Partnership, company limited by guarantee, external company…</summary>
          <p className="meta">The app does not fill these yet. The Office of the Registrar of Companies explains each one:</p>
          <ul className="link-list">
            {(['orcGuarantee', 'orcPartnership', 'orcUnlimited', 'orcSubsidiary', 'orcExternal', 'orcProfessional'] as const).map((k) => (
              <li key={k}><a href={OFFICIAL[k].url} target="_blank" rel="noopener noreferrer">{OFFICIAL[k].label} <IconExternal size={16} /></a></li>
            ))}
          </ul>
        </details>
      </section>

      <section className="band">
        <div className="info-grid">
          <a className="info-card" href={href({ page: 'guide', topic: 'start' })}>
            <h3>How registration works</h3>
            <p>The steps at the Registrar's office, what you get at the end, and what to keep up afterwards.</p>
            <span className="more">Read <IconArrowRight size={18} /></span>
          </a>
          <a className="info-card" href={href({ page: 'templates' })}>
            <h3>What you'll need</h3>
            <p>Our templates list every detail the forms ask for, for each person and for the business.</p>
            <span className="more">See the templates <IconArrowRight size={18} /></span>
          </a>
          <a className="info-card official" href={OFFICIAL.orcForms.url} target="_blank" rel="noopener noreferrer">
            <h3>Official forms</h3>
            <p>Download blank forms from the Office of the Registrar of Companies.</p>
            <span className="more">orc.gov.gh <IconExternal size={16} /></span>
          </a>
        </div>
      </section>
    </div>
  );
}

/** A form being filled: drawn inline, coloured from the palette. */
function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <svg viewBox="0 0 360 300" role="presentation">
        <defs>
          <linearGradient id="paperShade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#fffdf8" />
            <stop offset="1" stopColor="#f6eedf" />
          </linearGradient>
        </defs>
        <circle cx="250" cy="90" r="70" fill="var(--sun-soft)" />
        <rect x="70" y="60" width="170" height="210" rx="14" fill="var(--forest)" opacity=".12" transform="rotate(-6 155 165)" />
        <g transform="rotate(3 165 150)">
          <rect x="80" y="40" width="170" height="220" rx="14" fill="url(#paperShade)" stroke="var(--line-strong)" />
          <rect x="100" y="64" width="80" height="10" rx="5" fill="var(--forest)" />
          {[96, 124, 152, 180].map((y, i) => (
            <g key={y}>
              <rect x="100" y={y} width="130" height="18" rx="4" fill="#fff" stroke="var(--line-strong)" />
              <rect x="106" y={y + 6} width={[70, 96, 54, 84][i]} height="6" rx="3" fill="var(--ink-soft)" opacity=".55" className={`ink ink-${i}`} />
            </g>
          ))}
          <path d="M104 228c10-14 18 6 28-6s14 8 24-2" fill="none" stroke="var(--forest)" strokeWidth="3" strokeLinecap="round" className="sig" />
        </g>
        <g className="stamp">
          <circle cx="250" cy="214" r="34" fill="var(--clay)" />
          <circle cx="250" cy="214" r="27" fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="4 4" opacity=".8" />
          <path d="m236 214 10 10 19-21" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <g className="bubble">
          <rect x="226" y="40" width="112" height="52" rx="16" fill="#fff" stroke="var(--line-strong)" />
          <path d="M246 92l-6 14 18-14" fill="#fff" stroke="var(--line-strong)" strokeLinejoin="round" />
          <rect x="242" y="56" width="62" height="7" rx="3.5" fill="var(--forest)" opacity=".7" />
          <rect x="242" y="70" width="80" height="7" rx="3.5" fill="var(--ink-soft)" opacity=".35" />
        </g>
      </svg>
    </div>
  );
}
