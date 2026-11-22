# bizreg-filler

A local-first web app (PWA) that fills Ghana business-registration forms (ORC / Registrar General's Department) from client details, so the owner only prints, signs and submits. Forms are printed on **A4**. Nothing is submitted online and there is no backend.

Owner: Jai, a software engineer in Ghana who does business-registration field work. Treat this file as the project's memory: read it first, keep it true, and update it when the project changes.

---

## 1. Who it is for, and what that demands

The people using the finished app are **not technical**: registration agents and clients, often on a phone, often in a hurry. So:

- Plain language everywhere. No developer words (keys, mapping, JSON, schema) in anything a user sees.
- One obvious next action per screen. Large touch targets, readable text, clean and professional look, phone first.
- Technical tools (calibration, import templates, backups, print settings) live under an "Advanced" or "Settings" area, never on the first screen. Since phase 11 they are under **Settings** (calibration under its "Advanced" heading); per-form printer shift/scale sit in a closed "Printer adjustment" section of the print step.
- Since the site redesign the app is a small website for the public and for staff and agents: a home hub, Fill forms (paste), Templates, Your work, Guides and Settings. There is no "who are you" question. The goal is a registration in under five minutes: paste, glance at the summary, print.
- **Pages that show or take client details never carry third-party scripts, fonts or images, and client details never leave the device.** Fonts are bundled (`@fontsource-variable/*`), icons and illustrations are inline SVG, and official sites are plain links only.
- It must feel safe: the user can see what the app understood, correct it, and nothing is created or printed behind their back.

## 2. How the owner actually works

Clients send their details on WhatsApp as pasted text, as documents (Word, PDF, Excel), and sometimes as photos. A client's signature arrives as a photo of a signature on white paper. Sometimes a client gives only a Ghana Post digital address. The owner wants to paste or drop that material in, see what the app recognised, fix anything wrong, and print the forms. Later he may want the filled text to look handwritten.

## 3. Stack and commands

Vite 8, React 19, TypeScript 7 (strict), Zod 4, Dexie 4 (IndexedDB), pdf-lib (filling), pdfjs-dist (preview), vite-plugin-pwa (offline), exceljs (lazy-loaded), vitest 5 with fake-indexeddb.

- Needs **Node 22.13 or newer** (vite 8, vitest 5 and pdfjs-dist 6 require it). On older Node, `npm install` quietly skips rolldown's native binary and the tests cannot start.
- `npm install`, then `npm run dev` for the dev server
- `npm run typecheck`, `npm test`, `npm run build` (typecheck, production build, service worker)
- `npm run preview` to check the built app offline
- Phone-width, installability and offline check of the production build: `npx vite preview --port 4173 --strictPort`, then `node scripts/phone-check.mjs http://localhost:4173/ <screenshot folder>` (headless Edge/Chrome via the DevTools protocol, no extra library). Run it after any UI change and look at the screenshots.
- `node scripts/make-icons.mjs` re-renders the PNG app icons from `public/icon.svg`; `node scripts/gps-codes.mjs` rebuilds the digital address code table.

Typecheck and tests must pass before any task is called done.

## 4. How we got here (phases 1 to 15, all done)

The project was built in phases, delivered as text bundles and unpacked into the repo. The bundles are kept in `previous phases/` (`phase1.txt` ... `phase10.txt`); to rebuild, run `node unpack.mjs "previous phases/phase1.txt" ... "previous phases/phase10.txt"` from the project folder, in order (later files overwrite earlier ones). The blank PDFs are not in the bundles. The project has been a git repository since the commit "baseline" (2026-11-21, after phase 10 and the 26A/26C page fix); from then on, git history, `docs/PROGRESS.md` and the README are the record. Grouping of the early phases is approximate.

- **Foundations (phases 1-2):** schema (a client is a `ClientDoc` with `people[]` and a `registration`), local storage in IndexedDB with backup and restore, the offline service worker, the PDF mapping engine, and Form A for sole proprietors, with a preview and a calibration tool for nudging printed positions.
- **Company registration and data entry (phases 3-5):** Form 3 (company with shares), the client editor, readiness checks, and spreadsheet import.
- **Signatures (phase 6):** signature photos are cleaned to a transparent PNG and placed above the signing line; backups now include them.
- **Consent forms (phase 7):** Forms 26A, 26B, 26C, including per-person copies and multi-copy rendering.
- **Beneficial ownership (phase 8):** BO1 and BO2, with owners worked out from shareholding against an editable threshold.
- **Tax registration (phase 9):** the GRA TIN form, one per person without a TIN.
- **Print pack (phase 10):** print several forms in one go, in filing order, with the page range of each form.
- **Redesign and sample (phase 11):** home screen (start a client, paste placeholder, try a sample, client list with plain status), client page as four guided steps (people, business details, check before printing, print), Settings screen (backup, spreadsheet import, sample removal, Advanced → calibration). Screens are addressed by URL hash (`src/lib/route.ts`), no router library. Sample clients carry the optional `ClientDoc.sample` flag and get their own person ids (`src/db/samples.ts`). Everyday wording for readiness lives in `src/domain/plainStatus.ts` (display only; `checkReadiness` is unchanged). No mapping or printing logic changed.
- **Paste and understand (phase 12):** `#/paste` reads a pasted WhatsApp message with rules only (`src/import/message.ts`): cleans forward headers, bullets, bold marks and emojis; skips the details-request template; matches labels through one dictionary shared with the spreadsheet import (`src/import/columns.ts` spellings plus message-only labels in `src/import/labels.ts`); splits people on a repeated detail or a new forward; checks each value with the existing normalisers and schema and marks it ok / check / not valid with a reason. The review screen (`src/features/paste/PastePage.tsx`) shows every value for editing, lists lines not understood, offers optional roles, and leaves out duplicates by Ghana Card. `src/import/commitMessage.ts` creates the draft client only when the user taps "Create client". Tests: unit tests with invented values, and structure-only tests on the four real-message fixtures.
- **Documents (phase 13):** the paste screen also takes a file (picker or drop). `src/import/documents.ts` turns Word (.docx, via the small unzipper `src/import/zip.ts` using the browser's DecompressionStream, no new library), text-based PDF (pdf.js text in reading order plus filled-in form fields), Excel (.xlsx via the existing `readTable`), CSV and text files into text for `readMessage`, so the review screen is unchanged. Scanned PDFs, photos, old/unsupported formats and protected or damaged files raise `DocumentProblem` with plain advice; nothing is guessed. The pdf.js worker (`.mjs`) is now in the offline cache (`vite.config.ts`), which also fixes the calibration tool's PDF view offline.
- **Digital address help (phase 14):** `src/domain/digitalAddress.ts` suggests region and district from a Ghana Post GPS code, with a note saying how sure it is; `checkAgainstTyped` offers to fill only empty fields and describes any disagreement. Used under every address on the client page (`AddressHint` in `fields.tsx`, "Use this" fills empty boxes only), as *worth checking* warnings in `checkReadiness`, and as "check" fields in the paste reader. The code table `src/domain/digitalAddressCodes.ts` is generated by `scripts/gps-codes.mjs` from (a) the 8 Greater Accra codes on ghanapostgps.com (official) and (b) Wikipedia's "Postal codes in Ghana" table, pinned to revision 1346943312 (unverified, uncited); every entry records its source. No online lookup was built (see section 10).
- **Polish (phase 15):** every screen checked at phone width with `scripts/phone-check.mjs` (no sideways overflow, tap targets at least 44 px, text at least 12 px, except the Advanced calibration tool); fixes to checkbox labels, radio choices, person card headers and small labels. New signature editor (`SignatureControl.tsx`): take a photo or choose a picture, before/after, background-removal strength (adapting to the paper's brightness via `paperLevel`), turn, crop each edge, then save; nothing is saved until "Save signature". PNG, maskable and Apple home-screen icons (`scripts/make-icons.mjs`) added to the manifest and the offline cache. Installability and offline reload verified on the production build in headless Edge. One-page guide for users in `docs/USER-GUIDE.md`.
- **Site redesign (after phase 15):** a small website with a visual identity: warm palette (forest, clay, sun on paper and sand), Fraunces and Figtree bundled as npm font packages, inline SVG icons (`src/features/icons.tsx`) and hero illustration, light motion that respects reduced-motion. Header nav and phone tab bar (`src/features/site/Layout.tsx`). Pages: home hub (`HomePage.tsx`: hero with "Paste details or add a file" and "Get a template", recent work, how it works, which type, official links), Your work (`clients/ClientsPage.tsx`, the former home list), Templates (`templates/TemplatesPage.tsx`), Guides (`guide/GuidePage.tsx`; content only from the ORC's own pages, sources in `site/official.ts` and docs/PROGRESS.md; fees and timelines never stated). Routes in `src/lib/route.ts` (`#/clients`, `#/templates`, `#/guide[/sole|/company]`, `#/client/<id>/print`). Paste flow: after reading, a summary (`src/import/attention.ts`: "Everything looks good" or "N things to check", attention items first, then what the forms still need from the readiness check of the unsaved draft) with "See the printouts" (saves the draft and opens the print step, which builds the whole pack) and "Review or edit details" (fields, attention first). Details templates (`src/import/templates.ts`) ask for everything the forms need; `templates.test.ts` fills each with invented answers and checks the forms' readiness has no errors. The reader learned every template label (`labels.ts`, `message.ts`), and `commitMessage.ts` builds the draft in memory (`draftFromReview`) before saving. Data, saving and form logic unchanged, except two fixes found on the way: a company's `companyType` ('shares') was never set, so every company created by hand had an error nobody could fix (now set on creation and assumed in readiness for older ones), and a P.O. Box now becomes a complete postal address only with its type, town and region.

Lessons learned that matter for any future work:

- Overflowing text and misread cell geometry were fixed by rendering and checking, never by guessing coordinates.
- The TIN PDF's page box does not start at (0,0); the engine now embeds the crop box moved to the origin. Any new PDF can have the same quirk, so check it.
- Some boxes need a letter (for example "P"), not a tick; those are modelled as one-column grids.
- Signatures are keyed by person id across all clients, so person ids must be unique app-wide. The built-in samples in `src/forms/sample.ts` reuse `p1`..`p3`; `src/db/samples.ts` renames them per sample before storing.
- The 26A and 26C blanks contain the form twice (page 2 is a copy of page 1), so they set `pages: [0]` and print one page per director. Check every new blank for duplicate or instruction pages.

## 5. Where we are going (phase 16 and after)

Direction, not a script. Detailed prompts are in `docs/prompt.md`. Phases 11 to 15 are done; see section 4.

- **Owner checks still open:** real client files (phase 13), real digital addresses (phase 14), the app on a real phone and printed forms on real paper (section 10).
- **Done after phase 15:** step 2 "Business details" folds into sections (`Fold` in `src/features/ui.tsx`): closed at first on a phone (≤ 560 px), open on wider screens, each closed section showing "N needed" (`countUnder` in `plainStatus.ts`). The Advanced calibration tool remains desktop-only.
- **16. Later, only after asking the owner:** OCR for scanned photos, handwriting-style fonts.

### Future ideas: do not build yet

Noted for later; each needs the owner's go-ahead (and, where it touches the guardrails, explicit approval):

- **Template variants** for different staff or agents (their own wording, extra questions), all still read by the same reader.
- **A page of downloadable blank forms** (served from the app, alongside the links to the ORC forms page).
- **Search-friendly content:** guide pages that search engines can index (separate static pages, titles and descriptions), still with no client details on them.
- **An AI chat helper** to answer questions about registration. It must never see client details unless the owner decides otherwise (section 9: rule-based and offline by default).
- **Ads, only on public content pages** (home, guides), **never on any page that shows or takes client details** (Fill forms, Your work, client pages, Templates once filled, Settings). Ads would mean third-party scripts, so they must stay off those pages entirely.

## 6. Architecture rules (hard-won; follow them)

- **The schema is the source of truth** (`src/schema`). Drafts are deep-partial. `checkReadiness` returns errors (block printing) and warnings (advise).
- **A form is four things:** a blank PDF and a mapping JSON in `public/forms/`, a key list (`src/forms/<form>/keys.ts`), and a values builder, registered in `src/forms/registry.ts`. Coverage tests compare mapping keys to the key list, so keep them in step.
- **Per-person forms** use `FormDef.copies`; `pages` limits which pages print; `renderPack` joins several forms.
- **Mapping engine** (`src/engine`): field types `grid`, `check`, `text`, `paragraph`, `signature`. Coordinates are in points with the **origin at top-left**. Letter PDFs are fitted onto A4 and centred.
- Dates print as `DD/MM/YYYY` unless a form says otherwise. Text is uppercase block letters. Overlong values are truncated with a visible warning, never silently.
- Signatures are PNGs in IndexedDB, included in backups.
- Everything works offline.

## 7. Guardrails: things that must not change without the owner's explicit approval

These exist so that judgment calls cannot quietly rewrite the project.

1. Do not replace or restructure the existing architecture, the stack, or the schema's meaning. Extend them. Where the schema must change, make it backward compatible so saved clients still load.
2. Do not change printed positions of any existing form unless you render it and compare it against the blank PDF.
3. Do not add a backend, accounts, or network calls that the app depends on. Optional online helpers are allowed only if the app works fully without them.
4. Never delete or overwrite the owner's saved client data, signatures or backups.
5. Do not regenerate whole files or the whole project to make a change. Edit what exists; keep diffs focused.
6. Do not weaken or delete tests to make them pass.
7. Recognised or guessed values are never created silently: the user reviews them first.
8. Do not invent legal facts (thresholds, form rules, district codes). Use a source, say which, and flag anything unverified.

## 8. How to work (your judgment is welcome)

Inside the guardrails you are trusted to decide. Treat the roadmap as direction, not a script.

- If you see a better approach than the one suggested, say so briefly and proceed with the better one, unless it touches a guardrail, in which case ask.
- If something is missing or unclear, choose a sensible default, write down the assumption, and carry on. Stop and ask only for things that are costly to undo or depend on facts only the owner has (real client messages, legal thresholds, how a paper form is actually used).
- **Work through each step without waiting for approval** (owner's instruction, 2026-11-21). Do not wait for a "go" on plans, new files or large changes: build the whole step, run typecheck, tests and build, commit it, and log it in `docs/PROGRESS.md`. Stop and ask only when something touches the guardrails in section 7, needs a decision only the owner can make (real client messages, legal facts, how a paper form is used), or you hit a real problem you cannot resolve. Say briefly what you are about to do so the owner can follow along.
- Match existing code style. Add or update a test for every behaviour change.
- When delivering code outside the repo, give one TXT with each file's path followed by its code.
- When you finish a phase, update sections 4 and 5 of this file and the open assumptions below.
- **Progress log:** after every task, append a short entry to the end of `docs/PROGRESS.md` (newest last) with: the date; what you did; assumptions made; typecheck, test and build results (actual output, including failures); and anything the owner needs to check by eye (printed positions, layout, wording). Write "None" rather than leaving a heading out.

## 9. Recognising pasted or uploaded details (phases 12-13)

- Rule-based and offline by default. No AI service unless the owner agrees.
- **Private material never goes into git.** The owner's real client messages (some details partly real) are in `samples.txt` and, copied byte for byte, in `src/import/fixtures/private/`; both are git-ignored, as are backups, exports, filled PDFs, client documents and photos (see `.gitignore`). The tracked `src/import/fixtures/invented/` holds four made-up messages with the same file names and the same formats and mistakes. `fixtures.test.ts` runs the same structure checks on both sets; the private set is skipped cleanly when absent, so a fresh checkout passes. Keep both passing as the reader evolves, and never edit the private files' text. The private fixtures were committed once and **purged from git history on 2026-11-22** (never pushed). That rewrite changed every commit ID from the phase 12 commit onward, so older IDs quoted in docs/PROGRESS.md no longer exist (the 2026-11-22 entry lists old → new). Never use a detail from the messages, even as a search term in instructions; check with paths or with a script that reads `samples.txt`.
- **Fixture details are never reused.** Use the messages only to learn the formats. Never copy any name, number, address, email, place or other detail from them (or from `samples.txt`) into sample data, examples, tests, documentation or code. Always invent fresh values. Tests on the fixtures assert structure (how many people, which fields were recognised, what was flagged and why), not the values themselves.
- Reuse the existing normalisers rather than writing new ones: Ghana Card, phone and TIN in `src/schema/common.ts` (`normalizeGhanaCard`, `normalizePhone`, `normalizeTin`); dates in `src/import/parse.ts` (`parseDate`) and `src/lib/format.ts`; names in `src/lib/names.ts`. Share one alias dictionary for labels across paste, documents and spreadsheet import, starting from the spreadsheet column headers in `src/import/columns.ts`.
- Show every recognised value on a review screen with its label, let the user edit, and list lines that were not understood.

## 10. Open assumptions (flag, do not treat as settled)

- The beneficial-owner threshold defaults to 20%; the owner has not confirmed it.
- TIN form category defaults (self-employed for a sole proprietor, employee for a company) are assumptions.
- Printed positions have been verified on screen but not yet confirmed on real paper.
- Some forms and instruction pages are only partly exercised by real use.
- Phone layout has been checked in headless Edge at 390×844 with touch emulation (phase 15), not yet on a real phone. Camera capture (`capture="environment"`), installing to the home screen and the iPhone icon have not been tried on real devices.
- Signature cleaning: the "normal" setting sits just under the paper's brightness (60th-percentile brightness of the photo). Tested on drawn test images only; real signature photos with strong shadows may still need the slider or the crop.
- The everyday wording in `src/domain/plainStatus.ts` covers the fields readiness checks today; a field it does not know shows the original message rather than a guess. New readiness rules should add their field name there.
- Paste reader: "Limited by shares / guarantee" is read as a company limited by shares (the only company type the app fills); a mother's maiden name goes into "Mother's full name" marked Check; roles are never ticked automatically. All three are the owner's chosen defaults (2026-11-21).
- Paste reader: when a sole proprietor's address comes with the business details (before any personal details), it is taken as both the home and the business address, with a visible tick the user can remove. Unconfirmed whether such addresses are usually the business or the home.
- Paste reader: in a sole proprietor's message the phone, email and box number are taken as the owner's and copied to the business contact and postal address.
- The paste reader has been tested on four real messages only; new message styles will need new label spellings or template lines.
- Document reading has been tested only on files built in the tests (invented details), not on real client documents. Real Word files with text boxes, headers or unusual layouts, and PDFs whose text is drawn out of order, may read less well. A PDF counts as scanned when a page has under 15 letters of text.
- A spreadsheet in the client-template layout dropped on the paste screen is read as people of one registration (with a pointer to the spreadsheet import for one client per row).
- **Digital address codes:** only 8 Greater Accra codes are from an official source (ghanapostgps.com). The other 210 come from an uncited Wikipedia table and are UNVERIFIED; the app labels them "unofficial list, please confirm". The codes date from 2017, before many district splits, so districts may be out of date. If the owner can get Ghana Post's own full code list (the site's guide page was empty on 2026-11-21), add it to `scripts/gps-codes.mjs` as an official source and re-run it.
- **Guide content** comes only from the ORC's own pages read on 2026-11-21 (sole proprietorship page, the company limited by shares page, which describes a *public* company, the forms page and the home page). No source for a *private* company's exact requirements could be read (that ORC page now returns the home page) and the government pamphlets on data.gov.gh refused the connection; the guide says so. Fees and waiting times are deliberately not stated (sources disagree). Re-check the guide against orc.gov.gh from time to time.
- **Templates:** roles in a pasted template are pre-ticked from each person's own "Role:" answer (an explicit answer, not a guess); messages without that line still tick nothing (owner's earlier default). The template asks for the presenter's name and TIN so the agent can fill them in; untested with real clients.
- **Online town lookup: not built.** Ghana Post GPS has no open public API; unofficial lookups would send clients' digital addresses to a third party, against "nothing is submitted online". Building one needs the owner's decision (which service, and whether sending addresses out is acceptable).

## 11. Forms in `public/forms/`

`form-a`, `form-3`, `form-26a`, `form-26b`, `form-26c`, `bo1`, `bo2`, `tin`, each as `<id>.pdf` plus `<id>.mapping.json`. Known limits: Form 3 holds two directors and two subscribers.
