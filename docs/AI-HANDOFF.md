# My Euclid AI Handoff

**Goal:** let a new AI agent quickly take over My Euclid without reading user privacy data, guessing state or wrongly changing the architecture.  
**Project path:** `/home/ubuntu/euclid-prep-client`  
**GitHub:** `https://github.com/AngryKiwiWithLegs/my-euclid` (private, `main`)  
**Current stable commit:** `f0e13b6`  
**Desktop target:** macOS Apple Silicon `arm64`  
**Latest local fix:** `electron/database.ts` recursively creates the `userData` parent directory before opening `my-euclid.sqlite`.

## Hard rules before taking over

Don't upgrade this project to OAuth, tRPC, Drizzle, MySQL or a cloud web app. That was a prompt produced by an accidentally triggered web template capability upgrade, not a product requirement. My Euclid's real architecture is Electron + React + better-sqlite3 + a local app directory + an optional OpenAI-compatible AI provider.

Don't read, print, commit or back up the user's API keys, Keychain contents, or the real problem statements, paper answers or handwriting data in `~/Library/Application Support/My Euclid`. Don't pass off mock reviews, fake scores or fake user data as real acceptance. Don't run destructive SQL, delete the user's database or use `git reset --hard`. Use checkpoint/rollback when you need to recover.

## Shortest takeover path

```bash
git clone https://github.com/AngryKiwiWithLegs/my-euclid.git
cd my-euclid
pnpm install
pnpm check
pnpm build:electron
pnpm exec electron --runAsNode scripts/verify-sqlite.mjs
pnpm exec electron --runAsNode scripts/verify-archive-flow.mjs
```

The full offline regression command is:

```bash
pnpm build
for test in \
  scripts/verify-sqlite.mjs \
  scripts/verify-archive-flow.mjs \
  scripts/verify-practice-backup.mjs \
  scripts/verify-ink-flow.mjs \
  scripts/verify-assessment-report.mjs \
  scripts/verify-assessment-diff-flow.mjs \
  scripts/verify-ai-config-security.mjs \
  scripts/verify-question-bank-flow.mjs \
  scripts/verify-mock-exam-flow.mjs \
  scripts/verify-adaptive-training-flow.mjs \
  scripts/verify-tutor-flow.mjs; do
  pnpm exec electron --runAsNode "$test" || exit 1
done
```

On the target Mac use:

```bash
cd "$HOME/Documents/My Euclid/my-euclid"
git pull --ff-only origin main
pnpm install --frozen-lockfile
pnpm rebuild:native
bash scripts/verify-macos-arm64.sh
```

To check the user's local documents, after the app's first run you can use:

```bash
pnpm build:electron
MY_EUCLID_USER_DATA="$HOME/Library/Application Support/My Euclid" \
  pnpm exec electron --runAsNode scripts/inspect-local-archive.mjs
```

If the app uses a custom Electron userData path, `MY_EUCLID_USER_DATA` must be passed explicitly; the inspector outputs summary counts and shouldn't print problem statements or keys.

## Directory map

| Path | Responsibility |
| --- | --- |
| `electron/main.ts` | BrowserWindow, IPC handlers, file selection, window launch, development/production resource paths |
| `electron/preload.ts` | The only renderer bridge; exposes only the `window.myEuclid` allowlisted API |
| `electron/database.ts` | The SQLite file, v1-v11 migrations, queries, writes, reports, the question bank and IRT |
| `electron/archive.ts` | Copying original documents, hashing, PDF/image archiving, OCR jobs |
| `electron/ocr.ts` | Local OCR and page text processing |
| `electron/review-media.ts` | Page previews, area cropping and area OCR auditing |
| `electron/practice.ts` | Keyboard/paper/handwritten response persistence |
| `electron/backup.ts` | `*.myeuclid-backup.zip` export, preflight, restore and the hash manifest |
| `electron/ai-config.ts` | Multi-provider config and secure storage |
| `electron/ai-runtime.ts` | Provider connections, model discovery, AI scoring and Tutor requests |
| `client/src/pages/Home.tsx` | The main workbench, hash routing and page interactions |
| `client/src/components/InkCanvas.tsx` | The handwriting UI; if the path changes, check first with `find client -iname '*Ink*'` |
| `scripts/verify-*.mjs` | Offline temporary-database regressions |
| `scripts/verify-macos-arm64.sh` | Apple Silicon build, packaging and DMG acceptance runner |
| `scripts/inspect-local-archive.mjs` | Read-only summary inspector for the user's local documents |
| `docs/` | PRD, architecture, security, AI, import/export, acceptance and handoff material |
| `todo.md` | Feature history and the current task list; history entries are never deleted |

## IPC protocol

The following APIs are exposed through `contextBridge`; never call Node `fs`, `path`, the Keychain or Electron APIs directly from the renderer.

| Namespace | Methods | Role |
| --- | --- | --- |
| `archive` | `getHealth`, `listImportJobs`, `selectAndImport(kind)` | Archive health, import jobs, choose and import a `source_document` or `paper_response` |
| `review` | `listDocuments`, `getDocument`, `getPagePreview`, `recognizeRegion`, `updatePageOcr`, `saveQuestionDrafts`, `publishQuestionDrafts` | OCR review, question splitting and publishing to the official question bank |
| `library` | `listQuestions(filter)`, `getQuestion(id)` | Read-only access to the official question bank |
| `mockExam` | `list`, `get`, `create`, `start`, `submit` | Mock exam lifecycle |
| `adaptive` | `getProfile`, `saveNode`, `saveEdge`, `saveItemParameter` | Knowledge graph and IRT parameters |
| `assessment` | `listSessions`, `listRecords`, `getRecord`, `getDashboard`, `saveManual` | Score records, evidence, reports and cumulative statistics |
| `ai` | Provider registry/save/default/remove, `testProvider`, `listModels` | Config and connection tests |
| `ai` | `prepareAssessment`, `runAssessment` | After showing the scoring send preview, runs AI draft scoring with a one-time authorization token |
| `ai` | `prepareTutor`, `runTutor`, `askTutor` | Tutor send scope preview (local), first run after user confirmation, session follow-ups |
| `ai` | `autoReviewAll` | Batch OCR proofreading + splitting + publishing (whether it triggers automatically after import depends on the user's toggle; off by default) |
| `ai` | `generateVariants` | Generates and publishes AI variant questions from an existing question |
| `ai` | `composeMockExam` | AI exam assembly (with a local balanced selection as fallback when the bank is short) |
| `practice` | `saveResponse`, `selectPaperAttachments`, `saveInkResponse`, `getInkResponse` | Three answer forms and versioned responses |
| `backup` | `export`, `selectForRestore`, `restore(token)` | Local backup and restore |
| `app` | `openExternal(url)` | Restricted external link opening |

The authoritative input/output types are in `electron/types.ts`; don't duplicate the structures in the UI. Key AI types include `AiProviderConfigInput`, `AiAssessmentPrepareInput`, `AiAssessmentPreview`, `AiAssessmentRunResult`, `TutorPrepareInput` and `TutorPreview`.

## AI protocol and security boundaries

Providers use the OpenAI-compatible HTTPS `chat/completions` form. Config fields are `providerLabel`, `baseUrl`, `model`, the optional `apiKey` and `enabled`. API keys go only into secure storage, and both the list and the preloaded state are redacted. Saving config never uploads study material.

The scoring flow must follow: choose session/response → `prepareAssessment` → show the problem statement, answer, full marks, attachments and disclosure → explicit user confirmation → `runAssessment(authorizationToken)` → validate the structured response → write `origin="ai"`, `status="draft"` → human confirmation by the user → only then enter the report. Tokens are short-lived; the current preview shows a ten-minute limit. Never treat an AI draft as a confirmed score.

The Tutor flow likewise first prepares a send scope preview locally (`prepareTutor` doesn't go online), and calls `runTutor` only after the user confirms in the panel; follow-ups (`askTutor`) are sent by the user one at a time, naturally authorized per use. Tutor plans should keep at least three methods and support session follow-ups; never claim "the AI has already solved one of the user's problems" without evidence of a real request.

## Data and migrations

The database file is:

```text
<app.getPath("userData")>/my-euclid.sqlite
```

`getDatabase(app)` now creates the parent directory first, then opens SQLite; all migrations are centralized in `electron/db/connection.ts` (`database.ts` is the facade barrel after the split by domain); don't create a second schema separately. The current data model covers at least: `source_documents`, `document_pages`, `import_jobs`, `question_drafts`, `subquestion_drafts`, `question_bank`, `practice_sessions`, `practice_responses`, `response_attachments`, `ink_layers`, `ink_strokes`, `assessment_records`, `assessment_evidence`, `assessment_mistakes`, `assessment_modules`, `ai_run_audits`, knowledge nodes/edges and IRT parameters.

When changing the schema, write the migration logic first, then regress with a temporary directory; never run a destructive migration on the user's database. Backup and restore must keep the hash manifest and the automatic restore point.

## Acceptance matrix

### Verified in the sandbox

`pnpm check` has no TypeScript errors; `pnpm build:electron` succeeds; running `inspect-local-archive.mjs` on an empty temporary userData directory succeeds and returns a summary of 0; the SQLite ABI, archiving, backup, handwriting, scoring, AI config, question bank, mock exam, adaptive and Tutor regression scripts all pass.

### Observed on the user's Apple Silicon Mac

The arm64 build, DMG layout and integrity checks pass; the app once had preload ESM/CJS incompatibility, resource path and first-screen 404 problems, which are fixed; the signing output shows an Apple Development certificate. But `spctl --assess` is rejected, so it can't currently be treated as a notarized public release package. The AI service in the browser preview is demo mode and doesn't represent the real AI network path.

### Still needs confirmation on the user's side

The user needs to pull the latest commit and run the inspector to confirm the default userData path and the actual summary of the three documents; complete one user-initiated authorization, structured draft and human confirmation with real Agnes AI/a compatible provider; and produce a directly distributable DMG with Developer ID Application and notarization.

## Execution order for the next AI

Step one: only run `git status`, `git log -5`, `git remote -v` and `pnpm check`, confirming there are no template leftovers. Step two: read this file, `docs/PROJECT-DEVELOPMENT-ARCHIVE.md`, `docs/MACOS-ARM64-ACCEPTANCE-RECORD.md`, `electron/preload.ts` and `electron/database.ts`. Step three: run the offline regressions without connecting to real AI. Step four: if handling the user's Mac data, use only the count summary from `inspect-local-archive.mjs`. Step five: before any new feature, add an entry to `todo.md`, and mark it as soon as the feature is done. Step six: once code, tests and docs are all done, save a checkpoint, then report to the user.

## Currently suggested first follow-up task

The first follow-up task is "complete the last-mile release acceptance", not adding new modules: update the outdated status text in `docs/DEVELOPMENT.md`; add explicit `first_run`, `empty_archive`, `permission_denied` and `database_corrupt` states to the inspector; verify the existing imported documents on the user's Mac; and finally rebuild, sign, notarize and record the version.

## Facts that shouldn't be misread

The repository contains early doc passages that may still say AI or IRT will be "implemented later". These passages are development history and shouldn't override the current code and regression evidence, but neither can local mock regressions be written up as real user AI results. The correct state is: the core protocols and local implementation are done, while real services and notarized distribution still need final evidence on the target device.

## Reference files

[1]: `../electron/preload.ts` — IPC contract  
[2]: `../electron/main.ts` — IPC registration and desktop runtime  
[3]: `../electron/database.ts` — SQLite and migrations  
[4]: `../electron/types.ts` — Shared domain input/output types  
[5]: `../scripts/verify-macos-arm64.sh` — arm64 acceptance  
[6]: `../scripts/inspect-local-archive.mjs` — local archive inspector  
[7]: `./PROJECT-DEVELOPMENT-ARCHIVE.md` — project summary and redevelopment plan  
[8]: `./MACOS-ARM64-ACCEPTANCE-RECORD.md` — real-device acceptance record

[1] [2] [3] [4] [5] [6] [7] [8]
