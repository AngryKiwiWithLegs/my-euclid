/**
 * Euclid Archive: the AI automatic review and question-authoring pipeline.
 * Uses the user's configured default AI service (OpenAI-compatible) for OCR proofreading, question splitting and metadata suggestions;
 * every output still goes through the existing draft→publish pipeline with source links kept; the key is decrypted only temporarily in the main process, never written to disk or returned to the renderer.
 */
import { randomUUID } from "node:crypto";
import type { App } from "electron";
import { getAiProviderForUse, type SecureStringStorage } from "./ai-config.js";
import { createMockExam, getQuestionBankQuestion, getReviewDocument, listQuestionBank, listReviewDocuments, publishQuestionDrafts, saveQuestionDrafts, updatePageOcr } from "./database.js";
import type { AutoReviewDocumentResult, AutoReviewSummary, MockExamComposeInput, PublishQuestionDraftInput, QuestionBankMetadataInput, QuestionDraft, VariantGenerateInput } from "./types.js";

type ResolvedProvider = { id: string; providerLabel: string; baseUrl: string; model: string; apiKey: string };

async function callAi(provider: ResolvedProvider, systemPrompt: string, userPrompt: string, timeoutMs = 150_000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${provider.baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${provider.apiKey}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ model: provider.model, temperature: 0, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: userPrompt }], response_format: { type: "json_object" } }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Service returned HTTP ${response.status}.`);
    const json = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
    const content = typeof json.choices?.[0]?.message?.content === "string" ? json.choices[0].message.content : "";
    if (!content.trim()) throw new Error("The AI service returned no content.");
    return content;
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error("AI 服务响应超时，请稍后重试或更换模型。");
    throw new Error(error instanceof Error ? `AI 服务调用失败：${error.message}` : "AI 服务调用失败。");
  } finally {
    clearTimeout(timer);
  }
}

function parseAiJson(content: string): Record<string, unknown> {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? content;
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("AI 返回内容不是可解析的 JSON。");
  return JSON.parse(fenced.slice(start, end + 1)) as Record<string, unknown>;
}

function asString(value: unknown, limit: number): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function asStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  return Array.isArray(value) ? value.slice(0, maxItems).map(item => asString(item, maxLen)).filter(Boolean) : [];
}

function asOptionalNumber(value: unknown, min: number, max: number): number | undefined {
  const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : NaN;
  return Number.isFinite(number) && number >= min && number <= max ? number : undefined;
}

/* ---------------------------------------------------------------- */
/* AI automatic review: OCR proofreading → question splitting → confirm drafts → publish to the bank */
/* ---------------------------------------------------------------- */

function buildOcrPrompt(ocrText: string) {
  return `Below is the OCR text of one page of a math contest paper. Proofread obvious recognition errors in it: fix math symbols, superscripts and subscripts, punctuation and obvious typos, keeping the original content, language and meaning completely unchanged; leave characters you can't be sure of as they are. Do not translate, do not rewrite, do not add explanations.\nOutput strict JSON: {"corrected_text": string}\n\nOCR text:\n${ocrText.slice(0, 30_000)}`;
}

function buildSplitPrompt(pages: Array<{ page_number: number; text: string }>, originalName: string) {
  const pageBlock = pages.map(page => `【第 ${page.page_number} 页】\n${page.text.slice(0, 12_000)}`).join("\n\n");
  const schema = `{"questions":[{"page_number":number,"label":string,"title":string,"prompt_text":string,"subquestions":[{"label":string,"text":string}],"metadata":{"source_name":string,"competition_year":number|null,"question_number":number|null,"primary_topic":string,"secondary_topics":string[],"question_type":string,"methods":string[],"difficulty":number|null,"estimated_minutes":number|null,"maximum_points":number|null,"scoring_notes":string}}]}`;
  return `你是欧几里得数学竞赛（Euclid Mathematics Contest）的试卷档案专家。下面是试卷《${originalName}》各页的 OCR 文本。请把整份资料切分为独立的题目（大题）：\n- 每道题包含题号 label（如 "1"、"3"）、简短中文标题 title、完整题面 prompt_text（保留英文原题文本与数学记号，不要翻译）。\n- 大题下的小问拆分为 subquestions（label 如 "(a)"，text 为该小问文本）。没有小问时留空数组。\n- metadata 给出归档建议：source_name（来源试卷名）、competition_year、question_number、primary_topic（主考点，中文，如"数列与递推"）、secondary_topics、question_type（如"解答题"）、methods（解法关键词）、difficulty（1-5）、estimated_minutes、maximum_points（该题满分）、scoring_notes（得分点提示）。\n- 只依据文本中真实出现的题目；不要编造。输出严格 JSON，结构：${schema}\n\n各页文本：\n${pageBlock}`;
}

async function autoReviewDocument(app: App, provider: ResolvedProvider, documentId: string): Promise<AutoReviewDocumentResult> {
  const detail = getReviewDocument(app, documentId);
  if (!detail) throw new Error("The document awaiting review doesn't exist.");

  let pagesReviewed = 0;
  for (const page of detail.pages) {
    const ocrText = page.ocrText.trim();
    if (!ocrText) continue;
    const corrected = asString(parseAiJson(await callAi(provider, "You are a meticulous OCR proofreader for mathematics contest papers. Return valid JSON only.", buildOcrPrompt(ocrText))).corrected_text, 40_000);
    if (corrected) {
      updatePageOcr(app, page.id, corrected);
      pagesReviewed += 1;
    }
  }

  const fresh = getReviewDocument(app, documentId);
  if (!fresh) throw new Error("Failed to read the document awaiting review.");
  const pageTexts = fresh.pages.map(page => ({ page_number: page.pageNumber, text: page.ocrText.trim() })).filter(page => page.text);
  if (!pageTexts.length) throw new Error(`《${fresh.originalName}》没有可切分的 OCR 文本；请先在审核工作台处理 OCR 失败的页面。`);

  const split = parseAiJson(await callAi(provider, "You are an expert Euclid mathematics contest paper archivist. Return valid JSON only.", buildSplitPrompt(pageTexts, fresh.originalName)));
  const rawQuestions = Array.isArray(split.questions) ? split.questions as unknown[] : [];
  if (!rawQuestions.length) throw new Error(`AI 未为《${fresh.originalName}》返回任何题目切分。`);

  const drafts: QuestionDraft[] = [];
  const metas: QuestionBankMetadataInput[] = [];
  rawQuestions.slice(0, 40).forEach((rawQuestion, index) => {
    const question = rawQuestion as Record<string, unknown>;
    const promptText = asString(question.prompt_text, 20_000);
    if (!promptText) return;
    const pageNumber = asOptionalNumber(question.page_number, 1, 10_000) ?? 1;
    const page = fresh.pages.find(item => item.pageNumber === pageNumber) ?? fresh.pages[0];
    if (!page) return;
    const parsedSubquestions = Array.isArray(question.subquestions) ? (question.subquestions as unknown[]).slice(0, 12).map((rawSub, subIndex) => {
      const sub = rawSub as Record<string, unknown>;
      return { id: randomUUID(), label: asString(sub.label, 20) || `(${String.fromCharCode(97 + subIndex)})`, text: asString(sub.text, 8_000), ordinal: subIndex + 1 };
    }).filter(sub => sub.text) : [];
    const draft: QuestionDraft = { id: randomUUID(), pageId: page.id, label: asString(question.label, 20) || String(index + 1), title: asString(question.title, 300) || `题目 ${index + 1}`, promptText, ordinal: drafts.length + 1, subquestions: parsedSubquestions };
    const meta = (question.metadata ?? {}) as Record<string, unknown>;
    drafts.push(draft);
    metas.push({
      sourceName: asString(meta.source_name, 200) || fresh.originalName,
      competitionYear: asOptionalNumber(meta.competition_year, 1900, 2100),
      questionNumber: asOptionalNumber(meta.question_number, 1, 100),
      primaryTopic: asString(meta.primary_topic, 60) || "未分类",
      secondaryTopics: asStringArray(meta.secondary_topics, 8, 40),
      difficulty: asOptionalNumber(meta.difficulty, 1, 5),
      questionType: asString(meta.question_type, 60) || "解答题",
      methods: asStringArray(meta.methods, 8, 60),
      proofRequired: false,
      estimatedMinutes: asOptionalNumber(meta.estimated_minutes, 1, 300),
      maximumPoints: asOptionalNumber(meta.maximum_points, 0.5, 100),
      scoringNotes: asString(meta.scoring_notes, 2_000),
      priority: 2,
      tags: [{ category: "来源", value: "AI 自动审核", source: "ai_suggestion" }],
      subquestions: draft.subquestions.map(sub => ({ sourceSubquestionDraftId: sub.id, ordinal: sub.ordinal, label: sub.label, promptText: sub.text })),
    });
  });

  if (!drafts.length) throw new Error(`AI 为《${fresh.originalName}》返回的切分中没有有效题面。`);
  saveQuestionDrafts(app, documentId, drafts);
  publishQuestionDrafts(app, documentId, drafts.map((draft, index) => ({ questionDraftId: draft.id!, metadata: metas[index] })));
  return { sourceDocumentId: documentId, originalName: fresh.originalName, pagesReviewed, questionsPublished: drafts.length };
}

export async function autoReviewAllDocuments(app: App, storage: SecureStringStorage, platform?: NodeJS.Platform): Promise<AutoReviewSummary> {
  const provider = await getAiProviderForUse(app, storage, undefined, platform) as ResolvedProvider;
  const pending = listReviewDocuments(app).filter(document => document.reviewStatus === "needs_review");
  if (!pending.length) throw new Error("当前没有待审核资料；全部资料都已完成审核。");
  const documents: AutoReviewDocumentResult[] = [];
  const failures: string[] = [];
  for (const document of pending) {
    try {
      documents.push(await autoReviewDocument(app, provider, document.sourceDocumentId));
    } catch (error) {
      failures.push(`《${document.originalName}》：${error instanceof Error ? error.message : "处理失败"}`);
    }
  }
  if (!documents.length) throw new Error(`AI 自动审核未能完成任何资料。\n${failures.join("\n")}`);
  return { providerLabel: provider.providerLabel, model: provider.model, documents, failures };
}

/* ---------------------------------------------------------------- */
/* AI variant authoring: generate new questions in the style of an existing question and publish them */
/* ---------------------------------------------------------------- */

function buildVariantPrompt(original: { title: string; promptText: string; primaryTopic: string; difficulty?: number; maximumPoints?: number; subquestions: Array<{ label: string; promptText: string }> }, count: number) {
  const originalText = [`题目标题：${original.title}`, `题面：\n${original.promptText}`, original.subquestions.length ? `小问：\n${original.subquestions.map(sub => `${sub.label} ${sub.promptText}`).join("\n")}` : ""].filter(Boolean).join("\n\n");
  const schema = `{"questions":[{"title":string,"prompt_text":string,"subquestions":[{"label":string,"text":string}],"metadata":{"primary_topic":string,"question_type":string,"methods":string[],"difficulty":number,"estimated_minutes":number,"maximum_points":number,"scoring_notes":string}}]}`;
  return `你是欧几里得数学竞赛的命题专家。下面是一道已归档的原题。请仿照它的题型、考点与难度，编写 ${count} 道全新的变式题：\n- 变式题必须考查同类数学方法，但情境、数据或推理路径要有实质变化，不能只是改数字。\n- 题面用英文书写（与 Euclid 真题一致），保留严格的数学表述；title 用简短中文概括。\n- 小问结构与原题类似；difficulty 参考原题（${original.difficulty ?? 3}/5），maximum_points 参考原题（${original.maximumPoints ?? 10} 分）。\n- 输出严格 JSON，结构：${schema}\n\n原题：\n${originalText.slice(0, 20_000)}`;
}

export async function generateVariantQuestions(app: App, storage: SecureStringStorage, input: VariantGenerateInput, platform?: NodeJS.Platform) {
  const count = Math.max(1, Math.min(5, Math.round(input.count ?? 1)));
  const original = getQuestionBankQuestion(app, input.questionId);
  if (!original) throw new Error("The question to generate variants for doesn't exist.");
  const provider = await getAiProviderForUse(app, storage, undefined, platform) as ResolvedProvider;
  const data = parseAiJson(await callAi(provider, "You are an expert Euclid mathematics contest item writer. Return valid JSON only.", buildVariantPrompt({ title: original.title || original.label, promptText: original.promptText, primaryTopic: original.primaryTopic, difficulty: original.difficulty ?? undefined, maximumPoints: original.maximumPoints ?? undefined, subquestions: original.subquestions }, count)));
  const rawQuestions = Array.isArray(data.questions) ? data.questions as unknown[] : [];
  if (!rawQuestions.length) throw new Error("The AI returned no usable variant questions.");

  const drafts: QuestionDraft[] = [];
  const metas: QuestionBankMetadataInput[] = [];
  rawQuestions.slice(0, count).forEach((rawQuestion, index) => {
    const question = rawQuestion as Record<string, unknown>;
    const promptText = asString(question.prompt_text, 20_000);
    if (!promptText) return;
    const parsedSubquestions = Array.isArray(question.subquestions) ? (question.subquestions as unknown[]).slice(0, 12).map((rawSub, subIndex) => {
      const sub = rawSub as Record<string, unknown>;
      return { id: randomUUID(), label: asString(sub.label, 20) || `(${String.fromCharCode(97 + subIndex)})`, text: asString(sub.text, 8_000), ordinal: subIndex + 1 };
    }).filter(sub => sub.text) : [];
    const draft: QuestionDraft = { id: randomUUID(), pageId: original.pageId, label: `${original.label}-v${index + 1}`, title: asString(question.title, 300) || `${original.title || original.label} · 变式 ${index + 1}`, promptText, ordinal: index + 1, subquestions: parsedSubquestions };
    const meta = (question.metadata ?? {}) as Record<string, unknown>;
    drafts.push(draft);
    metas.push({
      sourceName: original.sourceName,
      competitionYear: undefined,
      questionNumber: undefined,
      primaryTopic: asString(meta.primary_topic, 60) || original.primaryTopic || "未分类",
      secondaryTopics: asStringArray(meta.secondary_topics, 8, 40),
      difficulty: asOptionalNumber(meta.difficulty, 1, 5) ?? original.difficulty ?? undefined,
      questionType: asString(meta.question_type, 60) || original.questionType || "解答题",
      methods: asStringArray(meta.methods, 8, 60),
      proofRequired: false,
      estimatedMinutes: asOptionalNumber(meta.estimated_minutes, 1, 300),
      maximumPoints: asOptionalNumber(meta.maximum_points, 0.5, 100) ?? original.maximumPoints ?? undefined,
      scoringNotes: asString(meta.scoring_notes, 2_000),
      priority: 2,
      tags: [{ category: "来源", value: "AI 变式", source: "ai_suggestion" }, { category: "原型", value: `${original.sourceName} · ${original.label}`, source: "ai_suggestion" }],
      subquestions: draft.subquestions.map(sub => ({ sourceSubquestionDraftId: sub.id, ordinal: sub.ordinal, label: sub.label, promptText: sub.text })),
    });
  });

  if (!drafts.length) throw new Error("AI 返回的变式题缺少有效题面。");
  saveQuestionDrafts(app, original.sourceDocumentId, drafts);
  return publishQuestionDrafts(app, original.sourceDocumentId, drafts.map((draft, index) => ({ questionDraftId: draft.id!, metadata: metas[index] })));
}

/* ---------------------------------------------------------------- */
/* AI exam assembly: pick a balanced 10-question mock exam from the question bank */
/* ---------------------------------------------------------------- */

function buildComposePrompt(catalog: Array<Record<string, unknown>>) {
  const schema = `{"question_ids":[string],"rationale":string}`;
  return `You are the exam assembler for the Euclid Mathematics Contest (Euclid Contest). A real Euclid paper has 10 main problems, 100 marks in total, difficulty from easy to hard, covering several modules such as algebra, geometry, sequences, counting and probability, analytic geometry and proof. Choose exactly 10 questions from the question bank list below to make a mock paper:\n- Cover as many different primary_topic values as possible, with no more than 2 questions on the same topic.\n- Order the overall difficulty from easy to hard, with the difficulty and point distribution as close to a real paper as possible.\n- Use only ids that appear in the list; never invent any. Output strict JSON: ${schema}\n\nQuestion bank list (JSON lines):\n${catalog.map(item => JSON.stringify(item)).join("\n")}`;
}

function fallbackSelection(bank: ReturnType<typeof listQuestionBank>): string[] {
  const byTopic = new Map<string, ReturnType<typeof listQuestionBank>>();
  for (const question of bank) {
    const key = question.primaryTopic || "Uncategorized";
    const list = byTopic.get(key) ?? [];
    list.push(question);
    byTopic.set(key, list);
  }
  const buckets = Array.from(byTopic.values()).map(list => list.sort((a, b) => (a.difficulty ?? 3) - (b.difficulty ?? 3)));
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

export async function composeMockExamWithAi(app: App, storage: SecureStringStorage, input: MockExamComposeInput, platform?: NodeJS.Platform) {
  const bank = listQuestionBank(app, { limit: 500 }).filter(question => question.status === "published");
  if (bank.length < 10) throw new Error(`正式题库只有 ${bank.length} 道已发布题目；AI 组卷需要至少 10 道。可先在审核工作台运行“AI 自动审核”，或对现有题目生成变式。`);
  const provider = await getAiProviderForUse(app, storage, undefined, platform) as ResolvedProvider;

  let pickedIds: string[] = [];
  let rationale = "";
  try {
    const catalog = bank.map(question => ({ id: question.id, source: question.sourceName, label: question.label, topic: question.primaryTopic, difficulty: question.difficulty, points: question.maximumPoints, type: question.questionType }));
    const data = parseAiJson(await callAi(provider, "You are the paper composition officer of the Euclid mathematics contest. Return valid JSON only.", buildComposePrompt(catalog), 120_000));
    const ids = Array.isArray(data.question_ids) ? data.question_ids.map(id => asString(id, 64)).filter(Boolean) : [];
    const unique = Array.from(new Set(ids)).filter(id => bank.some(question => question.id === id));
    if (unique.length >= 10) {
      pickedIds = unique.slice(0, 10);
      rationale = asString(data.rationale, 400);
    }
  } catch {
    /* When AI selection fails, fall back to a local balanced selection */
  }
  if (pickedIds.length !== 10) pickedIds = fallbackSelection(bank);
  if (pickedIds.length !== 10) throw new Error("题库题目不足以组成 10 题模考卷。");

  const title = input.title?.trim() || `AI 组卷 · Euclid 全真模拟 · ${new Date().toLocaleDateString("zh-CN")}`;
  const exam = createMockExam(app, { title, questionIds: pickedIds, durationSeconds: 150 * 60 });
  return { exam, rationale, providerLabel: provider.providerLabel, model: provider.model };
}