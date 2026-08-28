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
- [ ] 推送审核工作流版本至 GitHub 私有仓库，并在目标 Mac 验证桌面界面。

# Next iteration: unified answering and local migration

- [x] Create SQLite migrations for training sessions, answer records, answer content, attachments and restore audits.
- [x] Implement a unified answer save API where keyboard, handwriting notes and paper attachments can coexist; the handwriting canvas is still to be implemented.
- [x] Wire automatic drafts, submission, version status and paper answer attachment selection into the training page.
- [x] Design and implement a local backup package with the database, original documents, answer attachments and a checksum manifest.
- [x] Implement backup package selection, preflight, a restore point before overwriting and restore audit records.
- [x] Wire backup export, restore import and the overwrite confirmation interface into the workbench.
- [x] Write end-to-end tests for answer saving, attachment links, backup restore and integrity checks.
- [x] Update the usage docs and complete end-to-end tests for unified answering, attachment archiving and backup restore.
- [ ] 推送 GitHub 私有仓库，并在目标 Apple Silicon Mac 验证桌面界面和 DMG 打包。

# Next iteration: handwritten answers and replay

- [x] Create SQLite migrations for handwriting layers, stroke sequences, canvas snapshots and answer links.
- [x] Implement a Pointer Events handwriting canvas compatible with trackpads, mice and drawing tablets.
- [x] Implement pen width, eraser, undo, redo, clear and saving handwriting versions.
- [x] Implement local persistence of handwriting sequences, SVG snapshots and replay data in stroke order.
- [x] Wire handwritten answers into training sessions, original attachments, backup export and restore verification.
- [x] Write integration tests for handwriting saving, replay sequences and backup restore.
- [x] Update the usage docs and complete end-to-end verification of handwriting saving, replay sequences and backup restore.
- [ ] 推送 GitHub 私有仓库，并在目标 Apple Silicon Mac 验证触控板与数位板笔迹体验。

# Next iteration: scanned PDF selection and local OCR

- [x] Extend the page asset model to safely generate previewable PDF/image page data.
- [x] Create area coordinate, cropped image, OCR text and review provenance records for local recognition.
- [x] Implement local rendering of PDF pages, image page loading and strictly validated area OCR IPC.
- [x] Implement the review page's page preview, drag-to-select areas, local re-recognition and text confirmation interaction.
- [x] Write integration tests for scanned PDF and image area OCR, verifying that links to originals and page numbers aren't broken.
- [x] Update the OCR review and development docs, and complete Linux build and regression verification.
- [x] Push to the private GitHub repository, and complete Linux build and regression verification.
- [ ] 在目标 Apple Silicon Mac 验证 PDF/图片预览、区域 OCR 与 DMG 打包体验。

# Next iteration: auditable grading and answer report foundation

- [x] Review answer versions, question documents and backup boundaries, and define a minimal audit model for local score records.
- [x] Create SQLite migrations and aggregate queries for scores, scoring rationale, error causes, module analysis and report summaries.
- [x] Implement restricted IPC that only allows reading, saving and manually confirming score records locally.
- [x] Wire real local score records, rationale and long-term metric empty states into the error evidence and reports pages.
- [x] Build end-to-end verification for score records → backup restore → report aggregation, and update the development docs.
- [x] Design the boundary for a user-triggered AI Provider and macOS Keychain key integration; no AI scores are generated or faked before a service is configured.
- [x] Push to the private GitHub repository, and complete the Linux build and full regression verification.
- [ ] 在目标 Apple Silicon Mac 验证评分报告、AI 服务配置流程与 DMG 打包。

# Next iteration: AI grading secure config layer

- [x] Review the security behavior of Electron `safeStorage` with the macOS Keychain and in non-macOS development environments.
- [x] Define a minimal model for OpenAI-compatible service config, key isolation, grading authorization and config state.
- [x] Implement restricted IPC for encrypted key storage, saving service config, reading status and deletion.
- [x] Make sure keys never appear in SQLite, logs, the renderer, export packages or restore packages.
- [x] Wire AI service config and a per-grading active authorization entry point into error evidence; keep it uncallable when nothing is configured.
- [x] Write secure storage and backup exclusion tests, and update the development docs.
- [x] Push to the private GitHub repository, and complete the Linux build and full regression verification.
- [ ] 在目标 Apple Silicon Mac 验证 Keychain、服务配置、实际授权判卷与 arm64 DMG。

# Next iteration: in-app multi-provider and model management

- [x] Migrate the single AI service config to a manageable multi-provider encrypted profile, keeping key isolation and the macOS restriction.
- [x] Support custom provider names, OpenAI-compatible HTTPS base addresses, model identifiers, enabled state and default provider switching.
- [x] Implement restricted IPC for adding, editing, deleting and switching the default provider, with the status interface never returning keys.
- [x] Add a dedicated “AI services” settings page with the service list, default selection, edit form, key updates and deletion.
- [x] Show the current default service and the per-use authorization boundary at the scoring entry point; no requests when nothing is configured or no default is chosen.
- [x] Write tests for multi-provider isolation, switching, editing, deletion and backup exclusion.
- [x] Update the docs, push to the private GitHub repository, and complete full Linux regression verification.
- [ ] 在目标 Apple Silicon Mac 验证 Keychain、多提供商服务管理、逐次授权判卷与 arm64 DMG。

# Next iteration: real AI grading with per-use authorization

- [x] Define the OpenAI-compatible call protocol for connection tests, model discovery, service timeouts and redacted errors.
- [x] Extend the secure provider profiles so keys are decrypted only briefly in the main process for HTTPS requests to the default service.
- [x] Implement model discovery and connection tests; the renderer only gets model identifiers, latency, status and redacted errors.
- [x] Build per-grading authorization: show a summary of the question, answer and scoring scope to be sent, and require explicit confirmation before calling the service.
- [x] Build strict structured scoring drafts, raw response summaries and audit records for AI output; never counted in the official report automatically.
- [x] Wire connection tests, model selection, authorization confirmation and draft review into the AI services page and the error evidence page.
- [x] Write tests against a local mock service for network calls, rejecting unauthorized calls, redacted errors and structured drafts.
- [x] Update the docs, push to the private GitHub repository, and complete full Linux regression verification.
- [ ] 在目标 Apple Silicon Mac 验证真实服务、逐次授权判卷、草案审核与 arm64 DMG。

# Next iteration: clickable browser AI services demo

- [x] Identify the browser preview's `window.myEuclid` isolation path, keeping the desktop app's real config entry point unchanged.
- [x] Design in-memory demo providers, model selection and default switching, explicitly without real keys or network requests.
- [x] Implement a clickable AI services workbench in the browser preview with adding, editing, enabling/disabling, default switching and deletion.
- [x] Mark the browser demo mode's temporary nature, ignored keys and the boundary that real calls are unavailable.
- [x] Verify the build and type checks pass; real desktop regressions weren't involved, since only the renderer's browser branch changed.
- [x] Update the docs and push to the private GitHub repository, completing the browser preview review.
- [ ] 在目标 Apple Silicon Mac 再次验证桌面端 Keychain、真实服务与 arm64 DMG 分支。

# Final delivery roadmap: the complete My Euclid exam prep loop

- [x] Audit the existing PRD, data model and interface capabilities, form the final acceptance matrix, and avoid treating prototypes as finished capabilities.
- [x] Publish confirmed question/part drafts as official question bank records, keeping links to source pages, areas, tags and versions.
- [x] Implement full editing, filtering and question bank search for question tags, covering source, year, question number, topic, method, difficulty, estimated time, scoring points and error causes.
- [x] Implement the full 2.5-hour mock exam, exam assembly, answer timing, locking on hand-in and a unified scoring/report entry point.
- [x] Implement the topic dependency graph, question item parameters, personal ability estimates and adaptive training suggestions based on weaknesses and upstream dependencies.
- [x] Implement Socratic interactive explanations for wrong answers, supporting at least three methods, prerequisite knowledge, entry points, similar problems, variants and follow-ups, while keeping them user-triggered.
- [x] Connect the per-item difference review between AI grading drafts and human scores, evidence citations and the official report confirmation flow; drafts are never merged or counted in reports automatically.
- [x] Extend the full regression tests to cover the official question bank, mock exams, IRT, interactive explanations, AI review, backup restore and security boundaries.
- [ ] 在目标 Apple Silicon Mac 验证资料导入、OCR、笔迹、Keychain、真实服务、模考和数据恢复。
- [ ] 构建、安装并验证 Apple Silicon arm64 DMG；完成签名/公证条件说明或实际签名公证。
- [x] Update the final user guide, acceptance records, private GitHub repository and restorable version before announcing complete delivery.

# User-confirmed order: interactive explanations → difference review → Apple Silicon DMG

- [x] Complete per-use authorization for interactive explanations, three-method plans, Socratic follow-ups, similar problems and variant sessions, and verify local session auditing.
- [x] Complete the per-item difference, rationale citation and confirmation merge flow between AI scoring drafts and human scores; reports still use only confirmed scores.
- [ ] 在目标 Apple Silicon Mac 验证资料导入、OCR、笔迹、Keychain、真实 AI 服务、互动讲解、模考、恢复与评分审核。
- [ ] 构建、安装并验证 arm64 DMG，记录签名/公证实际状态与未完成条件。
- [ ] 更新最终验收手册、推送私有仓库并保存可恢复交付版本。

## This round's real-device acceptance checklist (the target Apple Silicon Mac is reconnected)

- [ ] 确认已挂载文件夹之外的目标 Mac 终端执行通道可用；仅文件夹连接不足以执行本机构建、安装和 Keychain 验证。
- [ ] 若 Manus 仅提供文件夹挂载，则由用户在 macOS“终端”执行仓库内一键验收脚本，并提供脱敏输出用于验收记录。
- [x] Tried placing a copy of the acceptance script in the root of the connected My Euclid folder; the mounted write didn't sync to the target Mac, so it was delivered as a downloadable attachment instead.
- [ ] 以可下载脚本附件交付 Apple Silicon 验收工具，并等待目标 Mac 脱敏执行日志。
- [ ] 核查 arm64 架构、Node/pnpm 版本、私有仓库提交 `cc6027d` 与原生 SQLite 依赖重建状态。
- [ ] 启动桌面端并完成 Keychain 可用性、已配置真实提供商的模型发现与逐次授权边界验证；不记录或导出密钥。
- [ ] 执行本地资料导入、OCR、笔迹、互动讲解、AI 草案/人工差异审核、模考与备份恢复的实机检查，并记录结果。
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
- [ ] 在目标 Apple Silicon Mac 拉取修复版，复验题目草案确认、正式发布和本地使用者资料保存。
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
