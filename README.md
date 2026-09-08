# My Euclid

**My Euclid** is a personal macOS prep client for the Euclid Mathematics Contest. It turns problem documents you hold locally into a traceable, splittable, taggable, trainable dataset, and puts online answers and uploaded paper answers into one loop of scoring, analysis and review.

> 当前仓库已提供 **Electron 桌面壳、SQLite 本地归档与 React 工作台**。桌面模式已接入资料选择、原件复制归档、文本层提取、图片 OCR、扫描 PDF 页图渲染、人工审核、区域框选与局部 OCR；自动切分建议、AI 判卷和 IRT 训练仍将在后续迭代接入。

## Confirmed product capabilities

| Area | Capability |
| --- | --- |
| **题源** | 拖拽导入 PDF、扫描 PDF、图片、文本；导入文件夹；由 URL 导入。原件永久本地保留，并和切分结果建立页码与区域回链。 |
| **重构** | 云端 AI 在用户主动启用后执行 OCR，建议“大题—小问”边界与多维标签；用户可审核、批量修改、撤销。 |
| **Answering** | Supports keyboard LaTeX, a handwriting board, and photo or scan uploads of paper answers; multiple answers in different forms coexist on a timeline under the same question. |
| **Training** | Single-question training, tag filtering, deep focused training, and strict 2.5-hour full Euclid mock exams. |
| **Feedback** | AI estimated scores, scoring points and rationales, error cause analysis, three or more solutions, links to similar problems, variant follow-ups, and full answer sheet reports. |
| **Analysis** | Question type and module statistics, an ability radar, long-term progress curves, and IRT-driven knowledge dependencies and adaptive training. |
| **Migration** | Import/export of the question bank, tags, training history, reports, attachment indexes and local user config. |

## Documentation

| Document | Contents |
| --- | --- |
| [Product spec](./docs/PRD.md) | Goals, feature boundaries, user flows and acceptance criteria. |
| [System architecture](./docs/ARCHITECTURE.md) | Electron, React, the local database, AI calls and security boundaries. |
| [Data model](./docs/DATA-MODEL.md) | Entity relationships for sources, questions, parts, answers, scores, tags and IRT. |
| [Import/export spec](./docs/IMPORT-EXPORT.md) | Local files, URLs, paper answers and backup archive formats. |
| [OCR and review workflow](./docs/OCR-REVIEW.md) | PDF/image page previews, local OCR auditing, human text revision and question/part split confirmation. |
| [Unified answering and local migration](./docs/LOCAL-MIGRATION.md) | Answer versions, answer attachments, backup packages, preflight and restore boundaries. |
| [Handwritten answers and replay](./docs/INK-CANVAS.md) | Layers, strokes, SVG snapshots, replay and local backup and restore. |
| [Auditable scoring and reports](./docs/ASSESSMENT-REPORT.md) | Local scoring, scoring criteria, error causes, module breakdowns, report aggregation and the AI integration boundary. |
| [Secure AI service config](./docs/AI-SECURITY.md) | macOS Keychain key isolation, redacted state, backup exclusion and the explicit authorization boundary. |
| [Per-use authorized AI grading](./docs/AI-ASSESSMENT.md) | Model discovery, send scope review, one-time authorization, structured scoring drafts and local auditing. |
| [Development notes](./docs/DEVELOPMENT.md) | How to run the current prototype and the later DMG packaging route. |

## Running the current version

```bash
pnpm install
pnpm dev
```

Open the dev server address in a browser to see a preview of the "Euclid Archive" workbench. The browser preview never touches local documents; to verify real local archiving, launch Electron with `pnpm dev:desktop`.

Local regression verification covers archiving, PDF/image OCR, scanned PDF page rendering, area OCR, handwriting, and backup and restore. After building the desktop app, run `pnpm exec electron --runAsNode scripts/verify-region-ocr.mjs /tmp/euclid-region-ocr-scan-sample.pdf` to verify area OCR; the PDF fixture can be generated with `pandoc scripts/fixtures/region-ocr-scan-sample.md -o /tmp/euclid-region-ocr-scan-sample.pdf` (needs pandoc installed locally).

## Privacy and document boundaries

My Euclid is a personal local tool. Question bank files, question splits, answers, reports and training records stay local by default. Only when the user actively clicks OCR, AI scoring, explanations or variant generation is the material needed for that task sent to the AI service the user configured. The product never publicly distributes documents the user imports.
