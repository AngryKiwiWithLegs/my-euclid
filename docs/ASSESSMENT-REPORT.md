# Auditable Scoring and Reports

## Scope and principles

What this stage implements is **local manual score records and report aggregation**, not unconfigured AI grading. Every score must link back to a saved training session and a specific answer version; the scoring conclusion is supported by item-by-item scoring criteria, error causes and a module breakdown. Original answers, paper attachments, handwriting and scoring data are all saved in local SQLite, and exported and restored with the existing backup package.

> Score records enter the long-term report only when their status is "confirmed". Drafts can be saved but don't affect score rates, module statistics or the error cause distribution.

| Data entity | Role | Traceable relationships |
| --- | --- | --- |
| `assessment_records` | The total score, summary, overall feedback and version of one manual scoring | Points to `practice_sessions` and `practice_responses`. |
| `assessment_evidence` | Per-item scoring points, maximum, points awarded, rationale and answer excerpt | Belongs to a score record; the specific reason for points can be revisited. |
| `assessment_mistakes` | Error cause category, severity, knowledge module and description | Enters the error cause distribution only after confirmation. |
| `assessment_modules` | A module's points, maximum and notes | Enters module score rates only after confirmation. |

## Local workflow

The user first saves a keyboard, handwriting or paper attachment version in “Training sessions”, then opens “Error evidence”. On that page they choose a training session and its answer version, and enter the total score, scoring criteria, error causes and module breakdown. Before confirming, the system checks that each criterion's points don't exceed its maximum, and requires all the criteria to add up to the total score. After confirming, the score record is written to the local database, and the reports page summarizes the cumulative score rate, most recent score rate, module performance, error cause distribution and score trajectory from real confirmed records.

Local OCR, question splitting and answer versions stay independent. Scoring explanations can quote OCR-revised problem statements or answer excerpts, but never overwrite original documents, page OCR, handwriting data or answer text.

## AI grading boundary

The current task has no enabled AI grading connection the user can authorize, and no API key from the user. So the interface clearly shows "AI grading not configured yet", and never generates sample scores, fakes scoring criteria or labels local manual records as AI output.

Later integration must first complete the following: save the user-provided key in the macOS Keychain; have the user actively click to start each grading; and record the model, request time, input material version, raw output, structured scoring result and human confirmation status. AI output should first be a scoring draft awaiting review, counted in reports and long-term statistics only after the user confirms it.

## Verification

`scripts/verify-assessment-report.mjs` verifies the implementation through this path: create a real local answer version, save a confirmed score with two scoring criteria, one error cause and one module breakdown, verify the report summary, then export a backup, write a later draft and restore the backup, and finally confirm the score and report data are restored together. Run `pnpm build:electron` first, then run:

```bash
pnpm exec electron --runAsNode scripts/verify-assessment-report.mjs
```
