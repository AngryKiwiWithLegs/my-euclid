# Development Notes

## Current stage

仓库现已包含 Electron 桌面壳、受限预加载 API、SQLite 本地数据库与真实资料归档的第一版实现。React 工作台中的“导入资料”和“上传纸质答卷”在 Electron 模式下会调用 macOS 原生文件选择器，将用户选择的文件复制到应用私有档案目录，并创建可持久化的审核任务。OCR、题号识别、摄像头、AI 判卷与 IRT 训练仍是后续功能，不会在本版本中被误表述为已完成。

页面级本地文本提取、图片 OCR、人工 OCR 修订以及题目/小问切分确认现已实现。扫描 PDF 的页面渲染和框选标注、摄像头拍摄、AI 判卷与 IRT 训练仍在后续范围内。

训练页现将键盘作答、手写板书说明与纸质答案附件保存为同一训练会话下的独立版本。桌面模式下，输入框失焦会写入草稿；“保存草稿”和“提交并分析”会分别创建可追溯的版本记录。纸质答案通过原生文件选择器导入并复制到私有档案目录。当前手写模式先保存板书说明；可绘制的数位板笔迹画布仍未实现。

The local backup entry point generates `*.myeuclid-backup.zip`. Backups contain the SQLite database, original source files, answer attachments and a manifest with SHA-256; before restoring, a file path and hash preflight must complete. Restoring uses an overwrite-and-replace strategy, and the main process first creates an automatic restore point of the current archive. For end-to-end verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-practice-backup.mjs`.

The training page's “Handwriting board” now provides a Pointer Events canvas. It keeps layers, normalized stroke coordinates, pressure, relative time and SVG snapshots, and supports pen, eraser, undo, redo, clear and replay in stroke order. Saving creates a separate `handwritten` answer version; since all handwriting data lives in SQLite, existing backup and restore need no extra config. For end-to-end verification run: `pnpm build:electron && pnpm exec electron --runAsNode scripts/verify-ink-flow.mjs`.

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

1. 为已归档的 PDF/图片添加本地 OCR、页码预览、题目和小问审核界面。
2. 扩展 SQLite 迁移，落地题目、小问、作答、评分、错题和 IRT 实体。
3. 加入受限 IPC 的摄像头拍照、数据导出与 macOS Keychain 密钥存储。
4. Generate an Apple Silicon DMG with `electron-builder --mac dmg --arm64`, verifying it separately in the unsigned install, signing and notarization stages.

## Quality baseline

Every new feature needs keyboard accessibility, import failure handling, AI request status and an undo path. All local file operations must run in the restricted IPC layer, and the renderer must never get arbitrary file system permissions.
