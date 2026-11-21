import type { ReactNode } from 'react';
import type { GuideTopic } from '../../lib/route';
import { href } from '../../lib/route';
import { IconArrowRight, IconBuilding, IconExternal, IconPaste, IconPerson, IconTemplate } from '../icons';
import { OFFICIAL, type OfficialKey } from '../site/official';

/**
 * Plain-language guides. Every statement about the official process comes from the Office of the Registrar of
 * Companies' own pages (read 2026-11-21, listed in docs/PROGRESS.md) and says so; fees and timelines are never
 * stated (sources disagree), only linked. Statements about which forms this app fills are facts about the app.
 */
const CHECKED = '21 November 2026';

const Ext = ({ k, children }: { k: OfficialKey; children?: ReactNode }) => (
  <a href={OFFICIAL[k].url} target="_blank" rel="noopener noreferrer">{children ?? OFFICIAL[k].label} <IconExternal size={15} /></a>
);

function Source({ keys }: { keys: OfficialKey[] }) {
  return (
    <aside className="source">
      <strong>Source:</strong> {keys.map((k, i) => <span key={k}>{i ? '; ' : ''}<Ext k={k} /></span>)}. Checked on {CHECKED}. If anything differs, the official page is right.
    </aside>
  );
}

function GuideNav({ topic }: { topic: GuideTopic }) {
  const items: [GuideTopic, string][] = [['start', 'How it works'], ['sole', 'Sole proprietor'], ['company', 'Company']];
  return (
    <nav className="pill-nav" aria-label="Guides">
      {items.map(([t, l]) => <a key={t} href={href({ page: 'guide', topic: t })} className={t === topic ? 'on' : ''} aria-current={t === topic ? 'page' : undefined}>{l}</a>)}
    </nav>
  );
}

function NoFees() {
  return (
    <p className="callout">
      <strong>Fees and waiting times</strong> are not listed here, because they change. Check the current amounts with the <Ext k="orcHome">Office of the Registrar of Companies</Ext> before you go.
    </p>
  );
}

function UseTheApp({ kind }: { kind: 'sole' | 'company' }) {
  return (
    <section className="guide-section app-help">
      <h2>Let the app do the form-filling</h2>
      <ol className="mini-steps">
        <li><IconTemplate size={20} /> <span><a href={href({ page: 'templates' })}>Get the {kind === 'sole' ? 'sole proprietor' : 'company'} template</a> and send it to your client.</span></li>
        <li><IconPaste size={20} /> <span><a href={href({ page: 'paste' })}>Paste</a> what they send back. The app shows anything that needs a second look.</span></li>
        <li><IconArrowRight size={20} /> <span>Print the forms on A4, sign them, and take them to the Registrar's office.</span></li>
      </ol>
    </section>
  );
}

export function GuidePage({ topic }: { topic: GuideTopic }) {
  return (
    <article className="stack guide">
      <GuideNav topic={topic} />
      {topic === 'sole' ? <SoleGuide /> : topic === 'company' ? <CompanyGuide /> : <StartGuide />}
    </article>
  );
}

function StartGuide() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Guide</p>
        <h1>How registration works</h1>
        <p className="lead">Businesses in Ghana are registered with the Office of the Registrar of Companies (ORC). Here is the general shape of it, in plain words.</p>
      </header>

      <section className="guide-section">
        <h2>The usual steps</h2>
        <p>For both a sole proprietorship and a company, the ORC's pages describe the same pattern:</p>
        <ol className="numbered">
          <li><strong>Check the name.</strong> First search whether the business name you want is available.</li>
          <li><strong>Fill in the forms.</strong> The official forms can be downloaded from the <Ext k="orcForms">ORC forms page</Ext>. This app fills them in for you.</li>
          <li><strong>Hand them in.</strong> Submit the completed, signed forms at the registration counter for checking.</li>
          <li><strong>Pay the fee</strong> at the in-house bank.</li>
          <li><strong>Collect your documents.</strong> The Registrar examines and approves the application and issues the certificate and certified copies.</li>
        </ol>
        <p>Afterwards, a business name is renewed every year, and a company files annual returns.</p>
        <NoFees />
        <Source keys={['orcSole', 'orcCompanyShares', 'orcForms']} />
      </section>

      <section className="guide-section">
        <h2>Which type is right?</h2>
        <div className="type-cards">
          <a className="type-card" href={href({ page: 'guide', topic: 'sole' })}>
            <span className="type-ico sole"><IconPerson size={26} /></span>
            <h3>Sole proprietor</h3>
            <p>One person owns the business and takes all the decisions. The ORC also calls it a business name, or a "one-man business".</p>
            <span className="more">Sole proprietor guide <IconArrowRight size={18} /></span>
          </a>
          <a className="type-card" href={href({ page: 'guide', topic: 'company' })}>
            <span className="type-ico company"><IconBuilding size={26} /></span>
            <h3>Company limited by shares</h3>
            <p>A company with shareholders, directors and a company secretary.</p>
            <span className="more">Company guide <IconArrowRight size={18} /></span>
          </a>
        </div>
        <p>Choosing between them is an important decision. If you are unsure, ask the ORC or a professional adviser; this app does not give that advice.</p>
        <p>The ORC also registers other types, which this app does not fill:</p>
        <ul className="link-list">
          {(['orcGuarantee', 'orcPartnership', 'orcUnlimited', 'orcSubsidiary', 'orcExternal', 'orcProfessional'] as const).map((k) => <li key={k}><Ext k={k} /></li>)}
        </ul>
      </section>

      <section className="guide-section">
        <h2>Where to find the official forms and office</h2>
        <ul className="link-list">
          <li><Ext k="orcForms" /></li>
          <li><Ext k="orcHome" /></li>
          <li><Ext k="rgd" /> (the ORC's office is inside its premises in Accra)</li>
        </ul>
        <Source keys={['orcHome', 'orcForms']} />
      </section>
    </>
  );
}

function SoleGuide() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Guide · Sole proprietor</p>
        <h1>Registering a sole proprietorship</h1>
        <p className="lead">Also called registering a business name. It is for one person running a business on their own.</p>
      </header>

      <section className="guide-section">
        <h2>What it is</h2>
        <p>The ORC describes a business name, also known as a sole proprietorship, as a "one-man business" registered by one person who takes all business decisions. That person keeps the profits and bears the losses alone.</p>
        <Source keys={['orcSole']} />
      </section>

      <section className="guide-section">
        <h2>The steps, as the ORC describes them</h2>
        <ol className="numbered">
          <li>Search whether the business name is available.</li>
          <li>Get <strong>Form A</strong>, from the in-house bank or as a download.</li>
          <li>Submit the completed and signed Form A at the Business Names Registration Counter.</li>
          <li>Pay the processing fee at the in-house bank. A faster VIP service is also offered.</li>
          <li>The Registrar issues a <strong>Certificate of Registration</strong> and a certified true copy of Form A.</li>
          <li>Renew the registered name <strong>every year</strong>.</li>
        </ol>
        <NoFees />
        <Source keys={['orcSole', 'orcForms']} />
      </section>

      <section className="guide-section">
        <h2>What the form asks for</h2>
        <p>This is what this app fills in on Form A, so it is what to collect from your client:</p>
        <ul className="checklist">
          <li>The owner's full name as on the Ghana Card, title, gender, date and place of birth, nationality and occupation</li>
          <li>Ghana Card number, TIN, phone number and email</li>
          <li>Home address with digital address</li>
          <li>Business name, activities, sectors, start date, address and ownership of the premises</li>
          <li>Expected yearly revenue and number of employees, and the business operating permit choice</li>
          <li>The owner's signature</li>
        </ul>
        <p>If the owner has no TIN, the app also fills the GRA individual TIN form, which asks a few more things (marital status, place of birth details and Ghana Card dates). The <a href={href({ page: 'templates' })}>sole proprietor template</a> asks for all of it.</p>
      </section>

      <UseTheApp kind="sole" />
    </>
  );
}

function CompanyGuide() {
  return (
    <>
      <header className="page-head">
        <p className="eyebrow">Guide · Company</p>
        <h1>Registering a company limited by shares</h1>
        <p className="lead">For a business owned by shareholders and run by directors, with a company secretary.</p>
      </header>

      <section className="guide-section">
        <h2>What the ORC asks for</h2>
        <p>The ORC's page on incorporating a company limited by shares lists:</p>
        <ul className="checklist">
          <li>A name availability check</li>
          <li>The company registration form</li>
          <li>A consent letter from the auditor, a chartered accountant licensed with the Institute of Chartered Accountants Ghana</li>
          <li>A minimum of two directors, each with a statutory declaration and consent</li>
          <li>The secretary's consent</li>
          <li>Stated capital information: the company's share structure and ownership</li>
          <li>Beneficial ownership information: who ultimately owns or controls the company</li>
        </ul>
        <p>The completed forms are submitted at the Company Registration Counter. The Registrar then issues the Certificate of Incorporation and certified copies. A company files annual returns afterwards.</p>
        <p className="callout">The ORC page we read describes a <strong>public</strong> company limited by shares (Form 3C). This app fills the forms for a <strong>private</strong> company limited by shares: the ORC's forms page offers these as the "Private Limited Company" pack, including Form 3. Check the exact list for a private company with the ORC.</p>
        <NoFees />
        <Source keys={['orcCompanyShares', 'orcForms']} />
      </section>

      <section className="guide-section">
        <h2>The forms this app fills</h2>
        <ul className="checklist">
          <li><strong>Form 3</strong>: the company's details, directors, secretary, shareholders, shares and auditor</li>
          <li><strong>Form 26A</strong>: consent to act as a director, one per director</li>
          <li><strong>Form 26B</strong>: consent to act as secretary</li>
          <li><strong>Form 26C</strong>: statutory declaration, one per director</li>
          <li><strong>BO1</strong> and <strong>BO2</strong>: beneficial ownership, for the company and for each beneficial owner</li>
          <li>The <strong>GRA individual TIN form</strong> for anyone without a TIN</li>
        </ul>
        <p>All of these are on the <Ext k="orcForms">ORC forms page</Ext> too, if you want to see the blank versions.</p>
      </section>

      <section className="guide-section">
        <h2>What to collect</h2>
        <ul className="checklist">
          <li>The company name, activities, sectors, address, contact details and constitution choice</li>
          <li>Total shares and stated capital, and how many shares each shareholder takes and pays for</li>
          <li>For every person: full name as on the Ghana Card, date and place of birth, Ghana Card, TIN, phone, email and home address</li>
          <li>For directors: work address and any other directorships</li>
          <li>For the secretary: their qualification</li>
          <li>The auditor's firm name, phone and address</li>
          <li>Everyone's signature</li>
        </ul>
        <p>The <a href={href({ page: 'templates' })}>company template</a> asks for all of it, person by person.</p>
      </section>

      <UseTheApp kind="company" />
    </>
  );
}
