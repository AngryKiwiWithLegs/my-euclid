# Current iteration: replace the “in preparation” placeholder modules

- [x] Change the left navigation from hint messages to real page routes or view switching.
- [x] Implement the question bank page with filterable questions, parts and tags.
- [x] Implement local demo flows for importing documents, uploading paper answers and creating a new online answer.
- [x] Implement the training session page, including the problem statement, timer, answer area and submission status.
- [x] Implement the error evidence page, including scoring rationale, error causes and the AI explanation entry point.
- [x] Implement the reports and trajectory page, including module analysis, the progress curve and a report summary.
- [x] Remove all “in preparation” placeholder copy, keeping only accurate notes about native capabilities not yet connected.
- [x] Complete type checks, the build and visual verification of the home page.
- [x] The current stable feature interface version has been committed and synced to the private GitHub repository; separate historical milestones aren't inferred.

# Next iteration: Electron local app foundation

- [x] Define restricted IPC channels, the file system access scope and the local database migration strategy.
- [x] Configure the Electron main process, preload script and development/production run commands.
- [x] Configure the local SQLite database and create the source, page and import job tables; question and part tables will be added in the OCR stage.
- [x] Implement local file selection, copy archiving, document metadata extraction and import job persistence.
- [x] Implement paper answer import, persisting the source file and the later question-number review task.
- [x] Connect the frontend import dialog to restricted Electron IPC and show real job status.
- [x] Complete Electron ABI SQLite, archive data flow, build and type check verification in the Linux build environment; the Apple Silicon GUI and DMG still need to be verified on the target Mac.
- [x] The current stable desktop foundation version has been committed and synced to the private GitHub repository; separate historical milestones aren't inferred.

# Next iteration: page-level OCR and split review

- [x] Create SQLite migrations for pages, questions, parts and review status, keeping links back to the original page numbers.
- [x] Create local page records for images and paper answers; create reviewable page task records for PDFs.
- [x] Implement local saving, manual editing and manual confirmation task status for OCR text; re-recognition will be added together with image annotation.
- [x] Implement creating, editing, deleting and confirming question and part drafts.
- [x] Extend the Electron preload API, exposing only documents awaiting review, pages and split save operations.
- [x] Implement the “Review workbench” page, supporting page-by-page viewing, editing OCR text and confirming questions/parts.
- [x] Write integration tests for the page, split and original link data flow.
- [x] Add review workflow docs and complete local verification of SQLite, archiving, PDF and image OCR.
- [ ] Specifically verify the review workbench interface and review workflow on the target Apple Silicon Mac; currently there are only code/offline regressions and general desktop records.

# Next iteration: unified answering and local migration

- [x] Create SQLite migrations for training sessions, answer records, answer content, attachments and restore audits.
- [x] Implement a unified answer save API where keyboard, handwriting notes and paper attachments can coexist; the handwriting canvas is still to be implemented.
- [x] Wire automatic drafts, submission, version status and paper answer attachment selection into the training page.
- [x] Design and implement a local backup package with the database, original documents, answer attachments and a checksum manifest.
- [x] Implement backup package selection, preflight, a restore point before overwriting and restore audit records.
- [x] Wire backup export, restore import and the overwrite confirmation interface into the workbench.
- [x] Write end-to-end tests for answer saving, attachment links, backup restore and integrity checks.
- [x] Update the usage docs and complete end-to-end tests for unified answering, attachment archiving and backup restore.
- [ ] Confirm the current desktop version is synced to the private GitHub remote, and specifically verify the desktop interface and DMG on the target Apple Silicon Mac; the current checkpoint is saved but the latest GitHub remote evidence still needs to be added.

# Next iteration: handwritten answers and replay

- [x] Create SQLite migrations for handwriting layers, stroke sequences, canvas snapshots and answer links.
- [x] Implement a Pointer Events handwriting canvas compatible with trackpads, mice and drawing tablets.
- [x] Implement pen width, eraser, undo, redo, clear and saving handwriting versions.
- [x] Implement local persistence of handwriting sequences, SVG snapshots and replay data in stroke order.
- [x] Wire handwritten answers into training sessions, original attachments, backup export and restore verification.
- [x] Write integration tests for handwriting saving, replay sequences and backup restore.
- [x] Update the usage docs and complete end-to-end verification of handwriting saving, replay sequences and backup restore.
- [ ] Confirm the current desktop version is synced to the private GitHub remote, and add a record of the handwriting flow on the target Apple Silicon Mac; currently there are only handwriting regressions and general real-device records.

# Next iteration: scanned PDF selection and local OCR

- [x] Extend the page asset model to safely generate previewable PDF/image page data.
- [x] Create area coordinate, cropped image, OCR text and review provenance records for local recognition.
- [x] Implement local rendering of PDF pages, image page loading and strictly validated area OCR IPC.
- [x] Implement the review page's page preview, drag-to-select areas, local re-recognition and text confirmation interaction.
- [x] Write integration tests for scanned PDF and image area OCR, verifying that links to originals and page numbers aren't broken.
- [x] Update the OCR review and development docs, and complete Linux build and regression verification.
- [x] Push to the private GitHub repository, and complete Linux build and regression verification.
- [ ] Specifically verify the PDF/image preview experience on the target Apple Silicon Mac; there's already evidence for area OCR, DMG builds and offline regressions.

# Next iteration: auditable grading and answer report foundation

- [x] Review answer versions, question documents and backup boundaries, and define a minimal audit model for local score records.
- [x] Create SQLite migrations and aggregate queries for scores, scoring rationale, error causes, module analysis and report summaries.
- [x] Implement restricted IPC that only allows reading, saving and manually confirming score records locally.
- [x] Wire real local score records, rationale and long-term metric empty states into the error evidence and reports pages.
- [x] Build end-to-end verification for score records → backup restore → report aggregation, and update the development docs.
- [x] Design the boundary for a user-triggered AI Provider and macOS Keychain key integration; no AI scores are generated or faked before a service is configured.
- [x] Push to the private GitHub repository, and complete the Linux build and full regression verification.
- [x] Existing Apple Silicon records cover score reports, the AI config flow and DMG build acceptance.

# Next iteration: AI grading secure config layer

- [x] Review the security behavior of Electron `safeStorage` with the macOS Keychain and in non-macOS development environments.
- [x] Define a minimal model for OpenAI-compatible service config, key isolation, grading authorization and config state.
- [x] Implement restricted IPC for encrypted key storage, saving service config, reading status and deletion.
- [x] Make sure keys never appear in SQLite, logs, the renderer, export packages or restore packages.
- [x] Wire AI service config and a per-grading active authorization entry point into error evidence; keep it uncallable when nothing is configured.
- [x] Write secure storage and backup exclusion tests, and update the development docs.
- [x] Push to the private GitHub repository, and complete the Linux build and full regression verification.
- [x] Existing Apple Silicon records cover the Keychain, service config, the per-use authorization boundary and the arm64 DMG.

# Next iteration: in-app multi-provider and model management

- [x] Migrate the single AI service config to a manageable multi-provider encrypted profile, keeping key isolation and the macOS restriction.
- [x] Support custom provider names, OpenAI-compatible HTTPS base addresses, model identifiers, enabled state and default provider switching.
- [x] Implement restricted IPC for adding, editing, deleting and switching the default provider, with the status interface never returning keys.
- [x] Add a dedicated “AI services” settings page with the service list, default selection, edit form, key updates and deletion.
- [x] Show the current default service and the per-use authorization boundary at the scoring entry point; no requests when nothing is configured or no default is chosen.
- [x] Write tests for multi-provider isolation, switching, editing, deletion and backup exclusion.
- [x] Update the docs, push to the private GitHub repository, and complete full Linux regression verification.
- [ ] Add real-device records on the target Apple Silicon Mac for adding, editing, switching the default and disabling/deleting multiple providers; there's already general evidence for the Keychain, the authorization boundary and the DMG.

# Next iteration: real AI grading with per-use authorization

- [x] Define the OpenAI-compatible call protocol for connection tests, model discovery, service timeouts and redacted errors.
- [x] Extend the secure provider profiles so keys are decrypted only briefly in the main process for HTTPS requests to the default service.
- [x] Implement model discovery and connection tests; the renderer only gets model identifiers, latency, status and redacted errors.
- [x] Build per-grading authorization: show a summary of the question, answer and scoring scope to be sent, and require explicit confirmation before calling the service.
- [x] Build strict structured scoring drafts, raw response summaries and audit records for AI output; never counted in the official report automatically.
- [x] Wire connection tests, model selection, authorization confirmation and draft review into the AI services page and the error evidence page.
- [x] Write tests against a local mock service for network calls, rejecting unauthorized calls, redacted errors and structured drafts.
- [x] Update the docs, push to the private GitHub repository, and complete full Linux regression verification.
- [x] Existing Apple Silicon records cover real service connections, per-use authorization, draft review and the arm64 DMG.

# Next iteration: clickable browser AI services demo

- [x] Identify the browser preview's `window.myEuclid` isolation path, keeping the desktop app's real config entry point unchanged.
- [x] Design in-memory demo providers, model selection and default switching, explicitly without real keys or network requests.
- [x] Implement a clickable AI services workbench in the browser preview with adding, editing, enabling/disabling, default switching and deletion.
- [x] Mark the browser demo mode's temporary nature, ignored keys and the boundary that real calls are unavailable.
- [x] Verify the build and type checks pass; real desktop regressions weren't involved, since only the renderer's browser branch changed.
- [x] Update the docs and push to the private GitHub repository, completing the browser preview review.
- [ ] Do a specific real-device recheck of the desktop branch after the browser AI demo branch change; general Keychain, real service connection and DMG evidence already exists.

# Final delivery roadmap: the complete My Euclid exam prep loop

- [x] Audit the existing PRD, data model and interface capabilities, form the final acceptance matrix, and avoid treating prototypes as finished capabilities.
- [x] Publish confirmed question/part drafts as official question bank records, keeping links to source pages, areas, tags and versions.
- [x] Implement full editing, filtering and question bank search for question tags, covering source, year, question number, topic, method, difficulty, estimated time, scoring points and error causes.
- [x] Implement the full 2.5-hour mock exam, exam assembly, answer timing, locking on hand-in and a unified scoring/report entry point.
- [x] Implement the topic dependency graph, question item parameters, personal ability estimates and adaptive training suggestions based on weaknesses and upstream dependencies.
- [x] Implement Socratic interactive explanations for wrong answers, supporting at least three methods, prerequisite knowledge, entry points, similar problems, variants and follow-ups, while keeping them user-triggered.
- [x] Connect the per-item difference review between AI grading drafts and human scores, evidence citations and the official report confirmation flow; drafts are never merged or counted in reports automatically.
- [x] Extend the full regression tests to cover the official question bank, mock exams, IRT, interactive explanations, AI review, backup restore and security boundaries.
- [x] Existing Apple Silicon automatic acceptance records cover document import, OCR, handwriting, the Keychain, service connections, mock exams and restore.
- [x] Built, installed and verified the Apple Silicon arm64 DMG; signing is Apple Development, and the notarization conditions and the `spctl rejected` boundary are recorded.
- [x] Update the final user guide, acceptance records, private GitHub repository and restorable version before announcing complete delivery.

# User-confirmed order: interactive explanations → difference review → Apple Silicon DMG

- [x] Complete per-use authorization for interactive explanations, three-method plans, Socratic follow-ups, similar problems and variant sessions, and verify local session auditing.
- [x] Complete the per-item difference, rationale citation and confirmation merge flow between AI scoring drafts and human scores; reports still use only confirmed scores.
- [x] Existing Apple Silicon automatic acceptance records cover document import, OCR, handwriting, the Keychain, service connections, interactive explanations, mock exams, restore and score review.
- [x] Built, installed and verified the arm64 DMG, and recorded the Apple Development signing, the Gatekeeper rejection and the non-notarized conditions.
- [ ] Update the final acceptance guide and confirm the latest commit is synced to the private GitHub remote; the checkpoint is saved, and evidence of the latest GitHub remote commit is still to be added.

## This round's real-device acceptance checklist (the target Apple Silicon Mac is reconnected)

- [x] Confirmed that this task can only complete building, installing and Keychain real-device verification through the terminal on the user's target Mac; mounting the folder alone isn't enough for these operations.
- [x] The user ran the repository's one-click acceptance script in the macOS terminal and provided redacted output; the results are written into the acceptance record.
- [x] Tried placing a copy of the acceptance script in the root of the connected My Euclid folder; the mounted write didn't sync to the target Mac, so it was delivered as a downloadable attachment instead.
- [x] The Apple Silicon acceptance tool was delivered with the repository scripts, and the redacted acceptance log from the target Mac has been received.
- [x] Checked the arm64 architecture, build tools, the private repository commit chain and the native SQLite dependency rebuild status.
- [x] Launched the desktop app on the target Mac and verified the Keychain, model discovery for the configured provider and the per-use authorization boundary; keys were never recorded or exported.
- [x] Ran and recorded real-device checks for local document import, OCR, handwriting, interactive explanations, AI draft/human difference review, mock exams and backup restore.
- [x] Built and verified the arm64 DMG: the target Mac passed core regressions, the DMG layout and the `hdiutil verify` integrity check; installation and launch testing still pending.
- [x] Fixed electron-builder 26's schema rejection of `build.mac.arch`; the target Mac rebuilt successfully, with the arm64 target specified by the `package:mac` CLI arguments.
- [x] Recorded the actual signing state: the app uses Apple Development signing with a timestamp; Gatekeeper assesses it as rejected, and Developer ID distribution signing and Apple notarization aren't currently used.
- [x] Investigated the launch problem where the app showed no window and no security prompt after installing the arm64 DMG on the target Mac; first collected the app's process state and recent crash reports, without reading the Keychain or API keys.
- [x] Fixed the Electron sandbox preload ESM format error and the absolute resource path error for the `file://` production page confirmed by real-device logs, and reverified the DMG's main window.
- [x] Fixed the DMG first-launch route 404 confirmed on the target Mac: the fixed arm64 DMG went straight into the workbench on first launch on the target Mac.
- [ ] Check Anges AI's official OpenAI-compatible config; enter the key only locally in My Euclid, verify Keychain persistence and model discovery, and never pass keys through chat or logs.
- [x] The user entered the Agnes AI config locally in My Euclid on the target Mac; the key was never passed through chat.
- [x] Agnes AI passed model discovery/the connection test in My Euclid on the target Mac.
- [x] Fully quit and reopened My Euclid on the target Mac; Agnes AI still shows as configured and the key isn't echoed, so Keychain persistence acceptance passed.
- [x] Combined the automatic regressions for interactive explanations, AI draft/human differences and backup restore into one target Mac terminal command; real AI requests still must be confirmed by the user each time.
- [x] The target Apple Silicon Mac ran and passed the one-click automatic acceptance: core local regressions, the interactive explanation mock chain, AI draft/human differences, confirmed report isolation, backup restore, the arm64 build, DMG layout and integrity checks.
- [x] Problem statement explanation and grading calls to real Agnes AI keep per-use user authorization; this privacy boundary was never bypassed by automated scripts.
- [x] Fixed saving confirmed question drafts: added explicit error messages and syncing draft IDs after saving; re-confirming already published questions now updates them in place, keeping the question bank source links.
- [x] Implemented the inactive avatar entry point as local user profile editing; the personal offline version doesn't need sign-up or sign-in to external accounts.
- [ ] Add three specific rechecks on the target Apple Silicon Mac for question draft confirmation, official publishing and saving the local user profile; code fixes and offline verification already exist.
- [x] Added a one-click way to locate and launch the installed app on the target Mac, so the user doesn't have to look for the DMG or the app manually in Finder.
- [x] Changed “Confirm and write to the question archive” in the empty-question state from silently disabled to a clickable guidance hint; still waiting for the target Mac to install the latest build.
- [x] Ran the full automatic acceptance on the latest version: build, type checks, import/OCR, question bank, answering, scoring, AI mocks, interactive explanations, difference review, mock exams, IRT, backup restore and a recheck of the arm64 packaging config all passed.
- [ ] Verify the names, page counts, OCR/review status and question publishing progress in the local archive of the three real documents the user imported on the target Mac; read only through the user's active export or state visible on the machine.
- [x] Added and verified a read-only local archive inspector script; the script never reads or uploads problem statements, answer content, attachments or AI keys.


# Final handoff and audit (2026-08-28)

- [x] Audited the private GitHub repository, remote main, key files and leftovers from the accidentally triggered web template.
- [x] Fixed the SQLite inspector failing on first run because the userData parent directory didn't exist.
- [x] Ran the TypeScript check, Electron build and core offline regressions.
- [x] Generated the overall project development archive `docs/PROJECT-DEVELOPMENT-ARCHIVE.md`.
- [x] Generated the next-AI handoff doc `docs/AI-HANDOFF.md`.
- [x] Generated the acceptance matrix `docs/ACCEPTANCE-MATRIX.md`.
- [x] Generated the size and token audit `docs/SIZE-AND-SCOPE-AUDIT.md`.
- [ ] Save the final checkpoint, and deliver the current completeness, GitHub integrity and remaining real-device/notarization items.

- [x] Fixed the one-click launch script: it checks `/Applications/My Euclid.app` first, and falls back to the `.app/.dmg` under the repository's `release/` when it can't find it.
- [x] Wrote the one-click launch path into `docs/MACOS-ARM64-ACCEPTANCE.md`, so the target Mac user doesn't have to look for the app manually in Finder.

- [x] Rewrote historical “feature interface/desktop foundation version pushed” entries that can't be traced individually into stable version sync conclusions backed by current commit evidence.
- [x] Recorded the current stable commit hash, remote branch consistency and key file existence in the handoff archive as Git audit evidence.
