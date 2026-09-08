# Page-Level OCR and Split Review Workflow

## Processing scope

My Euclid first archives each imported document as an immutable original, then generates one or more page records from the original. TXT and Markdown are extracted directly as one page of text; PDFs have their accessible text layer extracted page by page; PNG, JPG, JPEG and HEIC use the local Tesseract engine for English recognition. Original Euclid materials are usually in English, so offline recognition currently prioritizes the English model. Scanned PDFs don't depend on a text layer: PDF.js rasterizes the given page locally into a PNG page preview, which then goes through the same local recognition path.

## Human review

The review workbench shows documents, pages and question drafts in three columns. The user can view the local OCR text page by page, revise it manually and save. Saving marks that page as “Confirmed”, but never deletes the original or overwrites the original imported file. PDF and image pages show a local preview; after dragging to select an area, the system runs OCR again only on the cropped area, and saves the coordinates, crop hash, preview image, recognized text and status in `ocr_region_runs`. Local results never overwrite the page text automatically; only when a human clicks “Use text” and saves the page is it written to the human-reviewed OCR. Then question drafts can be created from any page, with the question number, title, text and source page adjusted, and confirmed into the question archive. Confirmed drafts are saved in `question_drafts` and `subquestion_drafts`, establishing a traceable boundary for later training and scoring.

| Data layer | Current state | Where it goes after review |
| --- | --- | --- |
| Original file | Permanently archived | Kept in the app data directory, never overwritten by text edits. |
| Page | Implemented | Saves page number, OCR text, OCR status, human review status and a link back to the original. |
| Question draft | Implemented | Saves the source page, question number, title and problem statement text. |
| Part draft | Implemented | Saved under its question, keeping the number and text. |
| Visual page annotation | Implemented | Local page images, normalized selection coordinates, crop hashes, thumbnails, area OCR text and status. |

## Current limits

Local image OCR may need to download a language model on its first run. Images that can't be read aren't lost: the system still saves the original, creates that page record and marks its status as “OCR pending retry”. Visual page rendering and local OCR for scanned PDFs are implemented; the current limits are that only the English model is built in, single-page previews and area crops are bounded by local pixel and 8 MB output limits, and it never infers question numbers automatically or replaces human review.

## Verification

The repository contains a SQLite ABI smoke test, an integration test for original archive → page → question/part confirmation, a PDF page text extraction test, an image OCR test, and image and PDF page preview → local OCR → audit link tests. Before running, first run `pnpm build:electron`, generate the PDF fixture with `pandoc scripts/fixtures/region-ocr-scan-sample.md -o /tmp/euclid-region-ocr-scan-sample.pdf` (requires pandoc installed locally), then run `pnpm exec electron --runAsNode scripts/verify-region-ocr.mjs /tmp/euclid-region-ocr-scan-sample.pdf` with Electron's Node runtime. Real macOS interface verification must run `pnpm dev:desktop` on the target Apple Silicon machine.
