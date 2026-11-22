# Progress log

One entry per task, newest last. Each entry: date, what was done, assumptions, typecheck/test/build results, and what the owner should check by eye. See CLAUDE.md section 8.

---

## 2026-11-20 to 2026-11-21: setup and fixes before the log existed (written afterwards)

**Done**
- Unpacked phases 1-10 (111 files) and installed dependencies.
- Switched Node to 22.21.1 (nvm); Node 20.18 made npm skip rolldown's native binary, so tests could not start. The nvm installs 22.22.2 and 22.14.0 are broken (no `node.exe`) and were left untouched.
- Renamed `public/forms/Form A.pdf` to `form-a.pdf` and `Form 3.pdf` to `form-3.pdf`; the owner added `form-26b.pdf`.
- Forms 26A and 26C: set `pages: [0]` because each blank holds the form twice; one page per director now prints.
- Rendered a sample company pack (26 pages: Form 3, 26A ×2, 26B, 26C ×2, BO1, BO2 ×2 owners, TIN).
- Corrected CLAUDE.md where it did not match the repo.

**Assumptions**
- Page 2 of the 26A and 26C blanks is a duplicate of page 1 (same text and drawing operations), so leaving it out loses nothing.

**Results**
- Typecheck: pass. Tests: 171/171 pass. Build: pass (warning: chunks over 500 kB).

**Check by eye**
- The sample pack's alignment was not checked visually (no PDF-to-image tool on this machine), so check the printed positions, especially the new Form 26B blank.
- Form 3: five emails and subscriber 2's address in the sample client were too long for their boxes and were cut off, with warnings.

---

## 2026-11-21: git repository and progress log

**Done**
- Created a git repository (branch `main`) and committed the existing project as "baseline" (`1ac915f`, 136 files). The existing `.gitignore` already ignores `node_modules`, `dist`, `dev-dist` and `*.local`; no change was needed.
- Added the progress-log rule to CLAUDE.md section 8 and updated section 4 now that the project is under git.
- Created this file.

**Assumptions**
- The blank PDFs, the phase bundles in `previous phases/`, `setup-kit.txt` and `fix-26a-26c-pages.txt` belong in the repository, so they are in the baseline commit.
- The CLAUDE.md change and this file are left uncommitted, so the owner can review them first.

**Results**
- Typecheck: pass. Tests: 171/171 pass (20 files). Build: pass (warning: chunks over 500 kB).

**Check by eye**
- None (no app code or printed output changed).

---

## 2026-11-21: committed the progress-log changes

**Done**
- At the owner's request, committed the CLAUDE.md update (progress-log rule, git note in section 4) and this file.

**Assumptions**
- None.

**Results**
- No code changed since the previous entry (typecheck, 171/171 tests and build passed there).

**Check by eye**
- None.

---

## 2026-11-21: phase 11, redesign and sample client

**Done**
- New home screen (`src/features/home/HomePage.tsx`): Start a new client (name, then "A company" / "A sole proprietor"), a greyed-out "Paste details from WhatsApp, coming soon", Try a sample client, then the client list with a plain status ("Ready to print", "N things still needed", "Just started", "Printed, waiting to be filed", "Filed"), a Sample badge, search once there are more than 5 clients, and a backup reminder that links to Settings.
- Sample clients (`src/db/samples.ts`): adds the existing sample company and sole proprietor, marked with a new optional `ClientDoc.sample` flag, and opens the company. Already-present samples are opened, never duplicated or overwritten. "Remove sample clients" deletes only samples and their signatures. Each sample's people get their own ids, because signatures are stored per person id and both samples used `p1`.
- Client page (`ClientPage.tsx`) as four steps: 1 People involved, 2 Business details, 3 Check before printing, 4 Print, each with a "Done" or "N needed" marker. Step 3 lists what is still needed in everyday words, grouped by person (e.g. "Date of birth is missing"), with "worth checking" items folded away. Delete moved under "More" at the bottom.
- Everyday wording (`src/domain/plainStatus.ts`) is display-only; `checkReadiness` is unchanged.
- Settings screen (`src/features/settings/SettingsPage.tsx`): backup and restore, spreadsheet import, sample removal, and Advanced → Calibrate forms. The top tabs are gone. Screens have hash addresses (`src/lib/route.ts`) so the phone's back button works.
- Print step: the duplicate readiness list was removed (step 3 shows it). Paper, output, shift, scale and the alignment sheet are folded into "Printer adjustment". Print warnings name the printed field instead of its internal key. The rendering and printing calls are unchanged; no mapping, form definition or engine file changed.
- Styling: 16 px text, 44 px minimum touch targets, big action buttons, status pills, numbered steps, single column on phones.
- `src/import/import.test.ts`: the spreadsheet-template test now has a 20 s time limit instead of the default 5 s. It took 5.0–5.5 s in the larger suite (loading exceljs cold) and timed out three runs in a row; it passes in about 4.7 s alone. What it checks is unchanged.
- Tests added: `src/db/samples.test.ts` (5), `src/domain/plainStatus.test.ts` (10), `src/lib/route.test.ts` (2).
- Updated the README (daily use, layout) and CLAUDE.md sections 1, 4, 5 and 10.

**Assumptions**
- "Paste details" is shown now as a disabled button so the home layout does not change in phase 12.
- Sample clients live in the normal client list (marked "Sample") rather than in a separate demo mode.
- A client's "N things still needed" counts readiness errors only; warnings are shown as "worth checking" on the client page.
- The backup reminder ignores sample clients (it only appears once there is at least one real client).

**Results**
- Typecheck: pass.
- Tests: 188/188 pass (23 files), after the time-limit change above. Before it: 187/188, with the template test timing out at 5,013–5,542 ms.
- Build: pass (warning: chunks over 500 kB, as before).

**Check by eye**
- The whole new layout at phone width: home, new-client choice, client steps, Settings. I could not open a browser from this session, so I have not seen it rendered.
- That checkboxes (signatures, forms in the pack) and the calibration tool's field list still look right after the touch-target change.
- The everyday wording in step 3 for a half-filled client, e.g. a new company with one person added.

---

## 2026-11-21: committed phase 11

**Done**
- At the owner's request, committed the phase 11 changes listed in the previous entry.

**Assumptions**
- None.

**Results**
- No code changed since the previous entry (typecheck, 188/188 tests and build passed there).

**Check by eye**
- Still open from phase 11: the new layout at phone width, checkboxes and the calibration list, and the step 3 wording.

---

## 2026-11-21: phase 12 preparation, client-message fixtures

**Done**
- Copied the owner's `samples.txt` (client messages, details altered) byte for byte into four fixtures in `src/import/fixtures/`: `sole-labelled-form.txt`, `company-three-people-forwarded.txt`, `company-person-dash-bullets.txt` and `company-person-spaced-bullets.txt`. A script checked that each one is an exact copy of its part of the original (Windows line endings kept).
- `.gitignore`: added `samples.txt`. New `.gitattributes`: git leaves the fixtures' bytes and line endings alone.
- CLAUDE.md section 9: the fixtures rule. Details from the messages are never reused in sample data, examples, tests, documentation or code; tests on fixtures assert structure, not values.
- Wrote the phase 12 plan (not started; waiting for the owner's go).

**Assumptions**
- The paste holds four separate messages (one sole-proprietor form, and three forwards of the company template, the first with three people), so it became four fixtures.
- The fixtures are committed to git (CLAUDE.md section 9 asks for them in the repo); only `samples.txt` is ignored.

**Results**
- Typecheck, tests and build not run: no code changed (text fixtures, ignore/attribute files and CLAUDE.md only).

**Check by eye**
- None.

---

## 2026-11-21: phase 12, paste and understand

**Done**
- CLAUDE.md section 8: at the owner's instruction, steps are now built, checked, committed and logged without waiting for plan approval; stop only for guardrails, owner-only decisions or unresolvable problems.
- Reader `src/import/message.ts` (rules only, offline):
  - Cleans WhatsApp forward headers (desktop and phone formats), bullets, *bold*/_italic_ marks, emojis, invisible characters and curly quotes.
  - Skips the details-request template's headings and instructions and counts them.
  - Reads the registration type from headings like "Sole proprietorship…" or "Limited by shares / guarantee…"; otherwise it guesses from the number of people and says so.
  - Matches labels however they are spelt or punctuated, including no separator at all and bracketed explanations. A label with no value takes the next line, marked Check.
  - Starts a new person on a repeated detail or a new forward. Merges business details repeated across messages and flags disagreements.
  - Checks each value with the existing normalisers and schema (`normalizeGhanaCard`, `normalizePhone`, `normalizeTin`, `normalizeDigitalAddress`, `parseDate`, `parseRegion`, `splitFullName`): ok / check / not valid, each with a reason.
  - Drops "None" answers, takes remarks in brackets out of values (and says so), splits two phone numbers on one line, and pulls a digital address out of a longer text (marked Check). Lists every line it could not place.
- Shared label dictionary: added message spellings to the spreadsheet columns in `src/import/columns.ts`; message-only labels (first/middle/last name, business activities, ownership, part rented, revenue, employees, mother's maiden name) are in the new `src/import/labels.ts`. The spreadsheet import uses the wider list too. Its existing tests pass unchanged.
- `src/import/commitMessage.ts`: builds the review state and creates the draft client only on "Create client".
  - Sole proprietor: proprietor, business name, activities, ownership, part rented, revenue, employees, contact and postal box from the person; home address as the business address when ticked.
  - Company: company name with "Ltd"/"Limited" split into the ending tick, business digital address, and roles only where ticked.
  - Values still wrong are saved as typed so the client page flags them. People whose Ghana Card is already in the app or repeated in the paste are left out by default, with the reason shown.
- Review screen `src/features/paste/PastePage.tsx` (`#/paste`, the home button is now on):
  - Paste box; a summary of what was found and how much to check; the registration type with its reason and a switch.
  - Business and per-person fields, each editable with a ✓ / Check / Not valid badge and reason that update as you type.
  - "Leave out" per person, optional role ticks for companies with a Form 3 limit warning, "Not understood" lines, and a count of skipped template lines.
  - Create client / Start again.
- `parse.ts`: `parseGender` and `parseTitle` are now exported, for reuse.
- Tests added:
  - `src/import/message.test.ts` (30), with invented values only;
  - `src/import/fixtures.test.ts` (14), structure only on the four real messages, including creating a client from each;
  - `src/import/commitMessage.test.ts` (11);
  - two route cases.
- Checked that no name, number, place or address from the real messages appears anywhere outside `src/import/fixtures/` (search of all tracked files, apart from the old phase bundles and the PDFs).
- README (paste section, layout) and CLAUDE.md sections 4, 5 and 10 updated.

**Assumptions**
- The owner's three defaults: "Limited by shares / guarantee" is a company with shares; a mother's maiden name goes into "Mother's full name" marked Check; roles are never ticked automatically.
- A sole proprietor's address that comes with the business details is taken as the business address too (a visible tick, on by default in that case only).
- In a sole proprietor's message the phone, email and box number belong to the owner and are copied to the business contact and postal address.
- A person whose Ghana Card is already saved is left out by default, as in the spreadsheet import.

**Results**
- Typecheck: pass.
- Tests: 243/243 pass (26 files): the 242 from the first full run plus the end-to-end fixture test added after it, which passed in its own run. All the new tests passed on their first run, except one wrong expectation in my own new test (a 9-digit phone case), which I rewrote before running.
- Build: pass (warning: chunks over 500 kB, as before).

**Check by eye**
- The review screen at phone width: badges, reasons, the sticky "Create client" bar, the role ticks.
- Paste each of your real messages and check that the flagged items and reasons make sense to you, especially the business digital addresses marked Not valid and the names marked "check the order".
- Whether the sole-proprietor address in your form is normally the business address (the tick defaults to on in that case).

---

## 2026-11-21: phase 13, documents

**Done**
- `src/import/documents.ts`: `extractText` turns a client's file into text for the paste reader, so a file gives the same review screen as a pasted message.
  - **Word (.docx):** paragraphs become lines, table rows become "label, tab, value" lines (each cell kept on one line), and tabs and line breaks are kept. Deleted tracked changes and field codes are dropped, and XML entities are decoded.
  - **PDF:** pdf.js text items are grouped into lines top to bottom; a wide gap becomes a tab. Filled-in form fields are added as "Field: value".
  - **Excel (.xlsx), via the existing `readTable`, and CSV** (quotes, commas inside quotes, semicolon files): a template-shaped sheet becomes "Heading: value" blocks per row; a label/value sheet becomes one line per row.
  - **Text:** UTF-8 with or without BOM, and UTF-16 with BOM.
- **Honest refusals (`DocumentProblem`, with plain advice):**
  - a PDF with no readable text (scan or photo);
  - photos;
  - old .doc/.xls and .odt/.rtf/.pages files;
  - password-protected or damaged files, empty files, files over 20 MB, and unknown binary files.
  - A PDF where only some pages are scanned is read, and the scanned pages are named.
- `src/import/zip.ts`: a minimal ZIP reader (stored and deflated entries) using the browser's own `DecompressionStream`, so no new library.
- Paste screen: a "Choose a file…" button and a drop zone (the whole page). A readable file's text fills the box and is read straight away; the review screen says which file it came from and shows any notes. A problem file shows its message instead. The home button now reads "Paste details or add a file".
- `vite.config.ts`: `.mjs` added to the offline cache list. The pdf.js worker had never been cached, so PDFs could not be read offline, and the calibration tool's PDF view had the same old problem. Checked in the build: the worker is now in `dist/sw.js`.
- Tests: `src/import/documents.test.ts` (20). They build real files in memory with invented details: Word files (stored and deflated), PDFs made with pdf-lib (text, image-only scan, mixed, filled-in form field, damaged), an Excel workbook, CSV and text. They read them end to end through `readMessage`, and check every refusal message.
- README (files section, layout) and CLAUDE.md sections 4, 5 and 10 updated. Searched the new files for any detail from the real messages: none.

**Assumptions**
- A PDF page with fewer than 15 letters of text counts as scanned.
- A spreadsheet in the client-template layout dropped here is read as the people of one registration, with a note pointing to the spreadsheet import for one client per row.
- Reading `.docx` only needs `word/document.xml`; text in headers, footers, text boxes and comments is not read.

**Results**
- Typecheck: pass.
- Tests: 263/263 pass (27 files). First run of the new file: 18/20. The two failures were a real bug: each Word table cell's own paragraph split "label | value" onto two lines. That is fixed (cells joined first), and all 20 now pass. Also removed a pdf.js option the test's types did not know.
- Build: pass (warning: chunks over 500 kB as before, plus two harmless notes that `pdfRender.ts` and `xlsx.ts` are also loaded statically elsewhere, so the dynamic imports in `documents.ts` don't split them out).

**Check by eye**
- Drop or choose a real Word, PDF and Excel file from a client and see whether the details land in the right fields. Nothing real was available to test with.
- The paste screen with the new file button, drop highlight and problem message, at phone width.
- Offline: after `npm run build` and `npm run preview`, load the app once, go offline, and read a PDF.

---

## 2026-11-21: open check carried over from phase 13

**Done**
- Recorded at the owner's request: phase 13 (reading Word, PDF, Excel, CSV and text files) **still needs a check by the owner with real client files**. It has only been tested on files built in the tests with invented details. Until then, treat document reading as unproven on real files, especially Word files with text boxes, headers or unusual layouts, and PDFs whose text may come out of order.

**Assumptions**
- None.

**Results**
- No code changed (typecheck, 263/263 tests and build passed in the phase 13 entry).

**Check by eye**
- Open: drop real client Word, PDF and Excel files on the paste screen and confirm the details land in the right fields.

---

## 2026-11-21: phase 14, digital address help

**Done**
- **Sources researched (guardrail 8):**
  - **ghanapostgps.com (official).** It confirms the format (first letter = region, second = district). Its Region/District Code Guide lists only 8 Greater Accra codes (GA, GB, GC, GD, GE, GS, GX, GY); the full guide page `/regions-and-district-codes/` was empty when read.
  - **Wikipedia, "Postal codes in Ghana"** (revision 1346943312): a table of about 210 codes using the 16 regions, with no source cited for it.
  - **A Parcelforce (Royal Mail) 2019 Ghana postcode PDF,** tried as a cross-check: blocked (HTTP 403).
- `scripts/gps-codes.mjs`: downloads that exact Wikipedia revision, parses the table by script (not retyped), adds the 8 official codes, and writes `src/domain/digitalAddressCodes.ts`. That gives 218 codes, each marked `official` or `wikipedia`. The code shared by two rows (A4/A9) became two entries. GY (Ada East) is from the official site only.
- `src/domain/digitalAddress.ts`:
  - **Suggestion:** region and district from a code, with a note saying how sure it is ("official Ghana Post GPS code guide" or "unofficial list, please confirm", always "check the district").
  - **Region letter only:** used when the code isn't listed. For letters split in 2018 (B, N, V, W) it offers the possible regions and picks none.
  - **Comparison with what was typed:** offers to fill only empty fields and describes a disagreement. Short district names match full ones ("Kumasi" matches "Kumasi Metropolitan District").
- **Client page:** `AddressHint` under every address (home, workplace, business, principal place, auditor). It shows the suggestion and source; "Use this" fills only empty region/district boxes; a disagreement is pointed out and nothing is changed.
- **`checkReadiness`:** a new *warning* (never an error) when an address's region or district disagrees with its digital address.
- **Paste reader:** a person with a digital address but no region or district gets both added as "Check" fields with the reason. A region given in the message that disagrees is kept and marked "Check".
- **Online town lookup: not built** (the phase calls it optional). Ghana Post GPS has no open public API, and unofficial lookups would send clients' addresses to a third party. Recorded in CLAUDE.md section 10 as the owner's decision.
- **Tests:**
  - `src/domain/digitalAddress.test.ts` (9): table sanity, official codes, suggestions, the 2018 regions, region-letter fallback, fill-only-empty, mismatch wording.
  - 3 new reader tests and 2 new readiness tests.
  - The fixture tests now also expect the suggested region and district (Check) for each company person. Every earlier check is kept.
- README (digital address section, layout) and CLAUDE.md sections 4, 5 and 10 updated. Searched the changed and new files for details from the real messages: none. The generated code table was left out of the search because it is public data, and some district names in it are also places in the messages.

**Assumptions**
- Wikipedia's table is usable as an unverified source if every suggestion says so and is only applied by the user. Guardrail 8 allows this with the source named and the data flagged.
- A district code not in the table may still exist; then only the region letter is used.
- Districts in the table are as of 2017 and may since have been split or renamed.

**Results**
- Typecheck: pass.
- Tests: 277/277 pass (28 files). One failure on the first run, in my own new test: `toMatchObject` with `district: undefined` requires the key to exist. Rewritten; no code change needed.
- Build: pass (same warnings as before).
- The two built-in sample clients show the same status and warnings as before (no false address warnings).

**Check by eye**
- On a client page, the green address note under each address, the "Use this" button, and the yellow note when a region disagrees.
- A few real clients' digital addresses: is the suggested district right? The table is unverified.
- Decide whether you want an online town lookup at all (see CLAUDE.md section 10).

---

## 2026-11-21: open owner checks before phase 15

**Done**
- Recorded at the owner's request: two checks are **still pending for the owner**.
  - **Phase 13, real files:** document reading has only been tested on files built in the tests. Drop real client Word, PDF and Excel files on the paste screen and confirm the details land in the right fields.
  - **Phase 14, real addresses:** the region and district suggestions (mostly from the unverified Wikipedia code table) have not been checked against real clients' digital addresses. Try a few and confirm the suggested district.

**Assumptions**
- None.

**Results**
- No code changed (typecheck, 277/277 tests and build passed in the phase 14 entry).

**Check by eye**
- Open: the two checks above.

---

## 2026-11-21: phase 15, polish and signatures

**Done**
- **Phone check, `scripts/phone-check.mjs`:**
  - Drives headless Edge at 390×844 with touch emulation through the DevTools protocol (no new library).
  - Covers: home (empty, new client, with clients), sample client, signature editor, client with every section open, paste and review, Settings, spreadsheet import, calibration.
  - Per screen it measures sideways overflow, tap targets under 44 px and text under 12 px, and saves screenshots. Each screen must show expected text before it is measured.
  - It then checks the manifest, installability, service-worker caching, and an offline reload that shows a PDF.
- **Bug in my first checker run:** it changed only the `#` part of the address, so the page never reloaded and the "client page" screenshots were really the home screen. Every screen now loads fresh and is confirmed before it is measured.
- **Fixes from the check:**
  - Checkbox labels at least 44 px tall (the "Leave out" box was 20 px).
  - The company / sole proprietor radio choices no longer push the radio away from its words.
  - Person card headers 44 px tall (were 23 px).
  - Print-step labels and the "Sample" badge raised above 12 px.
  - Signature sliders 44 px tall.
  - Field-list rows in the calibration tool are larger on touch screens.
  - On the review screen, the suggested region and district now each have their own short reason instead of the same long sentence twice.
- **Signature editor (`SignatureControl.tsx`):**
  - "Take a photo" (camera on phones) or "Choose a picture".
  - Before and after (the after picture on a checkerboard); background removal from gentle to strong; Turn; Crop each edge; Reset.
  - "Save signature" or Cancel: nothing is saved before Save.
- **Signature cleaning (`signatureImage.ts`):** new `rotateRgba`, `cropRgba`, `cleaningLevels` and `paperLevel`. The normal setting adapts to the paper's brightness, so grey paper in a dim photo is removed. At 50 on white paper the limits are the same as before (120/215).
- **Installing:** PNG icons (192, 512), a maskable 512 and an Apple home-screen icon (180), all rendered from `icon.svg` by `scripts/make-icons.mjs`. Added to the manifest, `index.html` (`apple-touch-icon`, app title, description) and the offline cache (`png` added).
- `docs/USER-GUIDE.md`: a one-page plain-language guide (add a client, check what was read, the four steps, signature, digital address help, printing at 100% on A4, backups, installing). Every button name in it was checked against the app.
- Tests: 8 new in `src/lib/signatureImage.test.ts`: rotate (4 turns), crop (edges, limits, cropping out a stray mark), cleaning strength, and grey paper with a shadow band (fixed limits keep the page; paper-adapted limits keep only the ink).
- README (signature flow, phone check, icons, guide link) and CLAUDE.md sections 3, 4, 5 and 10 updated.

**Assumptions**
- Headless Edge at 390×844 with touch emulation stands in for a phone; the app has not been tried on a real one.
- The calibration tool stays a desktop tool under Advanced: its small controls and its page scrolling inside its own box are accepted.
- Paper brightness = the 60th percentile of the photo's brightness (the ink is a small part of the picture).

**Results**
- Typecheck: pass.
- Tests: 285/285 pass (28 files). The new signature tests passed on their first run.
- Build: pass (34 files in the offline cache; same warnings as before).
- **Phone check of the production build (final run):**
  - All 10 everyday screens: 0 px sideways overflow, no tap targets under 44 px, no text under 12 px. Calibration (Advanced): 5 small controls.
  - The signature was saved and shown.
  - Manifest errors: none. Installability errors: none. Manifest icons: SVG, 192, 512, maskable 512. Apple home-screen icon linked.
  - Service worker active and controlling the page. Cached: PDF worker, blank forms, mappings, icons.
  - Offline: home loads, and calibration renders a PDF page.

**Check by eye**
- On a real phone: install to the home screen (Android and iPhone), the icon, the camera opening from "Take a photo", and the signature editor with a real signature photo.
- The whole app at phone size. Step 2 "Business details" is very long (full sector checklist); say if you want it split into folding parts.
- Read `docs/USER-GUIDE.md` and say if any wording should change for your agents and clients.
- Still open from earlier: phase 13 real files, phase 14 real addresses, printed forms on real paper.

---

## 2026-11-21: step 2 folds into sections on a phone

**Done**
- New `Fold` component (`src/features/ui.tsx`): a section that starts **closed on a phone** (screen 560 px wide or less) and **open on wider screens**. When closed, its heading shows "N needed": how many required things inside are still missing.
- Step 2 now has 12 folding sections:
  - Company card: Directors, Company secretary, Subscribers, Shares and stated capital, Auditor. The name, ending, constitution, presenter and signing fields at the top stay open.
  - Business card: Sectors (heading shows how many are chosen), Principal activities, Registered office (with ownership for a sole proprietor), Principal place of business, Postal address, Business contact, MSME and BOP. A sole proprietor's business name, start date and proprietor stay open at the top.
- `countUnder` in `src/domain/plainStatus.ts` counts the readiness errors under given registration fields (nested fields included, e.g. `registeredOffice.city`, `subscribers[0]...`), with a new test.
- `ClientPage` passes this count to `CompanyEditor` and `RegistrationEditor` (an optional `needed` prop). No field, saving or readiness rule changed.
- `scripts/phone-check.mjs` now opens a brand-new company and checks that all step 2 sections start closed on a phone, that sections still missing something show "N needed", and that all start open at 1024 px. It also prints step 2's height.
- CLAUDE.md section 5 updated.

**Assumptions**
- "Phone" means 560 px wide or less, the same width at which the layout already switches to one column.
- Sections start closed every time the client page opens on a phone; the app does not remember which ones were open.

**Results**
- Typecheck: pass.
- Tests: 286/286 pass (28 files).
- Build: pass (same warnings as before).
- **Phone check (production build):**
  - A new company on a phone: 12 sections, 0 open, 11 showing "N needed".
  - Step 2 is 1,711 px tall folded, against 7,348 px with every section open.
  - At 1024 px: all 12 open.
  - All 10 everyday screens: no overflow, no small tap targets, no tiny text. Install and offline results unchanged (all pass).
  - On the screenshot, the folded counts add up to the step's total (15 in sections + 5 in the open fields = 20).

**Check by eye**
- On your phone: open a client, check that step 2 is now short, and that tapping a section heading opens it. Say if any section should start open.

---

## 2026-11-21: keep private client material out of git

**Done**
- **Fixtures split in two:**
  - The four fixtures copied from the owner's real messages (some details partly real) moved to `src/import/fixtures/private/`, which is git-ignored. They were removed from git's index (still on disk, still byte-identical to `samples.txt`).
  - Four **invented** fixtures with the same file names are now tracked in `src/import/fixtures/invented/`. Their names, numbers, addresses and businesses are all made up, but they copy the real formats and mistakes: forward headers, `*` and `•` bullets, `:` / `-` / no separator, blank answers, "None", a three- and a four-part name, an email without an ending, a short Ghana Card, a mistyped and a junk business digital address, a digital address inside a house-number field, a maiden name with a remark, Windows line endings. A script wrote them, to control line endings and characters.
- **`src/import/fixtures.test.ts`** runs the *same* structure checks on both sets. The invented set is required. The private set runs only when all four files are present, and otherwise shows one skipped test, "not on this machine". No assertion was dropped or loosened.
- **`src/import/fixtures/README.md`** (tracked) explains the two sets and the rule.
- **`.gitignore`** now also ignores:
  - `src/import/fixtures/private/` and any `private/`, `client-data/`, `clients/`, `backups/` or `exports/` folder;
  - app backups (`bizreg-backup-*.json`, `*backup*.json`);
  - every PDF except the blank forms in `public/forms/` (filled forms, packs, alignment sheets);
  - Word, Excel, CSV, ODT and RTF files, and photos (`jpg`, `jpeg`, `heic`, `heif`, `webp`, and `png` except the app icons in `public/`);
  - `phone-check-output/` and `.claude/settings.local.json`.
  - Checked with `git check-ignore` on example paths. No file already in git is hidden by the new rules.
- **`.gitattributes`:** byte-exact line endings for fixtures in any subfolder.
- **CLAUDE.md section 9** updated.

**Checks**
- **History:**
  - The repository has **no remote**; it has never been pushed, so nothing has gone online.
  - `samples.txt` was never committed.
  - The four partly-real fixtures were committed in 5 commits: 5d07fb1 (phase 12), 6f218d0, 57a04b8, 5f44c50 and e79c0fb. They are still in those commits.
  - A search of every commit for distinctive details from the real messages found them **only** in those four fixture files.
- **Every file git would keep** (tracked and untracked-but-not-ignored, 159 files): no detail from the real messages. The public district-code table was excluded from this search because some real district names in it are also places in the messages.
- **Fresh checkout:** the staged tree was exported to an empty folder (no `samples.txt`, no `private/`), with `node_modules` linked. Typecheck pass; tests **286 passed, 1 skipped** (the private set, cleanly); build pass.
- **In the project:** typecheck pass; tests **300/300** (the private set adds 14); build pass. The build output contains none of the private details.

**Owner action needed: remove the private fixtures from history before the repository is ever shared or pushed**
They are only on this computer now, but anyone given a copy of the repository could read them from the old commits. Since nothing has been pushed, rewriting the local history is safe; it changes the IDs of the commits from 5d07fb1 onward. In the project folder (PowerShell):

```powershell
git stash list   # should be empty; commit or stash any work first
git filter-branch --index-filter "git rm --cached --ignore-unmatch -q src/import/fixtures/sole-labelled-form.txt src/import/fixtures/company-three-people-forwarded.txt src/import/fixtures/company-person-dash-bullets.txt src/import/fixtures/company-person-spaced-bullets.txt" -- --all
git for-each-ref --format="%(refname)" refs/original/ | ForEach-Object { git update-ref -d $_ }
git reflog expire --expire=now --all
git gc --prune=now
# Check: this must print nothing
git log --all --oneline -- src/import/fixtures/sole-labelled-form.txt
```
- Only the four old top-level paths are removed. The invented fixtures (in `invented/`) and your local `private/` copies are not touched.
- If a copy of the repository was ever made elsewhere (USB stick, zip, another folder), delete it or clean it the same way.

**Other copies of the private text outside git**
- `samples.txt` and `src/import/fixtures/private/` on this computer (intended).
- Claude Code keeps a local record of this working session under your user folder (`.claude/projects/...`). It includes the text of `samples.txt`, because it was read here to build the fixtures. Delete that session's record if you want no copy there.

**Assumptions**
- The four fixture files are the only partly-real material; the rest of the project uses invented sample data.
- PNG files outside `public/` and every PDF outside `public/forms/` are never part of the app, so ignoring them all is safe.

**Results**
- Typecheck: pass. Tests: 300/300 in the project; 286 passed + 1 skipped on the fresh checkout. Build: pass.

**Check by eye**
- Run the history clean-up above (or tell me to), then the check command, which should print nothing.

---

## 2026-11-21: site redesign, templates and the quick paste flow

**Done**
- A small website with a visual identity: a warm palette (forest, clay and sun on paper), bundled Fraunces and Figtree fonts (npm, OFL, cached offline), inline SVG icons and a hero illustration, light motion that switches off for reduced-motion users, a header and a phone tab bar.
- Pages: Home hub (Paste details or add a file / Get a template, Pick up where you left off, How it works, Which type, official links), Your work, Templates (copy / WhatsApp / download), Guides (how it works, sole proprietor, company). The client page opens straight at the printouts (#/client/<id>/print).
- Paste flow: after reading, a summary ("Everything looks good" / "N things to check"; attention items first, then "Not in the message yet" from readiness on the unsaved draft) with "See the printouts" (saves the draft, opens the print step, builds the whole pack) and "Review or edit details" (attention-first fields).
- Templates ask for everything the forms need. The reader understands every template label (about 40 new fields), and `templates.test.ts` proves a filled template gives zero readiness errors and no missing TIN-form details.
- Fixes found on the way: a company's `companyType` was never set, so every company made by hand had an error nobody could fix (now set on creation, and assumed in readiness for older companies). A P.O. Box only becomes a postal address with its type, town and region. "NONE" is kept for other directorships. The sector word "mine" was removed (it matched "minerals"). An empty paste no longer says "Everything looks good". A split name shows as one note instead of three. PrintPanel's state was moved above its early return (rules of hooks).
- CLAUDE.md: the site and privacy rules (section 1), the redesign (section 4), "Future ideas, do not build yet" (section 5), new open assumptions (section 10). README and USER-GUIDE updated.

**Sources for the guide content (read 2026-11-21)**
- https://orc.gov.gh/ : the list of services, "statutory body entrusted with the registration of all types of businesses", the office inside the RGD premises. Read.
- https://www.orc.gov.gh/forms.php : the forms list ("Private Limited Company (Pack of Forms including Form 3)", the sole proprietorship form, Form 26A/B/C, BO1/BO2, TIN forms). Read.
- https://orc.gov.gh/service-business-registration.php : sole proprietorship description and steps (name search, Form A, counter, fee at the in-house bank, certificate and certified copy, yearly renewal). Read.
- https://orc.gov.gh/service-incorporation-of-company-limited-by-shares.php : describes a PUBLIC company limited by shares (Form 3C, at least two directors, statutory declarations and consents, secretary consent, auditor consent, stated capital, beneficial ownership, annual returns). Read; the guide says it is the public-company page.
- UNVERIFIED / not read: the older ORC private-company page (returns the home page); the data.gov.gh pamphlets (connection refused); the other ORC service pages (linked as the home page lists them, not opened). Fees and timelines are not stated anywhere (third-party sources disagree).

**Assumptions**
- Roles in a template are pre-ticked from each person's own "Role:" answer (explicit); messages without it still tick nothing.
- "See the printouts" is the explicit choice that saves the draft (it replaces "Create client").

**Results**
- Typecheck: pass. Tests: 316/316 (30 files), plus the new name-merge test (4/4 in attention.test.ts after it). Build: pass (39 cached files).
- Phone check (production build): every page has no overflow and no text under 12 px. Tap targets pass everywhere except the Advanced calibration tool (and one in-sentence link, fixed after the run, not re-run). "See the printouts" built the pack. Install and offline pass.
- No third-party script, style or font in the built page; the only fetches are same-origin (forms and mappings). No client-message detail in any changed file.
- Before and after screenshots are in the session scratchpad (before-after folder, compare-*.png).

**Check by eye**
- The new look on your phone, and the wording of the guides and templates.
- Send a template to a real client and paste it back.
- Not re-run after the last small fixes: the phone check (in-sentence link and button layout) and the full test suite (only attention.test.ts was re-run after the name merge). Run `npm test` before relying on this.
---

## 2026-11-22: re-checks after the site redesign

**Done**
- Re-ran the checks left open in the previous entry, on the committed code (no code changed).
- Correction to the previous entry: the name-merge test was already included in the 316 tests reported there; it was not an extra test.

**Assumptions**
- None.

**Results**
- Typecheck: pass. Tests: 316/316 (30 files). Build: pass.
- Phone check (production build): all 19 everyday pages have no sideways overflow, no tap target under 44 px and no text under 12 px. The in-sentence link on the paste page is fixed, and so are the button layouts. Only the Advanced calibration tool still has 3 small controls (desktop tool, accepted). The signature editor saves; "See the printouts" builds the pack. Manifest and installability: no errors. Offline: home loads and calibration renders a PDF.

**Check by eye**
- Still open: the new site on a real phone, the guide and template wording, a real client sending back a template; earlier: real client files (phase 13), real digital addresses (phase 14), printed forms on real paper.
---

## 2026-11-22: private fixtures purged from git history

**Done**
- At the owner's request, removed the four partly-real fixture files (the old top-level `src/import/fixtures/*.txt` paths) from every commit. `git filter-branch` could not run (Git's shell is missing on this machine), so the same rewrite was done with git plumbing from a Node script: for each commit, its files minus those four paths, recommitted with the original author, committer, dates and message bytes.
- Found and fixed my own slip: the 2026-11-21 purge instructions in this log used a phrase from the real messages as the search term. That line was rewritten in the three commits that had it, and in the working copy. The check is now "no commit contains the purged paths". CLAUDE.md section 9 now says never to use a message detail even as a search term.
- Deleted the old history for good: removed the backup refs, expired the reflog, and ran `git gc --prune=now`.
- CLAUDE.md section 9 updated.

**Commit IDs changed** (older entries in this log quote the old ones). Commits before phase 12 are unchanged: baseline 1ac915f, abc2fe2, 9404f30.

| Old | New | Commit |
| --- | --- | --- |
| 5d07fb1 | 127bc7b | Phase 12 |
| 6f218d0 | 6df8c8f | Phase 13 |
| 57a04b8 | 4d1f75c | Phase 14 |
| 5f44c50 | 62271c9 | Phase 15 |
| e79c0fb | 3b90798 | Step 2 folds |
| 0066a0e | 8dd22a2 | Private material out of git |
| fc0506a | cf13baa | Site redesign |
| e5011c4 | f63430d | Re-checks log |

**Checks**
- The latest files are byte-identical before and after the rewrite (same tree, `be9846f`), apart from the one log line above.
- Each rewritten commit differs from its original only by the four deleted files (or, for the three affected commits, by that one log line).
- Authors, committers, dates and messages are identical.
- Searching all commits for distinctive details from the real messages finds nothing. No commit contains the purged paths.
- The four recorded versions of the private files and the old commits no longer exist in the repository. `git fsck --full`: no errors. The repository never had a remote, so nothing was ever online.
- Your private copies in `src/import/fixtures/private/` and `samples.txt` are untouched (git-ignored, on disk).

**Assumptions**
- None.

**Results**
- Typecheck: pass. Tests: 316/316 (30 files, private fixtures included). Build: pass.

**Check by eye**
- If a copy of this folder was ever made elsewhere (USB stick, zip, another computer) before today, it still contains the old history: delete it or replace it with a fresh copy.
- Claude Code's local record of the working sessions (under your user folder, `.claude/projects/...`) still contains the text of `samples.txt`; delete it if you want no copy there.