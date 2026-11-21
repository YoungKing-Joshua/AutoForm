# BizReg Filler

Fills Ghana ORC registration forms (Form A: sole proprietorship, Form 3: company with shares) from one client record.
Everything runs in the browser; data is stored locally in IndexedDB.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests
npm run build      # typecheck + production build (PWA)
```

## Rebuild from a bundled TXT

```bash
node scripts/split-txt.mjs phase1.txt .
```

## Blank forms

Copy the ORC PDFs into `public/forms/` with these names (they are not part of the TXT bundles):

```
public/forms/form-a.pdf    Form A, sole proprietorship
public/forms/form-3.pdf    Form 3, company with shares
public/forms/form-26a.pdf  Form 26A, consent to act as director
public/forms/form-26b.pdf  Form 26B, consent to act as secretary
public/forms/form-26c.pdf  Form 26C, statutory declaration (director)
public/forms/bo1.pdf       BO1, beneficial ownership, company declaration
public/forms/bo2.pdf       BO2, beneficial ownership, natural person
public/forms/tin.pdf       GRA taxpayer registration form, individual (the fillable PDF; fields are ignored, only the printed form is used)
```

## Layout

```
src/schema/              Zod schemas: the single source of truth for client data
src/lib/                 names, formatting, merge helpers
src/domain/              ClientDoc type and the readiness (validation) check
src/db/                  Dexie database, client repository, backup/restore
src/engine/              the form-filling engine
  mapping.ts               where each value goes on a PDF (grid / check / text / paragraph)
  fillPdf.ts               write values onto the blank PDF (A4 fit, merged or overlay)
  printSettings.ts         paper, offsets, scale (saved per form)
  gridDetect.ts            finds the printed boxes so clicks snap to them
  pdfRender.ts             pdf.js helpers for the calibration screen
  alignmentSheet.ts        one-page printer scale/offset check
src/forms/               one folder per form: key list + values builder
src/features/home/       home screen: start a client, try a sample, client list with plain status
src/features/client/     the client page (four guided steps) and its editors
src/features/settings/   backup, spreadsheet import, sample removal, calibration (Advanced)
src/features/calibrate/  the "Calibrate forms" screen
src/domain/plainStatus.ts  readiness and status in everyday words (display only; rules stay in readiness.ts)
src/db/samples.ts        add / remove the sample clients
src/lib/route.ts         screen addresses in the URL hash
public/forms/            blank PDFs and their <form-id>.mapping.json
```

## How filling works

1. `forms/<form>/values.ts` turns a client record into values: BLOCK-CAPITAL text and true/false ticks, keyed like `proprietor.firstName`.
2. `public/forms/<form-id>.mapping.json` says where each key goes on the PDF (coordinates in points from the top-left).
3. `engine/fillPdf.ts` draws the values onto the blank form, scaled to A4. One character per printed box.

## Calibrating a form

Open **Settings → Advanced → Calibrate forms**, pick a field on the right, then click the first box of that field on the page. The tool snaps to the printed boxes. Adjust with the number boxes or arrow keys (Shift = 1 pt). **Preview** shows the result. **Save** keeps it in this browser; **Export JSON** gives the file to put in `public/forms/`.

## Notes

- Data never leaves the device. Clearing site data deletes it: export a backup regularly.
- Form limits for now: 2 directors, 2 subscribers (more needs the ORC supplementary sheets).

## Daily use

The home screen has three actions: **Start a new client** (name, then *A company* or *A sole proprietor*), **Paste details from WhatsApp** (coming in phase 12) and **Try a sample client**. Below them is the client list with a plain status for each client ("Ready to print", "3 things still needed", "Printed, waiting to be filed", "Filed"). Screens have their own addresses (`#/client/<id>`, `#/settings`), so the phone's back button works.

1. **Try a sample client** adds a made-up company and sole proprietor (marked *Sample*) and opens the company. Tapping it again opens the existing samples; it never duplicates or overwrites them. **Remove sample clients** (home screen or Settings) deletes only the samples.
2. Open a client. The page has four steps: **1 People involved** (add people, upload each signature photo), **2 Business details** (for a company also the directors, secretary, subscribers, auditor and shares), **3 Check before printing** (what is still needed, in everyday words, grouped by person; plus things worth checking) and **4 Print**.
3. **Print**: Preview, check the warnings, Download PDF, print on A4. *Printer adjustment* (paper, output, shift, scale and the alignment sheet) is folded away under the print buttons; use the alignment sheet once per printer and the setting is remembered per form. Deleting a client is under **More** at the bottom of its page.
4. **Settings** holds: **Save a backup** / **Restore from a backup** (do this regularly: it includes clients, signatures and print settings; clearing browser data erases everything), **Import clients from a spreadsheet** (download the template, send it to clients, import the filled file), sample removal, and under **Advanced**, **Calibrate forms**.

## Forms that go with Form 3

The **Print** step of a company has a form picker (Form 3, 26A, 26B, 26C, BO1, BO2 and the TIN form; sole proprietors get Form A and the TIN form). Forms for directors are printed once per director: 26A and 26C come out as one PDF with one page per director, in the order of Director 1, Director 2. 26B is for the secretary. Set the *Signing place* and *Signing date* in the company details to fill the date lines and "Declared at"; leave them empty to write them by hand. On 26C the printed year "2020" is always covered with the signing year (this year when no date is set).

## Beneficial ownership (BO1 and BO2)

BO1 is printed once and lists every beneficial owner (Natural Person column ticked). BO2 is printed once per owner, as one PDF. Only the form pages print (BO1 pages 1-2, BO2 pages 1-2 per owner); the instruction pages are skipped.

Who is a beneficial owner: subscribers holding at least the company's **threshold** (set in the company details; default 20% of issued shares, confirm this against the Registrar's current rule), plus anyone you mark "Include", minus anyone marked "Do not include" (person card, *Beneficial owner details*). If nobody qualifies, BO1 ticks "no reportable beneficial owners".

Defaults on BO2: service address = residential address; place of work = occupation; ID = Ghana Card, issued in Ghana; date BO became registerable = the signing date; not a PEP; direct shareholding and voting rights = the shareholding percentage; right to appoint directors = yes above 50%; no other securities or control. Change any of these on the person card. The attestation is signed by Director 1 and the secretary.

## GRA TIN form (individual)

Printed once per person **without a TIN** (the sole proprietor; or the directors, secretary and subscribers of a company), as one PDF, two form pages each (the notes pages are skipped). If everyone already has a TIN, Preview says no TIN form is needed.

Open *GRA TIN form details* on the person card for the fields only this form asks (marital status, birth region and district, ID issue and expiry dates, place of issue, category, mother's name override, etc.). Defaults: category Self employed for a sole proprietor and Employee of the company otherwise; National ID (Ghana Card) as ID, issued in Ghana; resident in Ghana; mother's first name = first word and maiden last name = last word of *Mother's full name*; postal address "same as residential" unless a box number is set (a prefix such as "TK 123" goes into the two prefix boxes). A house number longer than 8 characters or without digits is written in *Building name*. A birth country other than Ghana prints N/A for birth region and district. For a sole proprietor the business section is filled from the registration (business name, nature, turnover, employees, address, "registered with RGD: no"). Contact purpose boxes get P (personal).

## Print everything in one go

Under the form picker, *Print everything in one go* builds one PDF of the ticked forms in filing order (Form 3, 26A, 26B, 26C, BO1, BO2, TIN), each with its own saved print settings, and lists the page range of every form so you can print or hand over sections. A form with nothing to print (for example no TIN form when everyone has a TIN) is left out and the reason is shown.

## What Form 3 does not fill

Corporate secretary (M), corporate subscribers (R), trustees (S, T), the other-place-of-business and register-of-members blocks (G, H), witness (U), beneficial owner (V) and office-use boxes are left blank on purpose. Directors/subscribers beyond two need the ORC supplementary sheets. Emails longer than the 17 printed boxes are cut off and flagged: write the rest by hand.

## Signatures

A signature photo is converted to dark ink on a transparent background and stored only in this browser. It is placed on the dotted lines (Form A: applicant; Form 3: directors, secretary, attestation blocks, subscribers). Untick "Include saved signatures" to sign everything by hand. Signature boxes can be moved in the Calibrate tool like any other field.
