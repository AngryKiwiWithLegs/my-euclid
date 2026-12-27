# Import/Export Spec

## Import

| Import method | Input | Expected result |
| --- | --- | --- |
| Official paper | A year, or a saved CEMC web page of a paper or its solutions | Implemented: questions, diagrams and solutions go straight into the bank. |
| File drag-and-drop | PDFs, images, Markdown, plain text | Creates an original archive and enters the OCR/split review queue. |
| Folder import | A mixed directory of questions, reference solutions and answer photos | Builds a source tree and asks the user to confirm file roles. |
| URL import | An accessible document page or PDF link | Downloads a snapshot and records the URL, access time and a local checksum. |
| Paper answer upload | PDF, JPG, PNG, HEIC | Page correction, question-number recognition, handwriting OCR, answer region drafts. |
| Migration package import | A `.myeuclid` archive | Restores after showing a summary, conflicts, attachment sizes and the overwrite strategy. |

## Export

The system offers two kinds of export. The first is a **readable report**, exporting chosen questions, training sessions, mistake lists and trend data as Markdown, PDF or CSV. The second is a **restorable archive**, exporting `manifest.json`, a SQLite data snapshot, the attachment index, original references and reports as `.myeuclid` (a ZIP container). Large originals can be set to "include", "keep external reference only" or "exclude".

Migration packages never contain API keys. On import, a preview is based on `id`, checksums and modification times, and the user can choose to skip, merge, copy or overwrite.
