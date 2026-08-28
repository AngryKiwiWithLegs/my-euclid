# My Euclid Size and Scope Audit

**Audit date:** 2026-08-28  
**Statistics baseline:** the Git tracked tree at stable commit `f0e13b6`; this round's new docs and database fix are described separately.

## How things are counted

The statistics use `git ls-files`, so `node_modules`, `dist`, temporary databases, user documents, DMG output and local logs are never miscounted as source code. Line counts are physical lines, not the number of effective statements. Byte counts are UTF-8 file bytes. Tokens aren't an exact value Git or pnpm can give; here they're an engineering estimate of code bytes divided by 3.5–4 characters/token, and Chinese comments, long identifiers, JSON and Markdown make real tokenizer results deviate.

## Files and line counts

| Category | Files | Lines | Bytes | Notes |
| --- | ---: | ---: | ---: | --- |
| Total Git tracked files | 162 | — | — | Includes code, scripts, docs, config and patches |
| `electron/` | 11 | — | — | Main process, preload, database, AI, backup and more |
| `client/` | 94 | — | — | React pages, components, styles and UI primitives |
| `scripts/` | 21 | — | — | Build, check and offline regression scripts |
| `docs/` | 17 | — | — | The baseline doesn't yet include this round's four new docs |
| `shared/` | 1 | — | — | Shared constants/types |
| Product code | 105 | 10,911 | 617,699 | TS/TSX/JS/MJS/CSS/HTML in `electron/client/shared` |
| Test/acceptance scripts | 19 | 688 | 58,597 | mjs/sh/py/ts in `scripts/` |
| Docs | 19 | 685 | 61,693 | `docs/*.md`, `README.md`, `todo.md` |
| Config | 8 | 10,699 | 383,698 | JSON/YAML/config and TypeScript config; includes large lock/generated metadata |

The categories above overlap on purpose — for example config may also be counted in the Git total — but product code, tests and docs are each filtered by extension and path. Don't simply add the four together as the “total code size”.

## Code size conclusions

If “code” means only runtime product code, the current baseline is about **10,900 lines** and **618 KB**. If the offline acceptance scripts also count as engineering implementation, it's about **11,600 lines**. If docs and config are also treated as project deliverables, the size is about **23,000+ lines**, but that isn't LOC in the usual sense.

This round's four new handoff docs increase the doc line count and the Git file count; the database fix adds only 2 lines of effective runtime code: the `mkdirSync` import and recursively creating the `userData` parent directory. It doesn't change the database file name, migration version or schema semantics.

## Token estimate

A baseline count of the TypeScript, TSX, JavaScript, MJS, Shell and Python files in `electron/client/shared/scripts` gives about **614,722 bytes**. Estimated by simple character density:

| Estimation basis | Result |
| --- | ---: |
| 4 characters/token | About 153,680 tokens |
| 3.5 characters/token | About 175,635 tokens |
| Suggested reporting range | **About 150k–180k tokens** |

This number means “the rough input size of encoding the current source code into a context at once”; it isn't the model tokens actually consumed during development, nor billing data. Development also involves many rounds of file reads, error logs, user messages, tool output, retries and compressed context, so the real cumulative amount processed is necessarily higher; the current system offers no verifiable historical token bill for calls, so no exact cumulative value can be given.

If the next AI needs a more exact model-specific token count, it should install the tokenizer matching the target model locally, run a script against the given commit, and write the tokenizer name, version and input file list into the report; this estimate must not be passed off as an exact value.

## GitHub integrity results

Audited through the GitHub CLI: the repository `AngryKiwiWithLegs/my-euclid` exists and is private, with default branch `main`; the latest remote commit is `f0e13b6 feat: add local archive status inspector`; the remote recursive tree contains **162 blob files**. The following key files all exist:

```text
package.json
electron/database.ts
electron/main.ts
electron/preload.ts
client/src/pages/Home.tsx
scripts/verify-macos-arm64.sh
scripts/inspect-local-archive.mjs
docs/PRD.md
docs/ARCHITECTURE.md
todo.md
```

The local stable HEAD matched GitHub `main` at the time of the audit. The untracked `drizzle/` leftovers from the accidentally triggered web fullstack upgrade were cleaned up after the rollback and never reached GitHub. Locally there are still this round's intentional changes: the two-line first-run directory fix in `electron/database.ts`, and the handoff docs waiting to be committed.

## Scope boundaries

In scope: personal local document management, OCR, question splitting, the question bank, mock exams, keyboard/handwritten/paper answers, scoring evidence, reports, IRT, knowledge dependencies, AI Provider config, per-use authorized AI scoring and Tutor, backup and restore, and arm64 DMG builds.

Not included or not yet release-grade: multi-user accounts, cloud sync, cloud databases, online commercialization, automatic bulk uploading of user documents, a notarized public install package, and the current sandbox reading the target Mac's userData directly. The browser preview's AI config is an interactive demo and shouldn't count toward real AI network acceptance.

## Suggested future size control

Future development should first split the oversized `electron/database.ts` and `client/src/pages/Home.tsx`, dividing them by domain into archive, practice, assessment, adaptive, ai and backup modules; extend only one protocol surface at a time, keeping types, tests, docs and todo in sync. Don't solve local desktop problems by bringing in a web fullstack template, and don't keep adding dependencies without a real need.
