import type { ReactNode } from 'react';
import { href, type Route } from '../../lib/route';
import { IconBook, IconFolder, IconHome, IconPaste, IconSettings, IconShield, IconTemplate } from '../icons';
import { OFFICIAL } from './official';

type Section = 'home' | 'paste' | 'templates' | 'clients' | 'guide' | 'settings';

/** Which navigation item a page belongs to. */
export function sectionOf(r: Route): Section {
  switch (r.page) {
    case 'paste': return 'paste';
    case 'templates': return 'templates';
    case 'clients': case 'client': return 'clients';
    case 'guide': return 'guide';
    case 'settings': case 'import': case 'calibrate': return 'settings';
    default: return 'home';
  }
}

const NAV: { section: Section; to: Route; label: string; short: string; icon: (p: { size?: number }) => ReactNode }[] = [
  { section: 'home', to: { page: 'home' }, label: 'Home', short: 'Home', icon: IconHome },
  { section: 'paste', to: { page: 'paste' }, label: 'Fill forms', short: 'Fill', icon: IconPaste },
  { section: 'templates', to: { page: 'templates' }, label: 'Templates', short: 'Templates', icon: IconTemplate },
  { section: 'clients', to: { page: 'clients' }, label: 'Your work', short: 'Your work', icon: IconFolder },
  { section: 'guide', to: { page: 'guide', topic: 'start' }, label: 'Guides', short: 'Guides', icon: IconBook },
];

export function Logo() {
  return (
    <svg className="logo" width="34" height="34" viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--forest)" />
      <path d="M19 13h18l9 9v26a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V16a3 3 0 0 1 3-3z" fill="var(--paper)" />
      <path d="M37 13v9h9" fill="var(--sun)" />
      <path d="M22 30h17M22 36h17M22 42h10" stroke="var(--forest)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="44" cy="45" r="9" fill="var(--clay)" />
      <path d="m40 45 3 3 5-6" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Header, phone tab bar and footer around every page. No third-party script, font or image anywhere. */
export function Layout({ route, wide, children }: { route: Route; wide?: boolean; children: ReactNode }) {
  const here = sectionOf(route);
  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href={href({ page: 'home' })} aria-label="BizReg Filler, home">
            <Logo />
            <span className="brand-name">BizReg <em>Filler</em></span>
          </a>
          <nav className="top-nav" aria-label="Main">
            {NAV.map((n) => (
              <a key={n.section} href={href(n.to)} className={here === n.section ? 'on' : ''} aria-current={here === n.section ? 'page' : undefined}>{n.label}</a>
            ))}
          </nav>
          <a className={`icon-link ${here === 'settings' ? 'on' : ''}`} href={href({ page: 'settings' })} aria-label="Settings" title="Settings">
            <IconSettings />
          </a>
        </div>
      </header>

      <main id="main" className={`page ${wide ? 'wide' : ''}`} key={href(route)}>
        {children}
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <p className="footer-privacy"><IconShield size={20} /> Your clients' details stay on this device. Nothing you type or paste is sent anywhere.</p>
          <div className="footer-cols">
            <div>
              <h2>Official sources</h2>
              <ul>
                <li><a href={OFFICIAL.orcHome.url} target="_blank" rel="noopener noreferrer">{OFFICIAL.orcHome.label}</a></li>
                <li><a href={OFFICIAL.orcForms.url} target="_blank" rel="noopener noreferrer">Official forms (ORC)</a></li>
                <li><a href={OFFICIAL.rgd.url} target="_blank" rel="noopener noreferrer">{OFFICIAL.rgd.label}</a></li>
              </ul>
            </div>
            <div>
              <h2>This app</h2>
              <ul>
                <li><a href={href({ page: 'guide', topic: 'start' })}>How registration works</a></li>
                <li><a href={href({ page: 'templates' })}>Details templates</a></li>
                <li><a href={href({ page: 'settings' })}>Settings and backup</a></li>
              </ul>
            </div>
          </div>
          <p className="footer-note">BizReg Filler fills in the official forms for you to print, sign and submit. It is not a government website and does not submit anything for you.</p>
        </div>
      </footer>

      <nav className="tabbar" aria-label="Main">
        {NAV.map((n) => (
          <a key={n.section} href={href(n.to)} className={here === n.section ? 'on' : ''} aria-current={here === n.section ? 'page' : undefined}>
            <n.icon size={22} />
            <span>{n.short}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}
