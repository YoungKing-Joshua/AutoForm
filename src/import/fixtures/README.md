# Client-message fixtures

Two sets with the same four file names, tested by `src/import/fixtures.test.ts` with the same structure-only checks:

- `invented/`: **tracked.** Made-up names, numbers and addresses, written in exactly the formats real clients use (forward headers, `*` and `•` bullets, `:` / `-` / no separator, blank answers, a short Ghana Card, a mistyped digital address, a maiden name with a remark, and so on). Always tested, so a fresh checkout passes.
- `private/`: **git-ignored, never commit.** The owner's real client messages (some details partly real), copied byte for byte from `samples.txt` (also ignored). Tested only on a machine that has them; on any other machine the tests show one skipped entry.

Never copy anything from `private/` or `samples.txt` into code, tests, docs or the invented set (CLAUDE.md section 9). To add a new real message: put it in `private/`, then write an invented twin with the same quirks in `invented/`.
