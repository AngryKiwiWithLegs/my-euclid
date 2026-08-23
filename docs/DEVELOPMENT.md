# Development Notes

## Current stage

仓库现已包含 Electron 桌面壳、受限预加载 API、SQLite 本地数据库与真实资料归档。React 工作台中的“导入资料”和“上传纸质答卷”在 Electron 模式下会调用 macOS 原生文件选择器，将用户选择的文件复制到应用私有档案目录，并创建可持久化的审核任务。题号自动识别、摄像头、AI 判卷与 IRT 训练仍是后续功能，不会在本版本中被误表述为已完成。

Page-level local text extraction, image OCR, human OCR revision and question/part split confirmation are now implemented. Scanned PDFs are rendered locally page by page by PDF.js into page previews; reviewers can drag to select any area and call local Tesseract to recognize it again. Area coordinates, crop hashes, thumbnails, text and status are all saved as separate audit records, and content enters the official OCR text only after a human clicks “Use text” and saves the page.

The training page now saves keyboard answers, handwriting and paper answer attachments as separate versions under the same training session. In desktop mode, leaving the input box writes a draft; “Save draft” and “Submit and analyze” each create a traceable version record. Paper answers are imported through the native file picker and copied into the private archive directory.

The local backup entry point generates `*.myeuclid-backup.zip`. Backups contain the SQLite database, original source files, answer attachments and a manifest with SHA-256; before restoring, a file path and hash preflight must complete. Restoring uses an overwrite-and-replace strategy, and the main process first creates an automatic restore point of the current archive. For end-to-end verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-practice-backup.mjs`.

The training page's “Handwriting board” now provides a Pointer Events canvas. It keeps layers, normalized stroke coordinates, pressure, relative time and SVG snapshots, and supports pen, eraser, undo, redo, clear and replay in stroke order. Saving creates a separate `handwritten` answer version; since all handwriting data lives in SQLite, existing backup and restore need no extra config. For end-to-end verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-ink-flow.mjs`.

The error evidence and reports pages are now driven by local score records. A score record contains the answer version link, total score, per-item scoring criteria, error causes and module breakdown; only confirmed scores enter the cumulative score rate, most recent score rate, module performance, error cause distribution and score trajectory. AI grading isn't connected yet: there's currently no user-configured service or key, so no fabricated AI conclusions are generated. For scoring and backup/restore verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-assessment-report.mjs`.

“AI 服务”独立页面仅在目标 macOS 上、Electron Keychain 可用时启用。小明可自行维护多个 OpenAI 兼容 HTTPS 服务、模型和默认提供商；密钥始终加密保存在应用私有 `secure/` 目录，预加载桥只返回脱敏状态，且配置不在 SQLite 或 `.myeuclid-backup.zip` 内。当前仍不执行真实网络判卷：保存、启用或切换默认服务不会自动上传资料，真实请求需要在后续迭代中增加逐次授权和结构化响应审核。安全边界验证可运行：`pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-ai-config-security.mjs`。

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
```

## Later desktop roadmap

1. Connect confirmed questions, parts and in-page selection boundaries to official question bank entities and training problem statements.
2. Extend the SQLite migrations to put scoring criteria, error causes, reports and IRT entities in place.
3. Add camera capture through restricted IPC and macOS Keychain key storage, with AI requests triggered actively by the user.
4. Generate an Apple Silicon DMG with `electron-builder --mac dmg --arm64`, verifying it separately in the unsigned install, signing and notarization stages.

## Quality baseline

Every new feature needs keyboard accessibility, import failure handling, AI request status and an undo path. All local file operations must run in the restricted IPC layer, and the renderer must never get arbitrary file system permissions.
