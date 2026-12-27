/**
 * Official Euclid papers: turns the web version published by the CEMC into bank questions, without OCR or AI.
 * A paper is downloaded only when the user picks a year; files the user saved themselves go through the same path.
 */
import { createHash, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import type { App } from "electron";
import { ensureArchiveDirectory } from "./archive.js";
import {
  parseCemcPaper,
  type CemcPaper,
  type CemcQuestion,
} from "./cemc-paper.js";
import {
  getDatabase,
  createDocumentPages,
  publishQuestionDrafts,
  saveQuestionDrafts,
} from "./database.js";
import type {
  ImportJobSummary,
  OfficialPaperSummary,
  QuestionBankMetadataInput,
  QuestionDraft,
} from "./types.js";

export const OFFICIAL_SOURCE_NAME = "Euclid";
const BASE_URL = "https://cemc.uwaterloo.ca/sites/default/files/documents";
const MAXIMUM_BYTES = 10 * 1024 * 1024;

/** Years whose web version can be read. 2017 has no web version and the 2016 page has broken markup; both, and earlier years, exist as PDF only. */
const YEARS = [
  2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2015, 2014, 2013, 2012,
];
const YEARS_WITHOUT_SOLUTION = new Set([2015, 2020]);

const TOPIC_RULES: Array<[topic: string, pattern: RegExp]> = [
  [
    "Geometry",
    /triangle|rectangle|circle|quadrilateral|polygon|hexagon|trapezoid|perimeter|\\angle|\barea\b|\bcube\b|sphere|cylinder|\bcone\b|prism/gi,
  ],
  ["Trigonometry", /\\(?:sin|cos|tan)\b|trigonometric/g],
  ["Logarithms and exponents", /\\log\b|logarithm|\d\^\{?[a-z]/gi],
  ["Sequences", /sequence|\bterms?\b|series/gi],
  [
    "Counting and probability",
    /probability|how many (?:ways|different|possible)|at random|arrange|combinations|chosen/gi,
  ],
  [
    "Number theory",
    /divisor|divisible|\bprime\b|remainder|multiple of|perfect square|\bdigits?\b/gi,
  ],
  [
    "Functions and graphs",
    /parabola|\bgraph\b|intercept|\bfunction|polynomial|line with equation/gi,
  ],
];

/** A keyword suggestion so that filtering and reports work right after import; "Algebra" when nothing else fits. */
export function suggestTopics(text: string): string[] {
  const ranked = TOPIC_RULES.map(([topic, pattern]) => ({
    topic,
    hits: text.match(pattern)?.length ?? 0,
  }))
    .filter(item => item.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .map(item => item.topic);
  return ranked.length ? ranked.slice(0, 3) : ["Algebra"];
}

function toMetadata(
  year: number,
  question: CemcQuestion,
  draft: QuestionDraft,
  topics: string[]
): QuestionBankMetadataInput {
  const kinds = [question.kind, ...question.parts.map(part => part.kind)];
  return {
    sourceName: OFFICIAL_SOURCE_NAME,
    competitionYear: year,
    questionNumber: question.number,
    primaryTopic: topics[0]!,
    secondaryTopics: topics.slice(1),
    // The paper gets harder from question 1 to 10, two questions per level
    difficulty: Math.ceil(question.number / 2),
    questionType: kinds.includes("short")
      ? "Short answer and full solution"
      : "Full solution",
    methods: [],
    proofRequired: !kinds.includes("short"),
    estimatedMinutes: 15,
    maximumPoints: 10,
    scoringNotes: "",
    priority: 0,
    tags: [],
    subquestions: draft.subquestions.map(part => ({
      sourceSubquestionDraftId: part.id,
      ordinal: part.ordinal,
      label: part.label,
      promptText: part.text,
    })),
  };
}

const plainQuestion = (question: CemcQuestion) =>
  [question.intro, ...question.parts.map(part => `${part.label} ${part.text}`)]
    .filter(Boolean)
    .join("\n\n");

/** Gives every figure a permanent ID and rewrites the markers in the text to match. */
function assignFigureIds(paper: CemcPaper) {
  const ids = new Map(paper.figures.map(figure => [figure.key, randomUUID()]));
  const rewrite = (text: string) =>
    text.replace(
      /\[\[figure:(f\d+)\|/g,
      (_marker, key: string) => `[[figure:${ids.get(key)}|`
    );
  return {
    figures: paper.figures.map(figure => ({
      ...figure,
      id: ids.get(figure.key)!,
    })),
    questions: paper.questions.map(question => ({
      ...question,
      intro: rewrite(question.intro),
      parts: question.parts.map(part => ({
        ...part,
        text: rewrite(part.text),
      })),
    })),
  };
}

function officialQuestionIds(app: App, year: number) {
  return getDatabase(app)
    .prepare(
      `SELECT b.id, b.question_number AS number, b.reference_solution <> '' AS solved
       FROM question_bank b JOIN source_documents d ON d.id = b.source_document_id
       WHERE d.mime_type = 'text/html' AND b.source_name = ? AND b.competition_year = ? AND b.status = 'published'
       ORDER BY b.question_number`
    )
    .all(OFFICIAL_SOURCE_NAME, year) as Array<{
    id: string;
    number: number;
    solved: number;
  }>;
}

export function listOfficialPapers(app: App): OfficialPaperSummary[] {
  return YEARS.map(year => {
    const questions = officialQuestionIds(app, year);
    return {
      year,
      questionIds: questions.map(question => question.id),
      hasSolutions: questions.some(question => question.solved),
      solutionsPublished: !YEARS_WITHOUT_SOLUTION.has(year),
    };
  });
}

/** Archives one official page and writes its questions, or its solutions, to the bank. Nothing is kept if any step fails. */
export async function importOfficialPage(
  app: App,
  contents: Buffer,
  originalName: string,
  expectedYear?: number
): Promise<ImportJobSummary> {
  const parsed = parseCemcPaper(contents.toString("utf8"));
  if (!parsed)
    throw new Error(
      `${originalName} isn't an official Euclid page from the CEMC website. For other sources, import a PDF, image or text file.`
    );
  if (expectedYear && parsed.year !== expectedYear)
    throw new Error(
      `${originalName} contains the ${parsed.year} paper instead of ${expectedYear}.`
    );
  const existing = officialQuestionIds(app, parsed.year);
  if (parsed.kind === "contest" && existing.length)
    throw new Error(
      `The ${parsed.year} Euclid paper is already in the question bank.`
    );
  if (parsed.kind === "solution" && !existing.length)
    throw new Error(
      `Import the ${parsed.year} Euclid paper first, then its solutions.`
    );

  const { figures, questions } = assignFigureIds(parsed);
  const db = getDatabase(app);
  const now = new Date().toISOString();
  const sourceDocumentId = randomUUID();
  const jobId = randomUUID();
  const storedName = `${sourceDocumentId}.html`;
  await writeFile(
    path.join(await ensureArchiveDirectory(app), storedName),
    contents
  );
  db.transaction(() => {
    db.prepare(
      `INSERT INTO source_documents (id, original_name, source_kind, stored_name, sha256, mime_type, size_bytes, imported_at)
       VALUES (?, ?, 'source_document', ?, ?, 'text/html', ?, ?)`
    ).run(
      sourceDocumentId,
      originalName,
      storedName,
      createHash("sha256").update(contents).digest("hex"),
      contents.byteLength,
      now
    );
    db.prepare(
      `INSERT INTO import_jobs (id, source_document_id, status, created_at, updated_at) VALUES (?, ?, 'archived', ?, ?)`
    ).run(jobId, sourceDocumentId, now, now);
    const insertFigure = db.prepare(
      `INSERT INTO question_figures (id, source_document_id, mime_type, data) VALUES (?, ?, ?, ?)`
    );
    figures.forEach(figure =>
      insertFigure.run(
        figure.id,
        sourceDocumentId,
        figure.mimeType,
        Buffer.from(figure.base64, "base64")
      )
    );
    createDocumentPages(app, sourceDocumentId, [
      {
        pageNumber: 1,
        ocrText: questions
          .map(question => `${question.number}. ${plainQuestion(question)}`)
          .join("\n\n"),
        ocrStatus: "extracted",
      },
    ]);
    // The text comes from the official source, not from recognition, so there is nothing to proofread
    db.prepare(
      `UPDATE document_pages SET ocr_status = 'reviewed', review_status = 'confirmed' WHERE source_document_id = ?`
    ).run(sourceDocumentId);
    if (parsed.kind === "solution") {
      const attach = db.prepare(
        `UPDATE question_bank SET reference_solution = ?, updated_at = ? WHERE id = ?`
      );
      existing.forEach(row => {
        const solution = questions.find(item => item.number === row.number);
        if (solution) attach.run(plainQuestion(solution), now, row.id);
      });
      return;
    }
    const page = db
      .prepare(`SELECT id FROM document_pages WHERE source_document_id = ?`)
      .get(sourceDocumentId) as { id: string };
    const entries = questions.map(question => {
      const topics = suggestTopics(plainQuestion(question));
      const draft: QuestionDraft = {
        id: randomUUID(),
        pageId: page.id,
        label: `Q${question.number}`,
        // No topic here: it would be a hint during a mock exam
        title: `Question ${question.number}`,
        promptText: question.intro,
        ordinal: question.number,
        subquestions: question.parts.map((part, index) => ({
          id: randomUUID(),
          label: part.label,
          text: part.text,
          ordinal: index + 1,
        })),
      };
      return {
        draft,
        metadata: toMetadata(parsed.year, question, draft, topics),
      };
    });
    saveQuestionDrafts(
      app,
      sourceDocumentId,
      entries.map(entry => entry.draft)
    );
    publishQuestionDrafts(
      app,
      sourceDocumentId,
      entries.map(entry => ({
        questionDraftId: entry.draft.id!,
        metadata: entry.metadata,
      }))
    );
  })();
  return {
    id: jobId,
    sourceDocumentId,
    originalName,
    kind: "source_document",
    status: "archived",
    createdAt: now,
  };
}

type Fetcher = (
  url: string,
  init: { signal: AbortSignal }
) => Promise<Response>;

async function download(
  fetcher: Fetcher,
  fileName: string,
  year: number
): Promise<Buffer> {
  let response: Response;
  try {
    response = await fetcher(`${BASE_URL}/${year}/${fileName}`, {
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new Error(
      "Couldn't reach the CEMC website. Check the network connection and try again."
    );
  }
  if (!response.ok)
    throw new Error(
      `The CEMC website returned HTTP ${response.status} for ${fileName}.`
    );
  const contents = Buffer.from(await response.arrayBuffer());
  if (!contents.byteLength || contents.byteLength > MAXIMUM_BYTES)
    throw new Error(`${fileName} has an unexpected size.`);
  return contents;
}

/** Downloads one year from the CEMC website. A failed solutions download keeps the paper and can be retried. */
export async function downloadOfficialPaper(
  app: App,
  year: number,
  fetcher: Fetcher = fetch
): Promise<OfficialPaperSummary> {
  if (!YEARS.includes(year))
    throw new Error("The web version of this year's paper isn't available.");
  if (!officialQuestionIds(app, year).length) {
    const name = `${year}EuclidContest.html`;
    await importOfficialPage(
      app,
      await download(fetcher, name, year),
      name,
      year
    );
  }
  const summary = () =>
    listOfficialPapers(app).find(paper => paper.year === year)!;
  if (summary().solutionsPublished && !summary().hasSolutions) {
    const name = `${year}EuclidSolution.html`;
    await importOfficialPage(
      app,
      await download(fetcher, name, year),
      name,
      year
    );
  }
  return summary();
}
