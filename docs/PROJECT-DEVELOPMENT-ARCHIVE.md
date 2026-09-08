# My Euclid Project Development Archive

**Document version:** 2026-08-28  
**Project:** My Euclid, a personal Euclid math contest prep client  
**Author:** My Euclid development log (maintained with AI collaboration)
**Repository:** `https://github.com/AngryKiwiWithLegs/my-euclid` (private)

## 1. Project positioning

My Euclid is a macOS Apple Silicon exam prep client for personal use. Its core principles are **local-first, the user owns the data, AI authorized per use, and traceability from originals to conclusions**. Source PDFs, pages, OCR text, question drafts, the official question bank, answer versions, scoring evidence, error causes, training records, the knowledge graph and IRT parameters all live primarily in local SQLite and the app's private archive directory; AI only receives the minimum necessary content after the user confirms explicitly.

The product goal isn't a simple question bank reader, but to chain “original documents → human verification → a structured question bank → online or paper answers → scoring rationale → mistake analysis → Socratic tutoring → adaptive training” into an auditable loop.

## 2. Current status conclusions

As of this audit, the current stable commit of the private GitHub repository `AngryKiwiWithLegs/my-euclid` is `6ac5b8a` (this round's handoff checkpoint); its parent commit `4190a32` recorded the first-run `userData` directory fix and the handoff audit, and the ancestor commit `f0e13b6` is the local archive inspector milestone. `git branch -vv` shows local `main` and WebDev's `origin/main` pointing to `6ac5b8a`; the GitHub-specific remote is named `github`, and the history explicitly keeps the Electron feature and desktop foundation milestones (such as `92c6c45`, `cc6027d`, `2eb766e`, `915b57b`). The accidentally triggered web fullstack capability upgrade has been rolled back, and the `drizzle/` leftovers never entered the current working tree; this round keeps only one intentional database initialization fix: recursively creating the parent directory for `app.getPath("userData")` on first run.

Overall completeness is best expressed by dimension rather than a single percentage: core product features about **90%**, local automated regressions about **95%**, Apple Silicon real-device verification about **80%**, the user authorization chain for real AI services about **85%**, signing about **80%**, notarization and direct distribution about **30%**. If the only question is “can it keep being used for personal exam prep”, the answer is basically yes; if the question is “has it reached a notarized install package that can be handed to any Mac user without explanation”, the answer is no — Developer ID/notarization and final human acceptance still need to be completed.

| Dimension | Status | Evidence or boundary |
| --- | --- | --- |
| Local document archiving | Implemented | `electron/archive.ts`, `electron/database.ts`, `scripts/verify-archive-flow.mjs` |
| OCR and area review | Implemented | `electron/ocr.ts`, `electron/review-media.ts`, area OCR regression script |
| Question/part splitting and question bank publishing | Implemented | `saveQuestionDrafts`, `publishQuestionDrafts`, question bank flow script |
| Keyboard, handwritten and paper answers | Implemented | `electron/practice.ts`, `InkCanvas`, backup and handwriting flow scripts |
| Manual scoring and reports | Implemented | The `assessment_*` tables and the score report script |
| IRT and knowledge dependencies | Implemented | `adaptive` IPC, knowledge nodes/edges/IRT parameters and the adaptive script |
| AI multi-provider config | Implemented | Keychain/secure file storage, redacted state, config security script |
| AI scoring | Implemented as a per-use authorized draft flow | Preview, ten-minute authorization token, structural validation, scores counted after human confirmation |
| AI Tutor | Core protocol implemented | At least three explanation methods, sessions and the follow-up flow are covered by scripts |
| Browser preview AI | Demo mode | Doesn't accept real keys, doesn't run real requests |
| arm64 DMG | Generated and signing tested | The real-device log shows Apple Development signing; Gatekeeper `spctl` rejected it, so it's not yet a notarized release |
| Real-device check of the three documents | Waiting for the user to rerun | The old inspector failed because the default directory didn't exist; this round fixed the first-run directory creation logic |

## 3. Architecture and data flow

The desktop shell is handled by Electron: windows, native file selection, the app's private directory, Keychain/secure storage and DMG packaging. The renderer layer is React 19, TypeScript, Vite 7 and Tailwind 4. The main process exposes a minimal, type-constrained `window.myEuclid` API through `electron/preload.ts`, and the renderer never gets arbitrary file system permissions. The data layer is `better-sqlite3`, the database file name is `my-euclid.sqlite`, and migrations in `electron/database.ts` step forward by user_version to the current version.

The import chain is: original file selection → SHA-256 and metadata → private archive copy → page records → local text extraction/OCR → human review of pages and areas → question/part drafts → user confirmation → official question bank publishing. The answer chain is: question bank/mock exam → keyboard, handwriting or paper attachment → versioned response → manual or AI draft scoring → per-item evidence and error causes → human confirmation → reports and IRT updates.

> **Audit principle:** An AI scoring draft isn't the final grade. Only score records with `status=confirmed` enter the cumulative report, module statistics and ability updates; AI requests must also go through a user-visible preview and one-time authorization.

## 4. Main results

First, the mapping between the data model and user needs is fairly complete. The database saves not only question text, but also source documents, page numbers, OCR status, question drafts, the official question bank, parts, tags, answer versions, paper attachments, handwriting layers, scoring evidence, error causes, module breakdowns, AI run audits, knowledge dependencies and IRT parameters. So the system has the foundation for linking from the original PDF to the scoring conclusion, rather than keeping only an unexplainable score.

Second, the local privacy boundary is clearly designed. The AI key never enters SQLite, backup packages or ordinary logs; the preload layer returns only redacted config state; AI requests never happen automatically from saving config; scoring and tutoring both use per-use authorization. This design matters especially for a personal learning tool, because the user's original papers, handwritten answers and long-term ability data shouldn't be uploaded by default.

Third, the verification scripts cover the core business loop. The SQLite ABI, archiving, practice and backup, handwriting, score report, AI/manual scoring difference, AI config security, question bank, mock exam, adaptive training and Tutor flow scripts currently pass in sequence. Tests use temporary directories and temporary databases to avoid polluting user data.

Fourth, real Apple Silicon problems were genuinely exposed and fixed, including preload ESM/CJS incompatibility, file protocol resource paths, hash routing, buttons with no feedback, the sign-up entry point and security prompts. Experience shows a desktop app can't be judged only by the browser preview; it must be launched from the packaged artifact on the target architecture.

## 5. Engineering wins, losses and lessons

What went well: building the “traceable data model” first, then extending training, scoring and AI; using minimal payloads and per-use authorization for AI; writing real-device acceptance as executable scripts; designing handwritten answers as versioned structured strokes rather than saving just an image; and putting human scoring side by side with AI drafts, so AI conclusions never change statistics without review.

The more obvious cost was that the feature surface expanded quickly, with Electron, React, OCR, PDF, SQLite, Keychain, AI, IRT and packaging all moving at once, so early interfaces and docs at one point lagged with “the implementation has moved on but the docs still say future feature”. For example, some passages in `docs/DEVELOPMENT.md` still keep the early “AI not connected yet” wording; whoever takes over should go by the code, the regression scripts and the timestamped version of this archive, and unify the docs in the next round.

Another lesson is that web project capability upgrades can't be applied directly to a local Electron product. The most recent capability upgrade automatically suggested merging tRPC, OAuth, Drizzle and a web fullstack template; this doesn't fit My Euclid's local SQLite/Electron goal. The right approach is to look at `git diff` and run the regressions first, then decide whether to keep any standalone capability, rather than letting template files into the product.

Finally, default path assumptions were insufficient. The old inspector assumed the user had already run the app and that `~/Library/Application Support/My Euclid` already existed, so “directory doesn't exist” was misread as “no imported data”. This round changed database initialization to create the parent directory automatically; from now on the inspector should also separate “first run, empty database, existing database, explicit custom path, permission error, database corruption” into distinct states.

## 6. If redeveloping: a more efficient plan

When redeveloping, first freeze the desktop product boundary, explicitly not bringing in OAuth, cloud databases or web fullstack templates. Stage one only builds the Electron main process, the preload allowlist, an empty React shell, SQLite migrations, the app directory and minimal backup; at the same time, write a smoke test that can run on Apple Silicon. Stage two completes document import, pages/OCR, human revision and question splitting, verifying the audit chain with real user files first and visual details later.

Stage three builds the unified `practice session → response version → assessment record → report` domain model, and on that basis implements the three inputs: keyboard, handwriting and paper attachments. Stage four implements question bank tags, the knowledge graph and IRT, first verifying parameter updates and cold-start hints, then connecting the UI. Only stage five adds the AI Provider, Keychain, request preview, one-time authorization, structural validation and human confirmation; real network tests are kept strictly separate from offline regressions.

Stage six concentrates on release engineering: arm64 builds, native module rebuilds, preload CJS, file protocol, DMG layout, signing, Developer ID, notarization, first launch and data migration. Save a checkpoint at the end of each stage, and do manual acceptance with a small real document. This separates “features done” from “distributable install package done”, reducing rework late in the project.

## 7. Items currently unfinished or needing further confirmation

The most important next step right now isn't adding more features, but: pulling the latest source on the user's Mac and running the fixed inspector once, confirming the default `userData` path, the count of the three existing documents and the question bank count; then unifying the outdated status in `docs/DEVELOPMENT.md`; and finally completing the distributable release chain with a Developer ID Application certificate and Apple notarization.

The current sandbox can't read the Mac's real `userData` on the user's behalf, and shouldn't read or save API keys. So “the three documents really exist” still needs the user-side inspector output as evidence. The current real-device log proves the arm64 build and signing test, but the `spctl` rejection means it can't be described as a notarized install package.

## 8. Reference evidence

| Evidence | Purpose |
| --- | --- |
| `docs/PRD.md` | Original product goals and scope |
| `docs/ARCHITECTURE.md` | Layered architecture and AI boundaries |
| `docs/DATA-MODEL.md` | Data model description |
| `docs/AI-SECURITY.md`, `docs/AGNES-AI-CONFIG.md` | Key and AI config boundaries |
| `docs/AI-ASSESSMENT.md`, `docs/AI-TUTOR.md` | AI scoring and Tutor protocols |
| `docs/IMPORT-EXPORT.md` | Import, export and backup notes |
| `docs/MACOS-ARM64-ACCEPTANCE.md` | Apple Silicon acceptance steps |
| `docs/MACOS-ARM64-ACCEPTANCE-RECORD.md` | Real-device acceptance log |
| `scripts/verify-macos-arm64.sh` | One-click arm64 acceptance runner |
| `electron/preload.ts`, `electron/main.ts` | Public IPC interface and registration |
| `electron/database.ts` | SQLite schema, migrations and persistence |
| `scripts/inspect-local-archive.mjs` | Local archive count inspector |

## 9. Git audit evidence

This round checked the key commit chain against the Git history: `92c6c45 feat: add question bank mock exams and adaptive IRT training`, `cc6027d feat: add auditable Socratic tutor and score diff review`, `2eb766e fix: make macOS arm64 builder config valid`, `915b57b fix: use hash routing in packaged Electron app`, `7626ed8 fix: make local review and profile actions reliable`, `3bc112a fix: guide empty question confirmation`, `f0e13b6 feat: add local archive status inspector`, the `4190a32` handoff audit and the `6ac5b8a` current launch script checkpoint all exist in the current branch history. Since the WebDev `origin` is a protected artifact remote, a non-interactive `git ls-remote origin` isn't taken as evidence of GitHub authenticity; repository integrity is based on the pre-authenticated `github` remote, the current branch history and the GitHub CLI audit.

## 10. Conclusion

My Euclid has moved from a proof of concept to **a local desktop beta/release candidate the user can keep using personally**. Its most valuable result isn't any single page, but a shared foundation of data ownership, an evidence chain, human review, revocable AI and adaptive training. The remaining work is mainly unifying the docs, verifying real Mac data and notarized distribution, not expanding the feature scope further.

**The document's conclusions must be read together with Git, the regression scripts and the user's real-device results; this file doesn't replace final human acceptance.**

---

*This archive only cites code, scripts and existing acceptance records in the repository; it doesn't copy the user's real problem statements, database contents or API keys.*

## References

[1]: `../electron/database.ts` — SQLite schema, migrations, and persistence implementation  
[2]: `../electron/preload.ts` — Renderer-to-main IPC contract  
[3]: `../scripts/verify-macos-arm64.sh` — Apple Silicon acceptance runner  
[4]: `../docs/MACOS-ARM64-ACCEPTANCE-RECORD.md` — Device acceptance record  
[5]: `../docs/DEVELOPMENT.md` — Existing development notes; some early status paragraphs require reconciliation

[1] [2] [3] [4] [5]

