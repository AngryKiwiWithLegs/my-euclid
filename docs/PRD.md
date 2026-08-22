# Product Spec: My Euclid

## 1. Positioning

My Euclid is an Apple Silicon macOS exam prep client for a single student. The product goal isn't to stack PDFs into a question bank, but to turn the contest materials the user imports, online solutions and handwritten paper answers into reviewable training evidence, supporting long-term training toward a perfect score on the Euclid contest.

## 2. Core experience

### 2.1 A local archive question bank

Users can drag in a single PDF, scan, image or text, choose a whole folder, or paste a resource link to import. Each original document is kept as is locally. After the user turns on smart processing, AI recognizes the text, suggests the hierarchy boundaries of papers, problems and parts, and generates tags such as topics, main and secondary concepts, difficulty, question type, solution method, source, scoring points and status. All suggestions first go into the review queue, where the user can edit item by item, confirm in bulk or withdraw.

### 2.2 Unified answering and grading

A paper can be answered by typing LaTeX on the keyboard in the app, handwriting with a trackpad or drawing tablet, or uploading photos of paper answers. When a full paper is uploaded, the system first recognizes pages, question numbers, answer regions and handwriting, then splits them by part into the same set of `Attempt` records. The later flow for online and paper answers is exactly the same: scoring, scoring point evidence, error causes, AI explanations, the mistake notebook, statistics and IRT updates all share the same data model.

### 2.3 Reports, explanations and deep training

Every submission generates a traceable report: total score, estimated score per part, scoring rationale, concepts tested, steps that lost points, error causes and a detailed module analysis. The long-term page summarizes the number of questions answered, accuracy, time, an ability radar and a progress curve. Wrong answers have an “AI explanation” entry point next to them, where the tutor explains in a heuristic order the prerequisite knowledge, entry point, source of the idea, similar past problems and variant follow-ups, and gives at least three independent approaches. Deep focused training finds weak nodes on the knowledge dependency graph and uses IRT to dynamically pick upstream remedial questions, consolidation questions at the current level and harder transfer questions.

## 3. Key features and acceptance criteria

| Feature | Acceptance criteria for the first usable version |
| --- | --- |
| Document import | Can add documents, keep originals, record sources and show import status. |
| OCR and splitting | Generates part drafts that can be revised by hand, and each part can go back to its original page. |
| Problem statements | Shown with clean LaTeX/Markdown typesetting, with the original image available for comparison at any time. |
| Multi-format answers | A single question can save typed, handwritten and photo attachments without them overwriting each other. |
| Full paper grading | After uploading a paper, pages can be matched to question numbers and enter the same scoring and report flow. |
| AI feedback | Shows the estimated score, scoring evidence, step gaps and error causes; the user can mark “Accept/Reject”. |
| Full mock exams | Supports 10 questions, a 150-minute timer, hiding answers before submission and a unified report after submission. |
| Data migration | Can export a complete readable list and a restorable archive; imports preview conflicts first. |

## 4. Non-goals and boundaries

The first release doesn't include social features, public rankings, multi-user collaboration or online commercial question banks. Ranking predictions are shown as a reference metric only after the user imports sufficiently reliable official statistics, and guesses are never presented as official rankings. AI scores are estimates, and reports must be able to show the questions, reference solutions and user answer evidence they're based on.
