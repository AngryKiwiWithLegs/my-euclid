# My Euclid Code Quality Audit Report

Audit date: 2026-09-27
Audit scope: `electron/` (all 12 main-process files), `client/src/` (all business code except the shadcn-generated code in `components/ui/`), build config, consistency between `docs/` and the implementation, and the `scripts/` regression scripts.
Audit method: read all of the roughly 2,900 backend lines and the core frontend files; `tsc --noEmit` actually passes; exploratory conclusions were spot-checked one by one with grep (dead code, overlong lines, unused dependencies and so on were all double-checked).

---

## 1. Overall conclusion

**Overall: 6.5 / 10 (by an "elegance" standard).** This is a project where "the backend is far better than the frontend".

| Dimension | Score | One-line conclusion |
| --- | --- | --- |
| Electron backend (data/IPC/AI) | 8 / 10 | Boundary validation, transactions, encryption and audit discipline are close to exemplary; the main problem is the monolithic `database.ts` |
| React frontend (business code) | 5 / 10 | Excellent type contracts, but there are monolithic components, a cluster of confirmed dead code, a bridge layer with zero encapsulation, and one feature-level defect where the question bank link is broken |
| Security | 8 / 10 | Renderer sandbox, parameterized SQL, key encryption and path traversal protection are all in place; points lost because "automatic AI review after import" is on by default, conflicting with the privacy promise |
| Engineering | 7 / 10 | strict TypeScript with zero errors, 16 real regression scripts; Prettier is configured but never run, and the dependency list is badly overloaded |
| Docs | 7 / 10 | Unusually good in quantity and honesty; but already an iteration behind the code, with internal contradictions |
| Type safety | 9 / 10 | Zero `any` and zero `@ts-ignore` in business code; the IPC contract in `my-euclid.d.ts` is the project's biggest highlight |

Product completeness relative to the PRD vision is about **70–75%**: local archiving, the OCR review pipeline, mock exams, AI grading/explanations and IRT recommendations really work (with triple evidence: code + 16 regression scripts + real-device acceptance records); KaTeX math rendering, direct question bank → single-question training, and folder/URL import are still gaps.

---

## 2. Architecture assessment

The architecture choices are restrained and self-consistent: Electron (arm64) + React 19 + Vite 7 + better-sqlite3 + Tesseract.js + pdf.js + sharp, with AI going through an OpenAI-compatible API. The **local-first, cloud-on-demand** boundary has a real foothold in the data model layer (the `ai_run_audits` audit table, and `assessment_records.origin/status` distinguishing AI drafts from human confirmation), not just a verbal promise.

Two reservations:

1. **Docs and code disagree on the architecture**: `docs/ARCHITECTURE.md` says "SQLite + Drizzle ORM (planned)" and "KaTeX / MathJax", while `docs/AI-HANDOFF.md` explicitly says "don't introduce Drizzle", and there's no KaTeX in the code at all. The architecture doc should describe the current state.
2. **The renderer has no data layer**: no zustand/react-query; all 45 `useState` are local, and the `notify` callback crosses three component layers. Bearable at the current size (about 4,500 lines of business code), but `Home.tsx` has reached the tipping point (see §4).

---

## 3. Backend quality analysis (electron/, about 2,900 lines)

### 3.1 The parts worth calling exemplary

- **IPC boundary validation discipline**: `main.ts` gives every handler handwritten validation functions such as `requireLocalId` (a UUID format allowlist), `requireNormalizedRect` and `requireAssessment`, with explicit limits on input length/count/value ranges (for example 500,000 characters of OCR text, 4,000 handwriting strokes).
- **Fully parameterized SQL**: no SQL injection surface from string concatenation anywhere in the 867-line `database.ts`; all 30 tables have `CHECK` constraints and cascading foreign keys; migrations step forward with `PRAGMA user_version`, idempotent and auditable.
- **Key handling** (`ai-config.ts`): encrypted with `safeStorage` and written to `secure/ai-provider-config.bin` (0600 permissions + tmp/rename atomic write); the renderer only sees a redacted summary; non-macOS refuses to save outright. Strictly speaking this is "a file encrypted with a Keychain-derived key", not storing the key in a Keychain entry; the doc wording should be corrected.
- **AI authorization protocol** (`ai-runtime.ts`): one-time authorization tokens + 10-minute expiry + burn after use; the scoring JSON returned by the AI gets structural validation (the scoring criteria must add up to the total score, an allowlist of error cause categories, at least three solutions), and anything non-compliant is rejected; every call is recorded in `ai_run_audits`. AI grading only produces `origin='ai', status='draft'` drafts, never counted directly in reports.
- **Robustness details**: retries in `ai-authoring.ts` (3 attempts + backoff + 2.5s throttling), page-by-page retries when chunked splitting fails, and whole-page fallback archiving; `backup.ts` leaves a restore point in `recovery/` before restoring, verifies each file against the manifest SHA-256, and `validateEntryName` prevents path traversal.

### 3.2 Backend issue list

| Location | Issue | Level |
| --- | --- | --- |
| `electron/database.ts` (867 lines) | A single file carries the migrations for 30 tables + all CRUD + IRT math + tutor storage, the backend's only monolith. Suggest splitting by domain into schema/, questions/, assessment/ and adaptive/ modules | P2 |
| `electron/main.ts:163` | `review:save-question-drafts` doesn't validate `sourceDocumentId` with `requireLocalId` (every other handler does). And `saveQuestionDrafts` at `database.ts:482` doesn't check whether `page_id` belongs to that document, so in theory drafts could be attached to another document's pages. Low risk (local single user, parameterized SQL), but it breaks the project's own "validate every ID" discipline | P2 |
| `electron/main.ts:226` | `practice:get-ink-response` likewise doesn't validate `responseId` | P2 |
| `electron/ai-authoring.ts:23` | `ai-review.log` only appends and never rotates, growing without bound with long-term use | P3 |
| `electron/ai-runtime.ts:8,10` | The two Maps `authorizations`/`tutorAuthorizations` only delete entries "after use", so unused expired tokens stay in memory until the process exits (small amounts, no real harm) | P3 |
| `electron/ocr.ts:39` | Creates and destroys a Tesseract worker for every recognition; repeated initialization overhead is noticeable when batch-importing scans | P3 |
| `electron/main.ts` | No `setWindowOpenHandler` / `will-navigate` protection. It currently only loads local files and `openExternal` only allows HTTPS, so the risk is very low, but adding it is recommended as defense in depth | P3 |

---

## 4. Frontend quality analysis (client/src business code, about 4,000 lines + 900 lines of handwritten CSS)

### 4.1 Feature-level defects (user-visible)

**[P0] The question bank → single-question training link is broken.**
`PublishedQuestionLibrary.tsx:25` passes the real question bank ID to `openTraining(row.id)`, but `TrainingView` in `Home.tsx:267` uses `questions.find(q => q.id === initialId) ?? questions[0]`, falling back to the **hardcoded sample array** in `Home.tsx:77-81`. The result: clicking "Train" on any real question in the bank always shows the built-in demo problem ("Invariants in recurrences"), and the answer is also recorded under a demo referenceKey such as `E-2025-07b`, unrelated to the real question. Currently the only answer path that uses real questions is the full mock exam (`MockExamWorkspace` uses the question bank snapshot directly, implemented correctly).

**[P1] Automatic AI review after import is on by default, conflicting with the privacy promise.**
`autoOn` in `Home.tsx:151` defaults to "on" (true when missing from localStorage), and after an import finishes, `desktopImport` (`Home.tsx:459`) automatically triggers `runAutoReviewSilently` → `ai.autoReviewAll()`, sending the imported documents' OCR text **without per-use confirmation** to the configured AI service for proofreading, splitting and publishing. This directly violates the sidebar copy "AI requests are started by you" (`Home.tsx:93`) and the "AI never uploads automatically" acceptance item in `docs/AI-SECURITY.md` and `docs/AI-HANDOFF.md`, and is one of a class of systematic deviations represented by the "no longer a human checkpoint" comment in `TutorPanel.tsx:1`: **the latest batch of AI feature changes (automatic review, variants, exam assembly, explanations without confirmation) was never written back into the security docs**. Also note: with no AI service configured, every import shows an error toast "First choose ... in AI Services", an abrupt experience.

**[P1] User input in `QuestionPublishPanel.tsx:16` is silently reset.**
`useEffect(() => setMetadata(...), [sourceDocumentId, drafts])` depends on `drafts`, and every keystroke in the review panel produces a new `drafts` array reference → the source/topic/full marks already filled in the publish drawer are all reset. The publish drawer and the draft editor are visible on the same screen (`Home.tsx:257`), so this input loss can really be triggered. Fix: initialize depending only on `sourceDocumentId`.

**[P2] The placeholder name “Xiao Ming” leaked into user-facing copy.**
`AssessmentWorkspace.tsx:20` ("every real grading must still be confirmed actively by Xiao Ming") and `:79` ("entered manually by Xiao Ming"). It should be "you" or the local user's name.

**[P2] Promises a feature that doesn't exist.**
The answer area placeholder says "Formulas can use LaTeX syntax, such as \frac{a}{b}" (`Home.tsx:298`), but the project doesn't include KaTeX/MathJax, so `\frac{a}{b}` will be shown as raw text. For a math prep tool this is a core experience gap; at the very least the hint copy should be changed first.

### 4.2 Structure and maintainability

- **[P1] `Home.tsx` is a 473-line "single-file app"**, containing 16 component definitions: `SideNav`, `Dashboard`, `ReviewWorkbench` (120 lines + 13 useState + 6 async functions), `TrainingView`, `TrainingHub`, `ImportModal`, `BackupModal`, `TutorModal` and more. `TrainingHub` doesn't even have a tsx file of the same name, only an orphaned `TrainingHub.css`.
- **[P1] A cluster of confirmed dead code** (all verified by grep to have zero references):
  - The `EvidenceView` component at `Home.tsx:314-319` + the `evidenceItems` mock data at `:83-87` (real rendering goes through `EvidenceWorkspace` in `AssessmentWorkspace`);
  - `TutorModal` + the `tutorOpen` state at `Home.tsx:392-396` (`setTutorOpen(true)` has zero calls in the whole project);
  - `AiProviderPanel` at `AssessmentWorkspace.tsx:31-48` (the config UI is already handled by `AiProvidersWorkspace`);
  - The three hooks `hooks/useComposition.ts`, `useMobile.tsx` and `usePersistFn.ts`, 122 lines in total;
  - The sonner `Toaster` and `TooltipProvider` mounted in `App.tsx` (business code never calls `toast()`/Tooltip, and a custom `.toast` coexists with them);
  - The unused `NotebookPen` icon import at `Home.tsx:45`.
- **[P1] Zero encapsulation in the bridge layer**: the existence guard for `window.myEuclid` appears 87 times across 11 files (40 times in `Home.tsx` alone). With no `lib/api.ts`, error handling can't be unified or mocked, and renaming a preload channel means editing 10 scattered files.
- **[P1] Four kinds of error-handling gaps**: ① no handling at all — `Home.tsx:202-209` (saving OCR has no try/catch and no double-click protection), `Home.tsx:436-439`, `MockExamWorkspace.tsx:16`, `AssessmentWorkspace.tsx:25`, `AssessmentDiffPanel.tsx:5`; once the bridge rejects, it's an unhandled rejection with no feedback in the interface; ② 20 word-for-word copies of the `try/setBusy/notify/finally` boilerplate; ③ form-level errors only get a 3.5-second toast, with no persistent inline display; ④ no logging/reporting at all.
- **[P2] Overlong single lines**: `AiProvidersWorkspace.tsx:37` has a single line of 7,199 characters, `AssessmentWorkspace.tsx:79` 6,645, `AdaptiveTrainingWorkspace.tsx:18` 5,502, `Home.tsx:472` 1,600+. Prettier is configured (printWidth 80) but has never been run, so git diffs and code review effectively don't work.
- **[P2] Display copy acting as a state machine**: `Home.tsx:64` has `type View = "Workbench" | "Question bank" | …`, and `:262/272` decide the answer format by the string `"Handwriting board"`. Changing button copy means touching logic branches.
- **[P2] Duplicate implementations**: `runAutoReview` and `runAutoReviewSilently` are twins (`Home.tsx:153-171` vs `441-455`); the "The browser preview doesn't access…" fallback JSX is copied 9 times; the `DesktopOnly` component is defined inside `AiProvidersWorkspace` but never reused; the `import-ledger` block is duplicated word for word twice inside `LibraryView`; `new Date(x).toLocaleString("zh-CN")` is scattered in 6 places.
- **[P2] Magic values**: localStorage keys hardcoded in several places (`my-euclid.auto-review` ×3, `my-euclid.local-user-name` ×2); the mock exam constants "10 questions / 150 minutes" scattered in 6 places; the `"E-2025-07b"` demo ID leaks into production logic (`Home.tsx:422/462`).

### 4.3 Performance

- **[P1] O(n²) full redraw in `InkCanvas.tsx:75-110`**: every `pointermove` triggers `setActiveStroke` → the effect runs `clearRect` and then replays all historical strokes + the current stroke. Long sessions (hundreds of strokes) will inevitably stutter. It should draw the current segment incrementally and stop redrawing finished strokes; the per-point array copy `[...points, p]` in `continueStroke` should also become `push` + a dirty flag.
- **[P1] Full re-render every second in `MockExamWorkspace.tsx:18`**: the timer sits at the top of the workspace, so while active it re-renders the whole tree, including the 100-question picker, every second. It should be shrunk into a separate `<MockClock>` component.
- **[P2] The three editable lists in `AssessmentWorkspace.tsx:79` use `key={index}`**: deleting a middle item misaligns the controlled inputs (`reOrdinal` only fixes the ordinal, not focus and input state).
- **[P3] Done right**: timers are all cleaned up, `OcrRegionSelector` uses pointer capture correctly, and the `cancelled` guard pattern at `Home.tsx:187-200` is correct (but not extended to the other 4 async setState calls).

### 4.4 Styling and accessibility

- **[P1] An offline app pulls in Google Fonts**: the `@import url('https://fonts.googleapis.com/...')` at `index.css:2` makes this "local-first" desktop app's first screen depend on the internet; offline or with a blocked network it blocks rendering or drifts to fallback fonts. It should be hosted locally.
- **[P2] Two styling systems side by side**: Tailwind v4 actually serves only the two files `NotFound.tsx` and `ErrorBoundary.tsx` (all ~900 lines of business styles are handwritten CSS, with 5 `!important`). As a result these two files show a shadcn blue-purple gradient + English copy ("Page Not Found", "An unexpected error occurred."), clashing with the "warm archive paper" Chinese design language.
- **[P2] Modals have no focus management**: they all have `role="dialog" aria-modal="true"` (good), but don't support closing with Esc and have no initial focus/focus return; the `more-button` at `Home.tsx:117` has an `aria-label` but no onClick — a decorative dead button.
- **[P3]** `body{min-width:1120px}` (`index.css:7`) declares the app desktop-only, contradicting the existing but unused `useIsMobile` hook; `prefers-reduced-motion` is covered, which deserves credit.

### 4.5 Dependency health

**[P1]** `components/ui/` has 52 shadcn components, of which business code actually uses only 4 (and two are useless mounts). 13+ production dependencies have no references in `client/src` or `electron/` (verified by grep): `recharts`, `framer-motion`, `react-hook-form`, `@hookform/resolvers`, `zod`, `axios`, `streamdown`, `embla-carousel-react`, `vaul`, `cmdk`, `input-otp`, `next-themes`, `react-day-picker`, `react-resizable-panels`, plus 20 `@radix-ui/*` packages mostly referenced only by unused ui components. Tree-shaking can save the bundle size, but they drag down installation, the security audit surface and upgrade costs.

---

## 5. Security audit conclusions

| Item | Status |
| --- | --- |
| Renderer isolation | ✅ `contextIsolation: true` + `sandbox: true` + `nodeIntegration: false` (`main.ts:137-143`) |
| SQL injection | ✅ Fully parameterized, no concatenation |
| IPC input validation | ✅ 36 of 38 handlers have explicit validation; 2 lack ID validation (see §3.2) |
| Key storage | ✅ safeStorage encryption + 0600 + atomic writes; never in SQLite or backup packages (backups contain only sqlite/archive/manifest; `secure/` is excluded) |
| AI transport boundary | ✅ HTTPS enforced, URLs without account information; grading/explanations send only text, explicitly never uploading attachments or images |
| Path traversal | ✅ Double validation with `validateEntryName` for backups + basename validation of archive file names (`review-media.ts:28-29`) |
| External links | ✅ Only HTTPS allowed (`main.ts:254-258`) |
| CSP | ⚠️ `index.html` has no CSP meta; it currently loads only local resources; suggest adding `default-src 'self'` as defense in depth |
| Privacy defaults | ⚠️ "Automatic AI review after import" is on by default + explanations skip confirmation, conflicting with the "per-use human authorization" boundary the docs promise (see §4.1) — the biggest security-vs-product contradiction in this project's narrative |

---

## 6. Documentation consistency (docs/ vs code)

- **Doc version gap**: the doc baseline stops at 2026-08-28 (`ACCEPTANCE-MATRIX.md`), while the code has moved on to September 15. The three capabilities `autoReviewAllDocuments`, `generateVariantQuestions` and `composeMockExamWithAi` provided by `ai-authoring.ts` (351 lines) are **not recorded at all** in docs/, and the IPC table in AI-HANDOFF also misses the three channels `ai:auto-review-all`, `ai:generate-variants` and `ai:compose-mock-exam`.
- **Internal contradictions**: `DEVELOPMENT.md:187` still says "AI grading and IRT training are still future features" (both are actually implemented); `AI-SECURITY.md` says "the current version doesn't send network scoring requests", contradicting `ai-runtime.ts`; ARCHITECTURE's Drizzle "plan" contradicts AI-HANDOFF's "Drizzle is forbidden".
- **Overstatements**: the root README's "Confirmed product capabilities" table lists "drag-and-drop import, folder import, URL import" as confirmed capabilities, while the code actually only has multiple-selection import in the system file picker (`archive.ts:27`).
- **Honest items (deserve credit)**: `PROJECT-DEVELOPMENT-ARCHIVE.md` and `SIZE-AND-SCOPE-AUDIT.md` proactively admit "core features about 90%, notarization and direct distribution about 30%", that Gatekeeper `spctl` is rejected, and that an accidentally triggered web template upgrade was rolled back; the PASS/PARTIAL/BLOCKED definitions in `ACCEPTANCE-MATRIX.md` are strict. This degree of self-review honesty is rare in personal projects.
- **Wording fix**: "keys are stored in the macOS Keychain" should become "keys are encrypted with a Keychain-derived key (safeStorage) and stored in a local file".

---

## 7. Engineering

- ✅ `tsc --noEmit` (strict) actually has zero errors; `tsconfig.node.json` enables `noUnusedLocals/noUnusedParameters`.
- ✅ 16 `scripts/verify-*.mjs` regression scripts genuinely cover the full chain: archiving, OCR, area recognition, handwriting, scoring, mock exams, backup, AI and IRT.
- ❌ The Prettier config exists but has never been run (the overlong lines are proof); suggest wiring `prettier --check` into CI or pre-commit.
- ❌ The `include` in `tsconfig.json` contains the nonexistent `shared/**/*` and `server/**/*` (template leftovers).
- ❌ No actual use of a unit test framework (vitest is in devDependencies but there are zero test files); the test strategy relies entirely on end-to-end verify scripts, with no faster feedback loop for pure functions (IRT updates, normalizeAssessment).
- ⚠️ `release/` packaging artifacts (hundreds of MB of Electron Framework) are mixed into the source directory and should be added to `.gitignore` (the project currently hasn't initialized git; handle this when initializing).

---

## 8. Issue priority summary

**P0 (functional errors users can hit directly)**
1. The question bank's "Train" button opens the sample problem, so real questions can't be trained individually (`Home.tsx:267` vs `PublishedQuestionLibrary.tsx:25`).
2. Publish drawer metadata is reset as you type (`QuestionPublishPanel.tsx:16`).

**P1 (structural risks / broken promises)**
3. "Automatic AI review after import" is on by default + explanations skip confirmation, violating the project's own privacy narrative; not recorded in the docs at all (`Home.tsx:151/441-455`, `TutorPanel.tsx:1`, `ai-authoring.ts`).
4. Break up the `Home.tsx` monolith + clean up the dead code cluster (EvidenceView/TutorModal/AiProviderPanel/the three hooks/useless mounts).
5. Build a `lib/api.ts` bridge layer + a `runWithBusy` async boilerplate, fixing 5 silent failures.
6. A big dependency cleanup (13+ unused production dependencies) + settle on one styling system + host Google Fonts locally.
7. Incremental drawing in `InkCanvas`; move the `MockExamWorkspace` timer down.
8. A major docs update (the three AI automatic review channels, the explanation protocol change, the Keychain wording, correcting the README capability table).

**P2 (experience and consistency)**
9. Clean up the "Xiao Ming" placeholder name; align the LaTeX hint copy with the actual rendering (bring in KaTeX or change the hint).
10. Decouple display copy from logic (the View/mode types), and consolidate constants into `lib/constants.ts`.
11. `key={index}` → stable IDs; add ID validation to 2 IPC handlers; CSP; rotate `ai-review.log`.
12. Split `database.ts` by domain; put Prettier into practice; clean up the phantom directories in `tsconfig`.

**P3**
13. Reuse the Tesseract worker; clean up expired entries in the authorization Maps; `setWindowOpenHandler`; modal focus management; delete the decorative `more-button`.

---

## 9. Closing remarks

This project shows a clear "bimodal" shape: **the backend is a textbook** — validation, transactions, encryption, auditing and regression scripts are all there, showing the author's real engineering respect for the product idea of "auditable scoring"; **the frontend looks like a construction site left after quickly laying out screens** — monolithic components, dead code, copy-paste and overlong lines coexist, and the latest batch of AI features quietly gave up the project's core selling point of "per-use authorization" for a smoother experience without writing it back into the docs.

If you had to rank a minimal change set: first fix the two P0s (the broken training link, the metadata reset), then make "automatic review" off by default and describe the boundaries of the three kinds of AI automation honestly in the docs, then do a big cleanup of dead code and dependencies. With those four things done, the project's engineering quality image can realign with its backend standard.
