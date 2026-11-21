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
