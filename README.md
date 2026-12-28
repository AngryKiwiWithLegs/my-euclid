# My Euclid

[![CI](https://github.com/AngryKiwiWithLegs/my-euclid/actions/workflows/ci.yml/badge.svg)](https://github.com/AngryKiwiWithLegs/my-euclid/actions/workflows/ci.yml)


**My Euclid** is a personal macOS prep client for the Euclid Mathematics Contest. It turns problem documents you hold locally into a traceable, splittable, taggable, trainable dataset, and puts online answers and uploaded paper answers into one loop of scoring, analysis and review.

## Download

Get the installer from the [latest release](https://github.com/AngryKiwiWithLegs/my-euclid/releases/latest). It needs a Mac with Apple silicon (M1 or later). The app isn't notarized by Apple, so the first launch takes one extra step: open it, close the message, then click **Open Anyway** in **System Settings → Privacy & Security**. This needs an administrator account. The [user guide](./docs/USER-GUIDE.md) covers the rest.

| Past papers by year | Question bank, dark |
| --- | --- |
| ![The workbench, with thirteen past papers to add](./docs/images/workbench.png) | ![The question bank with topics and difficulty](./docs/images/question-bank.png) |

> The repository currently provides an **Electron desktop shell, local SQLite archiving and a React workbench**. Desktop mode already supports document selection and original archiving, PDF text-layer extraction, image OCR (English), scanned PDF page rendering, human review, area selection and local OCR; AI automatic review (OCR proofreading, question splitting, tag suggestions; off by default, toggleable), per-use authorized AI grading, interactive explanations, variant authoring, AI exam assembly and IRT adaptive training are all implemented. Import uses multiple selection in the native macOS file picker; drag-and-drop, folder and URL import aren't implemented yet.

## Confirmed product capabilities

| Area | Capability |
| --- | --- |
| **Official papers** | Pick a year (2012–2015, 2018–2026) and the ten questions, diagrams and most official solutions are downloaded from the CEMC website into the bank, with typeset formulas and without AI or OCR. |
| **Sources** | Import PDFs, scanned PDFs, images and text through multiple selection in the system file picker. Originals are kept locally for good, with page and area links to the split results. (Drag-and-drop, folder and URL import aren't implemented yet.) |
| **Restructuring** | After the user explicitly turns it on, cloud AI proofreads OCR text, suggests "main problem—part" boundaries and multi-dimensional tags, and publishes drafts; users can revise and batch-edit in the review workbench. |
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
| [Releasing](./docs/RELEASING.md) | How an installer is built, checked and published, and what the signature does. |
| [User guide](./docs/USER-GUIDE.md) | Installation, features and privacy notes for everyday users. |
| [Code quality audit](./docs/CODE-AUDIT-2026-09-27.md) | The 2026-09 full code audit: scores, issue list and fix record. |

## Running the current version

```bash
pnpm install
pnpm dev
```

Open the dev server address in a browser to see a preview of the interface. The browser preview never touches local documents; to verify real local archiving, launch Electron with `pnpm dev:desktop`.

Local regression verification covers archiving, PDF/image OCR, scanned PDF page rendering, area OCR, handwriting, and backup and restore. After building the desktop app, run `pnpm exec electron --runAsNode scripts/verify-region-ocr.mjs /tmp/euclid-region-ocr-scan-sample.pdf` to verify area OCR; the PDF fixture can be generated with `pandoc scripts/fixtures/region-ocr-scan-sample.md -o /tmp/euclid-region-ocr-scan-sample.pdf` (needs pandoc installed locally).

## Privacy and document boundaries

My Euclid is a personal local tool. Question bank files, question splits, answers, reports and training records stay local by default. Only when the user actively clicks OCR, AI scoring, explanations or variant generation is the material needed for that task sent to the AI service the user configured. The product never publicly distributes documents the user imports.

The one other network request is adding an official paper: when the user picks a year, that paper is downloaded from `cemc.uwaterloo.ca`. Nothing about the user is sent.

## License

The code is released under the [MIT License](./LICENSE). Euclid papers aren't part of this repository. They are © University of Waterloo, Centre for Education in Mathematics and Computing (CEMC), licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/); the CEMC doesn't allow anyone to charge for access to them. My Euclid is an independent project, not affiliated with or endorsed by the CEMC.
