# System Architecture

## Overall strategy

My Euclid uses a **local-first architecture with cloud capabilities enabled on demand**. The question bank, originals, answers, reports, tags, training metrics and user config live on the user's device; cloud AI only handles OCR, splitting, scoring, explanation and variant requests the user actively starts.

| Layer | Planned technology | Responsibility |
| --- | --- | --- |
| Desktop shell | Electron `arm64` | Native file selection, camera, file system, Keychain, DMG packaging. |
| 界面 | React + TypeScript + Tailwind | 档案工作台、题面、手写板、训练流和报告。 |
| 数学排版 | KaTeX / MathJax | LaTeX 题面、公式输入、解答显示。 |
| 本地数据 | SQLite + Drizzle ORM（计划） | 结构化题库、标签、训练历史、IRT 参数与索引。 |
| File storage | App data directory | Originals, crops, handwriting, photos, export archives. |
| AI adapter | Replaceable provider interface | OCR, structured splitting, grading, explanations, similar problems and tag suggestions. |

## AI call boundaries

The AI adapter sends the minimum necessary material per task: OCR sends page images; scoring sends the question, parts, rubric, reference solution and the answer to that part; explanations send the current question, mastery status and indexes of related questions the user authorized. Keys are stored in the macOS Keychain, not in exported data packages or ordinary config files. Every call must save the time, task, material summary and result version, supporting user review and deletion.

## IRT and the knowledge graph

The initial version records editable priors for question difficulty, discrimination and guessing parameters, plus the user's ability parameters and tag mastery. The system updates ability estimates from real answers; when the sample size is insufficient, it clearly shows "not enough data yet" rather than pretending to give a precise ability value. The knowledge dependency graph takes concepts such as "complex numbers/algebra/geometry/counting and probability/number theory" as nodes and prerequisite relationships as directed edges, used to identify upstream remedial paths when recommending questions.
