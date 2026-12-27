# System Architecture

## Overall strategy

My Euclid uses a **local-first architecture with cloud capabilities enabled on demand**. The question bank, originals, answers, reports, tags, training metrics and user config live on the user's device; cloud AI only handles OCR, splitting, scoring, explanation and variant requests the user actively starts.

| Layer | Planned technology | Responsibility |
| --- | --- | --- |
| Desktop shell | Electron `arm64` | Native file selection, camera, file system, Keychain, DMG packaging. |
| Interface | React + TypeScript (handwritten CSS, Mac system font and controls) | Workbench, problem statements, handwriting board, training flow and reports. |
| Math typesetting | KaTeX (integrated) | Renders LaTeX fragments in problem statements as formulas; shows them as is when there are no formulas or rendering fails. |
| Local data | SQLite (better-sqlite3, handwritten SQL + PRAGMA user_version migrations) | Structured question bank, tags, training history, IRT parameters and indexes; the implementation is split by domain in `electron/db/`. Deliberately no ORM (see the AI-HANDOFF hard rules). |
| File storage | App data directory | Originals, crops, handwriting, photos, export archives. |
| AI adapter | Replaceable provider interface | OCR, structured splitting, grading, explanations, similar problems and tag suggestions. |

## AI call boundaries

The AI adapter sends the minimum necessary material per task: OCR sends page images; scoring sends the question, parts, rubric, reference solution and the answer to that part; explanations send the current question, mastery status and indexes of related questions the user authorized. Keys are stored in the macOS Keychain, not in exported data packages or ordinary config files. Every call must save the time, task, material summary and result version, supporting user review and deletion.

## IRT and the knowledge graph

The initial version records editable priors for question difficulty, discrimination and guessing parameters, plus the user's ability parameters and tag mastery. The system updates ability estimates from real answers; when the sample size is insufficient, it clearly shows "not enough data yet" rather than pretending to give a precise ability value. The knowledge dependency graph takes concepts such as "complex numbers/algebra/geometry/counting and probability/number theory" as nodes and prerequisite relationships as directed edges, used to identify upstream remedial paths when recommending questions.
