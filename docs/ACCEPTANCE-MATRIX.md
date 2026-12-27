# My Euclid Acceptance Matrix

**Audit date:** 2026-08-28  
**Stable baseline:** `f0e13b6`  
**Target:** macOS Apple Silicon arm64

## Status definitions

- **PASS:** direct, reproducible evidence of success in the current environment.
- **PARTIAL:** covered by code or offline scripts, but the target device/real service still needs evidence.
- **BLOCKED:** a known blocker exists; it can't be claimed as done publicly.
- **N/A:** not within the current scope of the personal local version.

## Automated acceptance

| Area | Acceptance item | Status | Evidence |
| --- | --- | --- | --- |
| Compilation | TypeScript type check | PASS | `pnpm check`; currently no tsc errors |
| Compilation | Electron bundle | PASS | `pnpm build:electron` |
| Database | SQLite ABI, migrations, foreign keys | PASS | `scripts/verify-sqlite.mjs` |
| Archiving | Original copying, hashes, import jobs and pages | PASS | `scripts/verify-archive-flow.mjs` |
| OCR | Page OCR, area OCR, human override auditing | PASS | OCR/review-related verify scripts |
| Official papers | Download, manual HTML import, diagrams, solutions, mock exam | PASS | `scripts/verify-official-papers.mjs`; on 2026-12-27 all 13 available years imported for real: 130 questions, 147 diagrams, no formula errors |
| Question bank | Question drafts, parts, publishing and filtering | PASS | `scripts/verify-question-bank-flow.mjs` |
| Answering | Keyboard responses, drafts, submission, versioning | PASS | `scripts/verify-practice-backup.mjs` |
| Handwriting | Layers, strokes, pressure, replay and saving | PASS | `scripts/verify-ink-flow.mjs` |
| Paper | Attachment selection, copying and response links | PASS | practice/backup verification |
| Backup | zip, manifest, SHA-256, restore points, restore | PASS | `scripts/verify-practice-backup.mjs` |
| Scoring | Manual scoring, evidence, error causes, module reports | PASS | `scripts/verify-assessment-report.mjs` |
| Difference review | AI/manual score differences and the human confirmation boundary | PASS | `scripts/verify-assessment-diff-flow.mjs` |
| AI config | Multiple providers, enable/disable, default and redaction | PASS | `scripts/verify-ai-config-security.mjs` |
| AI runtime | Connection, model discovery, authorization tokens, structured drafts | PASS/PARTIAL | `scripts/verify-ai-runtime.mjs`; real providers still need device verification |
| Mock exams | Creating, starting, submitting and status | PASS | `scripts/verify-mock-exam-flow.mjs` |
| IRT | Knowledge nodes/edges, parameters and adaptive recommendations | PASS | `scripts/verify-adaptive-training-flow.mjs` |
| Tutor | Three methods, preview, session follow-ups | PASS/PARTIAL | `scripts/verify-tutor-flow.mjs`; real services need device verification |
| Local data check | First run with an empty directory | PASS | The temporary directory passes after the newly added `mkdirSync(..., {recursive:true})` |

## Apple Silicon real device

| Item | Status | Notes |
| --- | --- | --- |
| arm64 bundle | PASS | Built successfully on the user's Mac |
| DMG layout and integrity | PASS | `verify-macos-arm64.sh` outputs PASS |
| preload runtime | PASS | The ESM/CJS preload issue is fixed |
| First-screen resources | PASS | Relative asset paths and hash routing are fixed; 404s appeared in the past |
| Native SQLite/dependencies | PASS | Builds and regressions on the target Mac have passed |
| Signing | PARTIAL | A free local signature, checked in CI by `check-mac-installer.sh`; there is no Developer ID |
| Gatekeeper | BLOCKED | `spctl --assess` is rejected |
| Notarization | BLOCKED | No evidence of a successful notarization ticket |
| First userData | PARTIAL | This code now creates the parent directory; needs a rerun on the user's Mac |
| Three documents already imported | UNVERIFIED | The user's Mac userData can't be read from the sandbox; needs an inspector summary |
| Sign-up/config entry point | PASS | The sign-up button became a local profile editor; the AI config page gives feedback |

## Security acceptance

| Control | Status | Constraint |
| --- | --- | --- |
| No external account sign-up required | PASS | Local profile editor; no external platform OAuth is treated as a desktop product requirement |
| API keys not in SQLite | PASS | Secure storage boundary and test coverage |
| API keys not in backups | PASS | Backups contain only local business data and files, no keys |
| No arbitrary fs in the renderer | PASS | Called through the preload allowlist |
| AI never uploads automatically | PASS | prepare → visible preview → user authorization → run |
| AI drafts never score directly | PASS | `status=draft`; enters statistics only after human confirmation |
| Logs never record keys/problem statements | PASS/needs ongoing review | New logs must stay summarized |
| Real user files never enter the repository | PASS | The audit used only code and summaries |

## Final manual checklist

1. On the target Mac, close any installed old version, pull `main`, and run `pnpm install --frozen-lockfile`, `pnpm rebuild:native` and `bash scripts/verify-macos-arm64.sh`.
2. Launch the app from the latest DMG, confirm the first screen has no 404, and that the app prompts from the local profile rather than forcing sign-up.
3. Run `inspect-local-archive.mjs` and confirm it outputs source document/import job/question counts; don't copy problem statements or keys.
4. Import a test PDF and a paper answer, and check the links between the original, pages, OCR, drafts, question bank publishing, answers, scores and reports.
5. On the AI config page, fill in Agnes AI's OpenAI-compatible base URL, model and API key; enter the key only in the user's own terminal, never pasting it in chat, logs or the repository.
6. Run one connection test and model discovery, then a scoring preview; confirm there are no network requests before clicking authorize, that what's generated after authorizing is a draft, and that the report updates only after human confirmation.
7. Run a Tutor preview and at least one follow-up, confirming all three methods are visible and the session can continue.
8. For distribution, switch to a Developer ID Application certificate, complete notarization, and run `spctl --assess --type execute` and a DMG install-and-launch test again.

## What shouldn't count as acceptance evidence

The browser preview's demo AI provider, success toasts that only show UI, AI mocks without user authorization, default-path errors when the app has never run, Apple Development signing by itself, and "build passed" logs when `spctl` is rejected can't alone prove the final product has reached notarized release status.

## Re-verification record template

```text
Date:
Mac model / macOS:
Commit:
Node / pnpm:
DMG path:
Source documents:
Import jobs:
Question-bank questions:
Practice sessions:
Assessment records:
AI provider test:
AI assessment authorization:
Tutor follow-up:
spctl result:
Notes:
```

## Conclusion

Offline business logic and the core security boundaries have reached a deliverable beta level; the final release is still constrained by three pieces of evidence: a summary of real target-Mac documents, real AI provider operation and Apple notarization.
