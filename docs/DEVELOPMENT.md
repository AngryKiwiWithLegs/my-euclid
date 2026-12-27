# Development Notes

## Current stage

The repository now contains the Electron desktop shell, a restricted preload API, a local SQLite database and real document archiving. In Electron mode, “Import documents” and “Upload paper answers” in the React workbench call the native macOS file picker, copy the files the user selects into the app's private archive directory, and create persistent review tasks. Automatic question-number recognition and the camera are still future features; AI grading (per-use authorization), AI automatic review (off by default), interactive explanations and IRT adaptive training are implemented, and won't be misdescribed in this version as going beyond their actual boundaries.

Page-level local text extraction, image OCR, human OCR revision and question/part split confirmation are now implemented. Scanned PDFs are rendered locally page by page by PDF.js into page previews; reviewers can drag to select any area and call local Tesseract to recognize it again. Area coordinates, crop hashes, thumbnails, text and status are all saved as separate audit records, and content enters the official OCR text only after a human clicks “Use text” and saves the page.

The training page now saves keyboard answers, handwriting and paper answer attachments as separate versions under the same training session. In desktop mode, leaving the input box writes a draft; “Save draft” and “Submit and analyze” each create a traceable version record. Paper answers are imported through the native file picker and copied into the private archive directory.

The local backup entry point generates `*.myeuclid-backup.zip`. Backups contain the SQLite database, original source files, answer attachments and a manifest with SHA-256; before restoring, a file path and hash preflight must complete. Restoring uses an overwrite-and-replace strategy, and the main process first creates an automatic restore point of the current archive. For end-to-end verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-practice-backup.mjs`.

The training page's “Handwriting board” now provides a Pointer Events canvas. It keeps layers, normalized stroke coordinates, pressure, relative time and SVG snapshots, and supports pen, eraser, undo, redo, clear and replay in stroke order. Saving creates a separate `handwritten` answer version; since all handwriting data lives in SQLite, existing backup and restore need no extra config. For end-to-end verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-ink-flow.mjs`.

The error evidence and reports pages are now driven by local score records. A score record contains the answer version link, total score, per-item scoring criteria, error causes and module breakdown; only confirmed scores enter the cumulative score rate, most recent score rate, module performance, error cause distribution and score trajectory. AI grading isn't connected yet: there's currently no user-configured service or key, so no fabricated AI conclusions are generated. For scoring and backup/restore verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-assessment-report.mjs`.

The separate “AI services” page is enabled only on the target macOS, when the Electron Keychain is available. Users can maintain multiple OpenAI-compatible HTTPS services, models and a default provider themselves; keys are always encrypted and saved in the app's private `secure/` directory, the preload bridge returns only redacted state, and the config is never in SQLite or `.myeuclid-backup.zip`. Saving, enabling or switching the default service never uploads documents automatically; real grading first shows the send scope and is confirmed by the user each time, and AI output is written only to drafts awaiting review after structural validation. For security boundary verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-ai-config-security.mjs`.

The AI services page can now actively test connections and discover the model identifiers the provider returns. The error evidence page can generate a ten-minute send preview for a given problem statement and answer version; only clicking “Confirm sending and generate scoring draft” sends a single `chat/completions` request. The problem statement text, answer text and full marks are visible before sending, and paper attachments, scanned images or handwriting binary data aren't currently uploaded. A successful result is written, after local structural validation, to a score record with `origin=ai` and `status=draft`, still needing human confirmation to count in the report. For network call and structured draft verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-ai-runtime.mjs`.

“AI services” in the browser preview now uses an **interactive demo mode** for trying out the interface for adding, editing, enabling/disabling, switching the default and deleting services. Demo state is kept only in the current page's memory and resets on refresh; it never accepts or saves real API keys, and never runs connection tests, model discovery, real grading or uploads any training material. Desktop mode and the browser demo mode are isolated from each other.

## Running locally

```bash
pnpm install
pnpm dev
```

The command above only starts the browser preview, so it never requests local file permissions. To run desktop development mode, use:

```bash
pnpm dev:desktop
```

After building the SQLite native binding for Electron for the first time or changing the Electron version, run:

```bash
pnpm rebuild:native
```

To generate a DMG on an Apple Silicon Mac:

```bash
pnpm package:mac
bash scripts/check-mac-installer.sh
```

[RELEASING.md](./RELEASING.md) covers publishing it.

## Later desktop roadmap

1. Connect confirmed questions, parts and in-page selection boundaries to official question bank entities and training problem statements.
2. Extend the SQLite migrations to put scoring criteria, error causes, reports and IRT entities in place.
3. Add camera capture through restricted IPC and macOS Keychain key storage, with AI requests triggered actively by the user.
4. Generate an Apple Silicon DMG with `electron-builder --mac dmg --arm64`, verifying it separately in the unsigned install, signing and notarization stages.

## Quality baseline

Every new feature needs keyboard accessibility, import failure handling, AI request status and an undo path. All local file operations must run in the restricted IPC layer, and the renderer must never get arbitrary file system permissions.

## No contest questions in this repository

This repository is public, so it must not contain real contest questions or solutions, in code, tests, fixtures, documents or screenshots. Use made-up questions. The app downloads papers from the CEMC website onto the user's own Mac; they are never bundled with it.

## Interface language

Write interface copy in English and wrap it in `t("…")` from `client/src/lib/i18n.ts`; the Chinese copy goes into `client/src/lib/zh.ts` under the same English string. `tests/i18n.test.ts` fails when a string has no Chinese copy. Text that is stored in the database stays in English and is translated when shown, with `translateMessage`. The menu bar and system dialogs use `electron/native-text.ts`. The chosen language and appearance are saved in `preferences.json` in the app's data folder.
