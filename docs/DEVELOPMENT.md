# Development Notes

## Current stage

仓库目前包含 React 工作台原型，用于固定交互信息架构与视觉语言。它还不是完整的 Electron 应用，不会在此阶段假装实现本地 SQLite、摄像头、OCR 或 AI 判卷。

## Running locally

```bash
pnpm install
pnpm dev
```

## Later desktop roadmap

1. 将当前 React 应用迁入 Electron 主进程与预加载脚本架构。
2. 在 Electron 主进程实现受限 IPC：文件选择、受控文件读写、摄像头、Keychain 和导入导出。
3. 引入 SQLite 与迁移文件，实现文档、题目、作答、评分与 IRT 数据结构。
4. Generate an Apple Silicon DMG with `electron-builder --mac dmg --arm64`, verifying it separately in the unsigned install, signing and notarization stages.

## Quality baseline

Every new feature needs keyboard accessibility, import failure handling, AI request status and an undo path. All local file operations must run in the restricted IPC layer, and the renderer must never get arbitrary file system permissions.
