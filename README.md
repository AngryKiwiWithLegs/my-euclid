# My Euclid

**My Euclid** is a personal macOS prep client for the Euclid Mathematics Contest. It turns problem documents you hold locally into a traceable, splittable, taggable, trainable dataset, and puts online answers and uploaded paper answers into one loop of scoring, analysis and review.

> 当前仓库提供的是 **React 桌面工作台原型与完整设计文档**。后续会以 Electron 封装、连接本地 SQLite、接入用户主动触发的 AI 能力，并打包为 Apple Silicon (`arm64`) DMG。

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
| [Development notes](./docs/DEVELOPMENT.md) | How to run the current prototype and the later DMG packaging route. |

## 运行当前原型

```bash
pnpm install
pnpm dev
```

浏览器打开开发服务地址即可查看“欧几里得档案室”工作台原型。作为桌面客户端运行与 DMG 打包的 Electron 配置将在后续迭代加入。

## Privacy and document boundaries

My Euclid is a personal local tool. Question bank files, question splits, answers, reports and training records stay local by default. Only when the user actively clicks OCR, AI scoring, explanations or variant generation is the material needed for that task sent to the AI service the user configured. The product never publicly distributes documents the user imports.
