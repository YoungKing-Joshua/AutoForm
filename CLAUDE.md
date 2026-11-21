# bizreg-filler

A local-first web app (PWA) that fills Ghana business-registration forms (ORC / Registrar General's Department) from client details, so the owner only prints, signs and submits. Forms are printed on **A4**. Nothing is submitted online and there is no backend.

Owner: Jai, a software engineer in Ghana who does business-registration field work. Treat this file as the project's memory: read it first, keep it true, and update it when the project changes.

---

## 1. Who it is for, and what that demands

The people using the finished app are **not technical**: registration agents and clients, often on a phone, often in a hurry. So:

- Plain language everywhere. No developer words (keys, mapping, JSON, schema) in anything a user sees.
- One obvious next action per screen. Large touch targets, readable text, clean and professional look, phone first.
- Technical tools (calibration, import templates, backups, print settings) live under an "Advanced" or "Settings" area, never on the first screen. Since phase 11 they are under **Settings** (calibration under its "Advanced" heading); per-form printer shift/scale sit in a closed "Printer adjustment" section of the print step.
- It must feel safe: the user can see what the app understood, correct it, and nothing is created or printed behind their back.

## 2. How the owner actually works

Clients send their details on WhatsApp as pasted text, as documents (Word, PDF, Excel), and sometimes as photos. A client's signature arrives as a photo of a signature on white paper. Sometimes a client gives only a Ghana Post digital address. The owner wants to paste or drop that material in, see what the app recognised, fix anything wrong, and print the forms. Later he may want the filled text to look handwritten.

## 3. Stack and commands

Vite 8, React 19, TypeScript 7 (strict), Zod 4, Dexie 4 (IndexedDB), pdf-lib (filling), pdfjs-dist (preview), vite-plugin-pwa (offline), exceljs (lazy-loaded), vitest 5 with fake-indexeddb.

- Needs **Node 22.13 or newer** (vite 8, vitest 5 and pdfjs-dist 6 require it). On older Node, `npm install` quietly skips rolldown's native binary and the tests cannot start.
- `npm install`, then `npm run dev` for the dev server
- `npm run typecheck`, `npm test`, `npm run build` (typecheck, production build, service worker)
- `npm run preview` to check the built app offline

Typecheck and tests must pass before any task is called done.

## 4. How we got here (phases 1 to 11, all done)

The project was built in phases, delivered as text bundles and unpacked into the repo. The bundles are kept in `previous phases/` (`phase1.txt` ... `phase10.txt`); to rebuild, run `node unpack.mjs "previous phases/phase1.txt" ... "previous phases/phase10.txt"` from the project folder, in order (later files overwrite earlier ones). The blank PDFs are not in the bundles. The project has been a git repository since the commit "baseline" (2026-11-21, after phase 10 and the 26A/26C page fix); from then on, git history, `docs/PROGRESS.md` and the README are the record. Grouping of the early phases is approximate.

- **Foundations (phases 1-2):** schema (a client is a `ClientDoc` with `people[]` and a `registration`), local storage in IndexedDB with backup and restore, the offline service worker, the PDF mapping engine, and Form A for sole proprietors, with a preview and a calibration tool for nudging printed positions.
- **Company registration and data entry (phases 3-5):** Form 3 (company with shares), the client editor, readiness checks, and spreadsheet import.
- **Signatures (phase 6):** signature photos are cleaned to a transparent PNG and placed above the signing line; backups now include them.
- **Consent forms (phase 7):** Forms 26A, 26B, 26C, including per-person copies and multi-copy rendering.
- **Beneficial ownership (phase 8):** BO1 and BO2, with owners worked out from shareholding against an editable threshold.
- **Tax registration (phase 9):** the GRA TIN form, one per person without a TIN.
- **Print pack (phase 10):** print several forms in one go, in filing order, with the page range of each form.
- **Redesign and sample (phase 11):** home screen (start a client, paste placeholder, try a sample, client list with plain status), client page as four guided steps (people, business details, check before printing, print), Settings screen (backup, spreadsheet import, sample removal, Advanced → calibration). Screens are addressed by URL hash (`src/lib/route.ts`), no router library. Sample clients carry the optional `ClientDoc.sample` flag and get their own person ids (`src/db/samples.ts`). Everyday wording for readiness lives in `src/domain/plainStatus.ts` (display only; `checkReadiness` is unchanged). No mapping or printing logic changed.

Lessons learned that matter for any future work:

- Overflowing text and misread cell geometry were fixed by rendering and checking, never by guessing coordinates.
- The TIN PDF's page box does not start at (0,0); the engine now embeds the crop box moved to the origin. Any new PDF can have the same quirk, so check it.
- Some boxes need a letter (for example "P"), not a tick; those are modelled as one-column grids.
- Signatures are keyed by person id across all clients, so person ids must be unique app-wide. The built-in samples in `src/forms/sample.ts` reuse `p1`..`p3`; `src/db/samples.ts` renames them per sample before storing.
- The 26A and 26C blanks contain the form twice (page 2 is a copy of page 1), so they set `pages: [0]` and print one page per director. Check every new blank for duplicate or instruction pages.

## 5. Where we are going (phases 12 to 16)

Direction, not a script. Detailed prompts are in `docs/prompt.md`. Phase 11 (redesign and sample) is done; see section 4.

- **12. Paste and understand:** the home screen already has a greyed-out "Paste details from WhatsApp" button to switch on; paste a WhatsApp message, the app recognises the details, shows them for review and correction, then creates the client.
- **13. Documents:** the same reader for Word, text-based PDF, text and Excel files.
- **14. Digital address help:** suggest region and district from a Ghana Post GPS code; an optional online lookup for town, which must fail gracefully.
- **15. Polish:** phone testing, signature capture flow (photo, background removal, adjust), installability, a short plain-language user guide.
- **16. Later, only after asking the owner:** OCR for scanned photos, handwriting-style fonts.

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
- Start each phase with a short plan and wait for the owner's go. Large changes and new files need a go-ahead; small fixes to existing files do not.
- Match existing code style. Add or update a test for every behaviour change.
- When delivering code outside the repo, give one TXT with each file's path followed by its code.
- When you finish a phase, update sections 4 and 5 of this file and the open assumptions below.
- **Progress log:** after every task, append a short entry to the end of `docs/PROGRESS.md` (newest last) with: the date; what you did; assumptions made; typecheck, test and build results (actual output, including failures); and anything the owner needs to check by eye (printed positions, layout, wording). Write "None" rather than leaving a heading out.

## 9. Recognising pasted or uploaded details (phases 12-13)

- Rule-based and offline by default. No AI service unless the owner agrees.
- Real client messages, anonymised, go in `src/import/fixtures/` as test fixtures (the folder does not exist yet). Ask the owner for two or three before building the reader, and keep them passing as it evolves.
- Reuse the existing normalisers rather than writing new ones: Ghana Card, phone and TIN in `src/schema/common.ts` (`normalizeGhanaCard`, `normalizePhone`, `normalizeTin`); dates in `src/import/parse.ts` (`parseDate`) and `src/lib/format.ts`; names in `src/lib/names.ts`. Share one alias dictionary for labels across paste, documents and spreadsheet import, starting from the spreadsheet column headers in `src/import/columns.ts`.
- Show every recognised value on a review screen with its label, let the user edit, and list lines that were not understood.

## 10. Open assumptions (flag, do not treat as settled)

- The beneficial-owner threshold defaults to 20%; the owner has not confirmed it.
- TIN form category defaults (self-employed for a sole proprietor, employee for a company) are assumptions.
- Printed positions have been verified on screen but not yet confirmed on real paper.
- Some forms and instruction pages are only partly exercised by real use.
- Phase 11 layout has been built for phone width but not yet tried on a real phone (phase 15 does that).
- The everyday wording in `src/domain/plainStatus.ts` covers the fields readiness checks today; a field it does not know shows the original message rather than a guess. New readiness rules should add their field name there.

## 11. Forms in `public/forms/`

`form-a`, `form-3`, `form-26a`, `form-26b`, `form-26c`, `bo1`, `bo2`, `tin`, each as `<id>.pdf` plus `<id>.mapping.json`. Known limits: Form 3 holds two directors and two subscribers.
