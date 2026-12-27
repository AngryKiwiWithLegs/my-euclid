/**
 * Euclid Archive: the AI automatic review and question-authoring pipeline.
 * Uses the user's configured default AI service (OpenAI-compatible) for OCR proofreading, question splitting and metadata suggestions;
 * every output still goes through the existing draft→publish pipeline with source links kept; the key is decrypted only temporarily in the main process, never written to disk or returned to the renderer.
 * Design constraint: even if AI splitting fails or is malformed, drafts are generated and published per page as a fallback, so documents never get stuck in a "reviewed but not in the bank" state.
 */
import { aiLanguageNote } from "./preferences.js";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { App } from "electron";
import { getAiProviderForUse, type SecureStringStorage } from "./ai-config.js";
import {
  createMockExam,
  getQuestionBankQuestion,
  getReviewDocument,
  listQuestionBank,
  listReviewDocuments,
  publishQuestionDrafts,
  saveQuestionDrafts,
  updatePageOcr,
} from "./database.js";
import type {
  AutoReviewDocumentResult,
  AutoReviewSummary,
  MockExamComposeInput,
  QuestionBankMetadataInput,
  QuestionDraft,
  VariantGenerateInput,
} from "./types.js";

type ResolvedProvider = {
  id: string;
  providerLabel: string;
  baseUrl: string;
  model: string;
  apiKey: string;
};

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
let lastAiCallAt = 0;

/** Records automatic review events in a local log (without problem content), for troubleshooting afterward instead of relying on fleeting notifications; rotates once past 1MB. */
function logAutoReview(app: App, line: string) {
  try {
    const logPath = path.join(app.getPath("userData"), "ai-review.log");
    try {
      if (fs.statSync(logPath).size > 1_000_000)
        fs.renameSync(logPath, `${logPath}.1`);
    } catch {
      /* Don't rotate when there's no old log or it's being written */
    }
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] ${line}\n`);
  } catch {
    /* Log failures don't affect the main flow */
  }
}

async function callAi(
  provider: ResolvedProvider,
  systemPrompt: string,
  userPrompt: string,
  timeoutMs = 150_000,
  logContext?: { app: App; label: string }
): Promise<string> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(5000 * attempt);
    const gap = Date.now() - lastAiCallAt;
    if (gap < 2500) await sleep(2500 - gap);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    lastAiCallAt = Date.now();
    try {
      const response = await fetch(
        `${provider.baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            model: provider.model,
            temperature: 0,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            response_format: { type: "json_object" },
          }),
          signal: controller.signal,
        }
      );
      if (!response.ok)
        throw new Error(
          `Service returned HTTP ${response.status}${response.status === 429 ? " (rate limited for too many requests)" : ""}.`
        );
      const json = (await response.json()) as {
        choices?: Array<{ message?: { content?: unknown } }>;
      };
      const content =
        typeof json.choices?.[0]?.message?.content === "string"
          ? json.choices[0].message.content
          : "";
      if (!content.trim())
        throw new Error("The AI service returned no content.");
      return content;
    } catch (error) {
      lastError = error;
      if (logContext)
        logAutoReview(
          logContext.app,
          `${logContext.label} attempt ${attempt + 1} failed: ${error instanceof Error ? error.message : "Unknown error"}`
        );
    } finally {
      clearTimeout(timer);
    }
  }
  const message =
    lastError instanceof Error
      ? lastError.name === "AbortError"
        ? "The AI service timed out; try again later or switch models."
        : `AI service call failed: ${lastError.message}`
      : "AI service call failed.";
  if (logContext)
    logAutoReview(
      logContext.app,
      `${logContext.label} finally failed: ${message}`
    );
  throw new Error(message);
}

export function parseAiJson(content: string): Record<string, unknown> {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? content;
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end <= start)
    throw new Error("The AI response isn't parseable JSON.");
  return JSON.parse(fenced.slice(start, end + 1)) as Record<string, unknown>;
}

export function asString(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function pickString(
  source: Record<string, unknown>,
  keys: string[],
  limit: number
): string {
  for (const key of keys) {
    const value = asString(source[key], limit);
    if (value) return value;
  }
  return "";
}

function asStringArray(
  value: unknown,
  maxItems: number,
  maxLen: number
): string[] {
  return Array.isArray(value)
    ? value
        .slice(0, maxItems)
        .map(item => asString(item, maxLen))
        .filter(Boolean)
    : [];
}

export function asOptionalNumber(
  value: unknown,
  min: number,
  max: number
): number | undefined {
  const number =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim()
        ? Number(value)
        : NaN;
  return Number.isFinite(number) && number >= min && number <= max
    ? number
    : undefined;
}

/** Normalizes question objects returned by the AI into a draft + publish metadata; accepts several common field namings. */
export function normalizeAiQuestion(
  rawQuestion: unknown,
  fallbacks: {
    pageId: string;
    labelPrefix: string;
    sourceName: string;
    primaryTopic?: string;
    difficulty?: number;
    maximumPoints?: number;
    questionType?: string;
  },
  index: number
): { draft: QuestionDraft; meta: QuestionBankMetadataInput } | null {
  const question = (rawQuestion ?? {}) as Record<string, unknown>;
  const promptText = pickString(
    question,
    ["prompt_text", "promptText", "text", "question", "content"],
    20_000
  );
  if (!promptText) return null;
  const rawSubquestions =
    question.subquestions ?? question.sub_questions ?? question.parts;
  const subquestions = Array.isArray(rawSubquestions)
    ? (rawSubquestions as unknown[])
        .slice(0, 12)
        .map((rawSub, subIndex) => {
          const sub = (rawSub ?? {}) as Record<string, unknown>;
          return {
            id: randomUUID(),
            label:
              pickString(sub, ["label", "name", "mark"], 20) ||
              `(${String.fromCharCode(97 + subIndex)})`,
            text: pickString(
              sub,
              ["text", "prompt_text", "promptText", "content"],
              8_000
            ),
            ordinal: subIndex + 1,
          };
        })
        .filter(sub => sub.text)
    : [];
  const meta = (question.metadata ?? question.meta ?? {}) as Record<
    string,
    unknown
  >;
  const draft: QuestionDraft = {
    id: randomUUID(),
    pageId: fallbacks.pageId,
    label:
      pickString(question, ["label", "question_number_label", "number"], 20) ||
      `${fallbacks.labelPrefix}${index + 1}`,
    title:
      pickString(question, ["title", "name"], 300) || `Question ${index + 1}`,
    promptText,
    ordinal: index + 1,
    subquestions,
  };
  return {
    draft,
    meta: {
      sourceName:
        pickString(meta, ["source_name", "sourceName"], 200) ||
        fallbacks.sourceName,
      competitionYear: asOptionalNumber(
        meta.competition_year ?? meta.competitionYear,
        1900,
        2100
      ),
      questionNumber: asOptionalNumber(
        meta.question_number ?? meta.questionNumber,
        1,
        100
      ),
      primaryTopic:
        pickString(meta, ["primary_topic", "primaryTopic", "topic"], 60) ||
        fallbacks.primaryTopic ||
        "Uncategorized",
      secondaryTopics: asStringArray(
        meta.secondary_topics ?? meta.secondaryTopics,
        8,
        40
      ),
      difficulty:
        asOptionalNumber(meta.difficulty, 1, 5) ?? fallbacks.difficulty,
      questionType:
        pickString(meta, ["question_type", "questionType", "type"], 60) ||
        fallbacks.questionType ||
        "Full solution",
      methods: asStringArray(meta.methods, 8, 60),
      proofRequired: false,
      estimatedMinutes: asOptionalNumber(
        meta.estimated_minutes ?? meta.estimatedMinutes,
        1,
        300
      ),
      maximumPoints:
        asOptionalNumber(meta.maximum_points ?? meta.maximumPoints, 0.5, 100) ??
        fallbacks.maximumPoints,
      scoringNotes: pickString(
        meta,
        ["scoring_notes", "scoringNotes", "notes"],
        2_000
      ),
      priority: 2,
      tags: [
        {
          category: "Source",
          value: "AI automatic review",
          source: "ai_suggestion",
        },
      ],
      subquestions: draft.subquestions.map(sub => ({
        sourceSubquestionDraftId: sub.id,
        ordinal: sub.ordinal,
        label: sub.label,
        promptText: sub.text,
      })),
    },
  };
}

/** Publishes drafts one by one; a single failure doesn't affect the rest, returning the successfully published questions and failure details. */
function publishDraftsIndividually(
  app: App,
  sourceDocumentId: string,
  pairs: Array<{ draft: QuestionDraft; meta: QuestionBankMetadataInput }>
) {
  const published: ReturnType<typeof listQuestionBank> = [];
  const failures: string[] = [];
  for (const pair of pairs) {
    try {
      published.push(
        ...publishQuestionDrafts(app, sourceDocumentId, [
          { questionDraftId: pair.draft.id!, metadata: pair.meta },
        ])
      );
    } catch (error) {
      failures.push(
        `${pair.draft.label}: ${error instanceof Error ? error.message : "Publish failed"}`
      );
    }
  }
  return { published, failures };
}

/* ---------------------------------------------------------------- */
/* AI automatic review: OCR proofreading → question splitting → confirm drafts → publish to the bank */
/* ---------------------------------------------------------------- */

function buildOcrPrompt(ocrText: string) {
  return `Below is the OCR text of one page of a math contest paper. Proofread obvious recognition errors in it: fix math symbols, superscripts and subscripts, punctuation and obvious typos, keeping the original content, language and meaning completely unchanged; leave characters you can't be sure of as they are. Do not translate, do not rewrite, do not add explanations.\nOutput strict JSON: {"corrected_text": string}\n\nOCR text:\n${ocrText.slice(0, 30_000)}`;
}

function buildSplitPrompt(
  pages: Array<{ pageNumber: number; text: string }>,
  originalName: string
) {
  const pageBlock = pages
    .map(page => `[Page ${page.pageNumber}]\n${page.text.slice(0, 12_000)}`)
    .join("\n\n");
  const schema = `{"questions":[{"page_number":number,"label":string,"title":string,"prompt_text":string,"subquestions":[{"label":string,"text":string}],"metadata":{"source_name":string,"competition_year":number|null,"question_number":number|null,"primary_topic":string,"secondary_topics":string[],"question_type":string,"methods":string[],"difficulty":number|null,"estimated_minutes":number|null,"maximum_points":number|null,"scoring_notes":string}}]}`;
  return `You are an exam archive expert for the Euclid Mathematics Contest. Below is the OCR text of each page of the paper “${originalName}”. Split the whole document into separate questions (main problems):\n- Each question includes a question number label (such as "1" or "3"), a short English title, and the full problem statement prompt_text (keep the original English problem text and math notation; do not translate).\n- Split the parts under a main problem into subquestions (label such as "(a)", text being that part's text). Use an empty array when there are no parts.\n- metadata gives archiving suggestions: source_name, competition_year, question_number, primary_topic (the main topic, in English, such as "Sequences and recurrences"), secondary_topics, question_type (such as "Full solution"), methods, difficulty (1-5), estimated_minutes, maximum_points (full marks for the question), scoring_notes.\n- Use only questions that really appear in the text; do not invent any. You must output one object for every real question, and prompt_text must be non-empty. Output strict JSON with the structure: ${schema}\n\nPage texts:\n${pageBlock}`;
}

async function autoReviewDocument(
  app: App,
  provider: ResolvedProvider,
  documentId: string
): Promise<AutoReviewDocumentResult> {
  const detail = getReviewDocument(app, documentId);
  if (!detail) throw new Error("The document awaiting review doesn't exist.");

  // OCR proofreading tolerates failures per page: a single page failure only records a warning; pages whose ocr_status is already reviewed are skipped (reruns finish instantly).
  let pagesReviewed = 0;
  const ocrWarnings: string[] = [];
  for (const page of detail.pages) {
    if (page.ocrStatus === "reviewed") {
      pagesReviewed += 1;
      continue;
    }
    const ocrText = page.ocrText.trim();
    if (!ocrText) continue;
    try {
      const corrected = pickString(
        parseAiJson(
          await callAi(
            provider,
            "You are a meticulous OCR proofreader for mathematics contest papers. Return valid JSON only.",
            buildOcrPrompt(ocrText),
            150_000,
            {
              app,
              label: `${detail.originalName} OCR page ${page.pageNumber}`,
            }
          )
        ),
        ["corrected_text", "correctedText", "text"],
        40_000
      );
      if (corrected) {
        updatePageOcr(app, page.id, corrected);
        pagesReviewed += 1;
      }
    } catch (error) {
      ocrWarnings.push(
        `Page ${page.pageNumber}: ${error instanceof Error ? error.message : "Proofreading failed"}`
      );
    }
  }

  const fresh = getReviewDocument(app, documentId);
  if (!fresh) throw new Error("Failed to read the document awaiting review.");
  const pageTexts = fresh.pages
    .map(page => ({
      id: page.id,
      pageNumber: page.pageNumber,
      text: page.ocrText.trim(),
    }))
    .filter(page => page.text);
  if (!pageTexts.length)
    throw new Error(
      `“${fresh.originalName}” has no OCR text to split; handle the pages whose OCR failed first.`
    );

  // Splitting is called in chunks: 3 pages each time; a failed chunk is retried page by page; only when a single page also fails is the whole page text used as a fallback.
  let pairs: Array<{ draft: QuestionDraft; meta: QuestionBankMetadataInput }> =
    [];
  const splitWarnings: string[] = [];
  const splitChunk = async (
    chunk: Array<{ id: string; pageNumber: number; text: string }>
  ) => {
    const split = parseAiJson(
      await callAi(
        provider,
        "You are an expert Euclid mathematics contest paper archivist. Return valid JSON only.",
        buildSplitPrompt(chunk, fresh.originalName),
        180_000,
        {
          app,
          label: `${fresh.originalName} split P${chunk[0]!.pageNumber}-P${chunk[chunk.length - 1]!.pageNumber}`,
        }
      )
    );
    const rawQuestions = Array.isArray(split.questions)
      ? (split.questions as unknown[])
      : Array.isArray(split.items)
        ? (split.items as unknown[])
        : [];
    const chunkPairs = rawQuestions
      .slice(0, 40)
      .map((rawQuestion, index) => {
        const question = (rawQuestion ?? {}) as Record<string, unknown>;
        const pageNumber =
          asOptionalNumber(
            question.page_number ?? question.pageNumber,
            1,
            10_000
          ) ?? chunk[0]!.pageNumber;
        const page =
          fresh.pages.find(item => item.pageNumber === pageNumber) ??
          fresh.pages.find(item => item.id === chunk[0]!.id) ??
          fresh.pages[0]!;
        return normalizeAiQuestion(
          rawQuestion,
          { pageId: page.id, labelPrefix: "", sourceName: fresh.originalName },
          index
        );
      })
      .filter(
        (
          pair
        ): pair is { draft: QuestionDraft; meta: QuestionBankMetadataInput } =>
          pair !== null
      );
    if (!chunkPairs.length)
      throw new Error("The AI returned no valid problem statements");
    return chunkPairs;
  };
  const pageFallback = (page: {
    id: string;
    pageNumber: number;
    text: string;
  }): { draft: QuestionDraft; meta: QuestionBankMetadataInput } => ({
    draft: {
      id: randomUUID(),
      pageId: page.id,
      label: `P${page.pageNumber}`,
      title: `${fresh.originalName} · page ${page.pageNumber}`,
      promptText: page.text.slice(0, 20_000),
      ordinal: 0,
      subquestions: [],
    },
    meta: {
      sourceName: fresh.originalName,
      primaryTopic: "Uncategorized",
      secondaryTopics: [],
      questionType: "Full solution",
      methods: [],
      proofRequired: false,
      scoringNotes:
        "AI splitting failed, so this was archived from the original page text as a fallback; revise it in the question bank.",
      priority: 2,
      tags: [
        {
          category: "Source",
          value: "AI automatic review",
          source: "ai_suggestion",
        },
      ],
      subquestions: [],
    } satisfies QuestionBankMetadataInput,
  });
  const CHUNK = 3;
  for (let start = 0; start < pageTexts.length; start += CHUNK) {
    const chunk = pageTexts.slice(start, start + CHUNK);
    try {
      const chunkPairs = await splitChunk(chunk);
      for (const pair of chunkPairs) {
        pair.draft.ordinal = pairs.length + 1;
        pairs.push(pair);
      }
    } catch (chunkError) {
      for (const page of chunk) {
        try {
          const singlePairs = await splitChunk([page]);
          for (const pair of singlePairs) {
            pair.draft.ordinal = pairs.length + 1;
            pairs.push(pair);
          }
        } catch (pageError) {
          splitWarnings.push(
            `Page ${page.pageNumber} splitting failed and fell back to the whole page (${pageError instanceof Error ? pageError.message : "unknown reason"})`
          );
          const pair = pageFallback(page);
          pair.draft.ordinal = pairs.length + 1;
          pairs.push(pair);
        }
      }
      void chunkError;
    }
  }
  if (!pairs.length) pairs = pageTexts.map(pageFallback);

  saveQuestionDrafts(
    app,
    documentId,
    pairs.map(pair => pair.draft)
  );
  const { published, failures } = publishDraftsIndividually(
    app,
    documentId,
    pairs
  );
  if (!published.length)
    throw new Error(
      `Publishing failed for every question in “${fresh.originalName}”: ${failures.join("; ") || "unknown reason"}${[...ocrWarnings, ...splitWarnings].length ? `. Warnings during processing: ${[...ocrWarnings, ...splitWarnings].join("; ")}` : ""}`
    );
  return {
    sourceDocumentId: documentId,
    originalName: fresh.originalName,
    pagesReviewed,
    questionsPublished: published.length,
    warnings: [...ocrWarnings, ...splitWarnings],
  };
}

export async function autoReviewAllDocuments(
  app: App,
  storage: SecureStringStorage,
  platform?: NodeJS.Platform
): Promise<AutoReviewSummary> {
  const provider = (await getAiProviderForUse(
    app,
    storage,
    undefined,
    platform
  )) as ResolvedProvider;
  const bankBySource = new Map<string, number>();
  for (const question of listQuestionBank(app, { limit: 500 })) {
    if (question.status !== "published") continue;
    bankBySource.set(
      question.sourceDocumentId,
      (bankBySource.get(question.sourceDocumentId) ?? 0) + 1
    );
  }
  // Pending = documents that don't yet have any question published to the bank (including old documents whose pages are all confirmed but with zero published).
  const pending = listReviewDocuments(app).filter(
    document => (bankBySource.get(document.sourceDocumentId) ?? 0) === 0
  );
  if (!pending.length)
    throw new Error(
      "There are no documents to process right now: every document already has questions published to the bank."
    );
  const documents: AutoReviewDocumentResult[] = [];
  const failures: string[] = [];
  logAutoReview(
    app,
    `Automatic review started: ${pending.map(document => document.originalName).join(", ") || "no pending documents"}`
  );
  for (const document of pending) {
    try {
      const result = await autoReviewDocument(
        app,
        provider,
        document.sourceDocumentId
      );
      documents.push(result);
      logAutoReview(
        app,
        `“${result.originalName}” done: proofread ${result.pagesReviewed} pages, published ${result.questionsPublished} questions${result.warnings.length ? `; ${result.warnings.length} warnings` : ""}`
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Processing failed";
      failures.push(`“${document.originalName}”: ${message}`);
      logAutoReview(app, `“${document.originalName}” failed: ${message}`);
    }
  }
  if (!documents.length)
    throw new Error(
      `AI automatic review couldn't complete any document.\n${failures.join("\n")}`
    );
  return {
    providerLabel: provider.providerLabel,
    model: provider.model,
    documents,
    failures,
  };
}

/* ---------------------------------------------------------------- */
/* AI variant authoring: generate new questions in the style of an existing question and publish them */
/* ---------------------------------------------------------------- */

function buildVariantPrompt(
  original: {
    title: string;
    promptText: string;
    primaryTopic: string;
    difficulty?: number;
    maximumPoints?: number;
    subquestions: Array<{ label: string; promptText: string }>;
  },
  count: number
) {
  const originalText = [
    `Question title: ${original.title}`,
    `Problem statement:\n${original.promptText}`,
    original.subquestions.length
      ? `Parts:\n${original.subquestions.map(sub => `${sub.label} ${sub.promptText}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  const schema = `{"questions":[{"title":string,"prompt_text":string,"subquestions":[{"label":string,"text":string}],"metadata":{"primary_topic":string,"question_type":string,"methods":string[],"difficulty":number,"estimated_minutes":number,"maximum_points":number,"scoring_notes":string}}]}`;
  return `You are a problem-setting expert for the Euclid Mathematics Contest. Below is an archived original question. Following its question type, topic and difficulty, write ${count} brand-new variant questions:\n- The variants must test the same kind of mathematical method, but the context, data or reasoning path must change substantially; don't just change the numbers.\n- Write the problem statements in English (consistent with real Euclid papers), keeping rigorous mathematical wording; title is a short English summary.\n- The part structure is similar to the original; difficulty follows the original (${original.difficulty ?? 3}/5), and maximum_points follows the original (${original.maximumPoints ?? 10} points).\n- Every variant's prompt_text must be non-empty. Output strict JSON with the structure: ${schema}\n\nOriginal question:\n${originalText.slice(0, 20_000)}`;
}

export async function generateVariantQuestions(
  app: App,
  storage: SecureStringStorage,
  input: VariantGenerateInput,
  platform?: NodeJS.Platform
) {
  const count = Math.max(1, Math.min(5, Math.round(input.count ?? 1)));
  const original = getQuestionBankQuestion(app, input.questionId);
  if (!original)
    throw new Error("The question to generate variants for doesn't exist.");
  const provider = (await getAiProviderForUse(
    app,
    storage,
    undefined,
    platform
  )) as ResolvedProvider;
  const data = parseAiJson(
    await callAi(
      provider,
      "You are an expert Euclid mathematics contest item writer. Return valid JSON only.",
      buildVariantPrompt(
        {
          title: original.title || original.label,
          promptText: original.promptText,
          primaryTopic: original.primaryTopic,
          difficulty: original.difficulty ?? undefined,
          maximumPoints: original.maximumPoints ?? undefined,
          subquestions: original.subquestions,
        },
        count
      )
    )
  );
  const rawQuestions = Array.isArray(data.questions)
    ? (data.questions as unknown[])
    : [];
  if (!rawQuestions.length)
    throw new Error("The AI returned no usable variant questions.");

  const pairs = rawQuestions
    .slice(0, count)
    .map((rawQuestion, index) =>
      normalizeAiQuestion(
        rawQuestion,
        {
          pageId: original.pageId,
          labelPrefix: `${original.label}-v`,
          sourceName: original.sourceName,
          primaryTopic: original.primaryTopic,
          difficulty: original.difficulty ?? undefined,
          maximumPoints: original.maximumPoints ?? undefined,
          questionType: original.questionType,
        },
        index
      )
    )
    .filter(
      (
        pair
      ): pair is { draft: QuestionDraft; meta: QuestionBankMetadataInput } =>
        pair !== null
    );
  for (const pair of pairs) {
    pair.meta.tags = [
      { category: "Source", value: "AI variant", source: "ai_suggestion" },
      {
        category: "Prototype",
        value: `${original.sourceName} · ${original.label}`,
        source: "ai_suggestion",
      },
    ];
  }
  if (!pairs.length)
    throw new Error(
      "The variant questions returned by the AI lack valid problem statements."
    );
  saveQuestionDrafts(
    app,
    original.sourceDocumentId,
    pairs.map(pair => pair.draft)
  );
  const { published, failures } = publishDraftsIndividually(
    app,
    original.sourceDocumentId,
    pairs
  );
  if (!published.length)
    throw new Error(
      `Failed to publish the variant questions: ${failures.join("; ") || "unknown reason"}`
    );
  return published;
}

/* ---------------------------------------------------------------- */
/* AI exam assembly: pick a balanced 10-question mock exam from the question bank */
/* ---------------------------------------------------------------- */

function buildComposePrompt(catalog: Array<Record<string, unknown>>) {
  const schema = `{"question_ids":[string],"rationale":string}`;
  return `You are the exam assembler for the Euclid Mathematics Contest (Euclid Contest). A real Euclid paper has 10 main problems, 100 marks in total, difficulty from easy to hard, covering several modules such as algebra, geometry, sequences, counting and probability, analytic geometry and proof. Choose exactly 10 questions from the question bank list below to make a mock paper:\n- Cover as many different primary_topic values as possible, with no more than 2 questions on the same topic.\n- Order the overall difficulty from easy to hard, with the difficulty and point distribution as close to a real paper as possible.\n- Use only ids that appear in the list; never invent any. Output strict JSON: ${schema}\n\nQuestion bank list (JSON lines):\n${catalog.map(item => JSON.stringify(item)).join("\n")}`;
}

export function fallbackSelection(
  bank: ReturnType<typeof listQuestionBank>
): string[] {
  const byTopic = new Map<string, ReturnType<typeof listQuestionBank>>();
  for (const question of bank) {
    const key = question.primaryTopic || "Uncategorized";
    const list = byTopic.get(key) ?? [];
    list.push(question);
    byTopic.set(key, list);
  }
  const buckets = Array.from(byTopic.values()).map(list =>
    list.sort((a, b) => (a.difficulty ?? 3) - (b.difficulty ?? 3))
  );
  const picked: string[] = [];
  let round = 0;
  while (picked.length < 10) {
    let advanced = false;
    for (const bucket of buckets) {
      if (bucket[round]) {
        picked.push(bucket[round].id);
        advanced = true;
        if (picked.length === 10) break;
      }
    }
    if (!advanced) break;
    round += 1;
  }
  return picked.slice(0, 10);
}

export async function composeMockExamWithAi(
  app: App,
  storage: SecureStringStorage,
  input: MockExamComposeInput,
  platform?: NodeJS.Platform
) {
  const bank = listQuestionBank(app, { limit: 500 }).filter(
    question => question.status === "published"
  );
  if (bank.length < 10)
    throw new Error(
      `The official question bank has only ${bank.length} published questions; AI exam assembly needs at least 10. First run “AI automatic review” in the review workbench, or generate variants of existing questions.`
    );
  const provider = (await getAiProviderForUse(
    app,
    storage,
    undefined,
    platform
  )) as ResolvedProvider;

  let pickedIds: string[] = [];
  let rationale = "";
  try {
    const catalog = bank.map(question => ({
      id: question.id,
      source: question.sourceName,
      label: question.label,
      topic: question.primaryTopic,
      difficulty: question.difficulty,
      points: question.maximumPoints,
      type: question.questionType,
    }));
    const data = parseAiJson(
      await callAi(
        provider,
        "You are the paper composition officer of the Euclid mathematics contest. Return valid JSON only.",
        buildComposePrompt(catalog) + aiLanguageNote(app),
        120_000
      )
    );
    const ids = Array.isArray(data.question_ids)
      ? data.question_ids.map(id => asString(id, 64)).filter(Boolean)
      : [];
    const unique = Array.from(new Set(ids)).filter(id =>
      bank.some(question => question.id === id)
    );
    if (unique.length >= 10) {
      pickedIds = unique.slice(0, 10);
      rationale = asString(data.rationale, 400);
    }
  } catch {
    /* When AI selection fails, fall back to a local balanced selection */
  }
  if (pickedIds.length !== 10) pickedIds = fallbackSelection(bank);
  if (pickedIds.length !== 10)
    throw new Error(
      "The question bank doesn't have enough questions for a 10-question mock exam."
    );

  const title =
    input.title?.trim() ||
    `AI-assembled · Euclid full mock exam · ${new Date().toLocaleDateString("en-CA")}`;
  const exam = createMockExam(app, {
    title,
    questionIds: pickedIds,
    durationSeconds: 150 * 60,
  });
  return {
    exam,
    rationale,
    providerLabel: provider.providerLabel,
    model: provider.model,
  };
}
