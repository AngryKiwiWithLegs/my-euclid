# Current iteration: replace the “in preparation” placeholder modules

- [x] Change the left navigation from hint messages to real page routes or view switching.
- [x] Implement the question bank page with filterable questions, parts and tags.
- [x] Implement local demo flows for importing documents, uploading paper answers and creating a new online answer.
- [x] Implement the training session page, including the problem statement, timer, answer area and submission status.
- [x] Implement the error evidence page, including scoring rationale, error causes and the AI explanation entry point.
- [x] Implement the reports and trajectory page, including module analysis, the progress curve and a report summary.
- [x] Remove all “in preparation” placeholder copy, keeping only accurate notes about native capabilities not yet connected.
- [x] Complete type checks, the build and visual verification of the home page.
- [ ] 提交本轮功能界面并推送 GitHub 私有仓库。

# Next iteration: Electron local app foundation

- [x] Define restricted IPC channels, the file system access scope and the local database migration strategy.
- [x] Configure the Electron main process, preload script and development/production run commands.
- [x] Configure the local SQLite database and create the source, page and import job tables; question and part tables will be added in the OCR stage.
- [x] Implement local file selection, copy archiving, document metadata extraction and import job persistence.
- [x] Implement paper answer import, persisting the source file and the later question-number review task.
- [x] Connect the frontend import dialog to restricted Electron IPC and show real job status.
- [x] Complete Electron ABI SQLite, archive data flow, build and type check verification in the Linux build environment; the Apple Silicon GUI and DMG still need to be verified on the target Mac.
- [ ] 提交本轮桌面基础版本并推送 GitHub 私有仓库。
