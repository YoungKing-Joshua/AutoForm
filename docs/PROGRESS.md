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
