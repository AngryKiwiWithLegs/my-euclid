# Data Model

## Entity overview

| Entity | Key fields | Description |
| --- | --- | --- |
| `SourceDocument` | `id`, `title`, `sourceType`, `originalPath`, `checksum` | The original PDF, image, text or URL snapshot the user imported. |
| `DocumentPage` | `sourceDocumentId`, `pageNumber`, `imagePath`, `ocrText` | Original pages and OCR results. |
| `Contest` | `name`, `year`, `durationMinutes`, `rules` | Metadata for contest or practice documents. |
| `Problem` | `contestId`, `number`, `renderedBody`, `sourceRegion` | A main problem, pointing to a coordinate region on the original page. |
| `Subproblem` | `problemId`, `label`, `renderedBody`, `points`, `requiresProof` | The smallest independent training unit. |
| `Tag` | `namespace`, `label`, `parentId` | Extensible tags for topics, methods, error causes, question types, statuses and more. |
| `ProblemTag` | `subproblemId`, `tagId`, `confidence`, `reviewState` | Tag associations from AI suggestions and human review. |
| `Attempt` | `subproblemId`, `mode`, `startedAt`, `submittedAt`, `durationSeconds` | Unified answer records for online input, handwriting or paper uploads. |
| `AttemptArtifact` | `attemptId`, `kind`, `path`, `order` | Attachments such as LaTeX, handwriting, images, photos and annotations. |
| `Assessment` | `attemptId`, `estimatedScore`, `rubricEvidence`, `mistakeTags` | Scores and rationales produced by AI or humans. |
| `Report` | `scope`, `score`, `moduleBreakdown`, `trendSnapshot` | Single-question, full-paper, periodic and long-term reports. |
| `TrainingSession` | `goalTagId`, `strategy`, `status` | Tag training, full papers, IRT focused training or mistake review sessions. |
| `SkillEstimate` | `tagId`, `theta`, `confidence`, `updatedAt` | The user's ability estimate on a knowledge node. |

## Paper exam mapping

After a full paper is uploaded, an `AttemptBundle` (a planned entity) is created, whose pages each correspond to a `DocumentPage`, with the question-number regions recognized by AI as `AttemptArtifact`. After review, each region creates or links to an `Attempt`; so paper answers don't become an island parallel to online answers, but one entry point into the same data chain.
