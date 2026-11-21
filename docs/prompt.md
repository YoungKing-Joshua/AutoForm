# Prompts for Claude Code

How to use: start a **fresh Claude Code session** in the project folder for each phase, paste that phase's prompt, read the plan it shows, then reply "go". When it finishes, run the checks at the end of the phase and send the results to Jai's assistant.

Every prompt below assumes `CLAUDE.md` has been read. Its guardrails (section 7) apply to every phase and are not repeated here. Everything else is your call.

## Before anything: confirm the baseline

Read CLAUDE.md, then run typecheck, tests and build. Report the results and anything in CLAUDE.md that no longer matches the repo (fix the file if so). Change no code.

## Phase 11: redesign and sample client

Goal: someone who has never seen this app, on a phone, understands it in seconds and can see a finished result.

- A calm, professional home screen: start a client, open a client, and (soon) paste details. Recent clients with plain-language status such as "Ready to print" or "3 things still needed".
- A "Try a sample client" action that creates clearly labelled sample clients (a company and a sole proprietor) and opens one, with an easy way to remove them.
- A client page that reads as a few guided steps, readiness phrased in everyday words, and printing as the final clear step.
- Move technical tools into an Advanced or Settings area.
  Do not change form mappings or printing logic. Show a plan, including how you would describe the new home screen, and wait for "go". Finish by telling me the dev URL and what to tap to see the sample.

## Phase 12: paste and understand

Goal: a pasted WhatsApp message becomes a reviewed client.
First ask me for two or three anonymised real messages and save them as fixtures. Then build the reader and review flow described in CLAUDE.md section 9, handling the messiness real messages have (formatting marks, bullets, emojis, inconsistent casing, several people in one message). The reader should say what it was unsure of. Show a plan and wait for "go".

## Phase 13: documents

Goal: dropping in a Word, text-based PDF, text or Excel file gives the same experience as pasting. Be honest when a PDF is a scan and suggest pasting instead; no OCR yet. Show a plan and wait for "go".

## Phase 14: digital address help

Goal: a client with only a digital address gets a sensible region and district suggestion, clearly marked for confirmation. Use an authoritative source for the code table, tell me where it came from, and mark anything unverified. Never overwrite what the user typed. Any online town lookup is optional and must fail quietly. Show a plan and wait for "go".

## Phase 15: polish and signatures

Goal: it feels finished on a phone. Test every screen at phone width, improve the signature flow (photo or upload, before and after, adjustable cleaning and crop), check installability and offline behaviour on the production build, and write a one-page plain-language guide in `docs/USER-GUIDE.md`. Show a plan and wait for "go".

## Later: OCR and handwriting fonts

Ask me first; these need design decisions.

## After every phase

Run typecheck, tests and build, update sections 4, 5 and 10 of CLAUDE.md, and give me a short summary: what changed, what you assumed, anything I need to decide.
