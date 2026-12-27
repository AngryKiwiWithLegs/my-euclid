import { aiLanguageNote } from "./preferences.js";
import { randomUUID } from "node:crypto";
import type { App } from "electron";
import { getAiProviderForUse, type SecureStringStorage } from "./ai-config.js";
import {
  appendTutorMessage,
  createAiRunAudit,
  createTutorSession,
  getPracticeSession,
  getQuestionBankQuestion,
  getTutorSession,
  saveAiAssessmentDraft,
  saveTutorPlan,
  updateAiRunAudit,
} from "./database.js";
import { composeQuestionText, describeFigures } from "./question-text.js";
import type {
  AiAssessmentPrepareInput,
  AiAssessmentPreview,
  AiAssessmentRunResult,
  AiConnectionResult,
  AssessmentMistakeInput,
  AssessmentModuleInput,
  AssessmentEvidenceInput,
  SaveAssessmentInput,
  TutorPlan,
  TutorPrepareInput,
  TutorPreview,
  TutorSession,
} from "./types.js";

export type AuthorizedAssessment = AiAssessmentPreview & {
  responseId: string;
  sessionId: string;
  providerId: string;
};
const authorizations = new Map<string, AuthorizedAssessment>();
type AuthorizedTutor = TutorPreview & { providerId: string };
const tutorAuthorizations = new Map<string, AuthorizedTutor>();
const validCategories = new Set([
  "conceptual",
  "method",
  "reasoning",
  "completeness",
  "calculation",
  "communication",
  "time",
  "other",
]);
const validSeverities = new Set(["minor", "moderate", "major"]);

/** Clears expired unused authorization tokens, so the Map doesn't grow without bound with use. */
function pruneExpiredAuthorizations() {
  const now = Date.now();
  for (const [token, preview] of authorizations)
    if (Date.parse(preview.expiresAt) < now) authorizations.delete(token);
  for (const [token, preview] of tutorAuthorizations)
    if (Date.parse(preview.expiresAt) < now) tutorAuthorizations.delete(token);
}

function apiUrl(baseUrl: string, route: string) {
  return `${baseUrl.replace(/\/$/, "")}${route}`;
}
function safeFailure(error: unknown) {
  if (error instanceof DOMException && error.name === "AbortError")
    return "The request timed out; nothing was saved.";
  if (
    error instanceof Error &&
    (error.message.startsWith("Service returned HTTP") ||
      error.message.startsWith("AI ") ||
      error.message.startsWith("The AI explanation") ||
      error.message.includes("scoring JSON") ||
      error.message.includes("scoring criteria") ||
      error.message.includes("error cause categories") ||
      error.message.includes("module breakdown"))
  )
    return error.message;
  return "The AI service request failed; nothing was saved.";
}
async function requestModels(baseUrl: string, apiKey: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(apiUrl(baseUrl, "/models"), {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!response.ok)
      throw new Error(`Service returned HTTP ${response.status}.`);
    const json = (await response.json()) as { data?: Array<{ id?: unknown }> };
    const models = Array.isArray(json.data)
      ? json.data
          .map(item => (typeof item?.id === "string" ? item.id : ""))
          .filter(Boolean)
          .slice(0, 200)
      : [];
    return models;
  } finally {
    clearTimeout(timer);
  }
}

export async function testAiProvider(
  app: App,
  storage: SecureStringStorage,
  providerId: string,
  platform?: NodeJS.Platform
): Promise<AiConnectionResult> {
  const provider = await getAiProviderForUse(
    app,
    storage,
    providerId,
    platform
  );
  const started = Date.now();
  try {
    const models = await requestModels(provider.baseUrl, provider.apiKey);
    return {
      providerId,
      ok: true,
      latencyMs: Date.now() - started,
      models,
      message: models.length
        ? `Discovered ${models.length} models.`
        : "Connected to the service, but it returned no recognizable model identifiers.",
    };
  } catch (error) {
    return {
      providerId,
      ok: false,
      latencyMs: Date.now() - started,
      models: [],
      message: safeFailure(error),
    };
  }
}

export async function listAiProviderModels(
  app: App,
  storage: SecureStringStorage,
  providerId: string,
  platform?: NodeJS.Platform
): Promise<AiConnectionResult> {
  return testAiProvider(app, storage, providerId, platform);
}

export async function prepareAiAssessment(
  app: App,
  storage: SecureStringStorage,
  input: AiAssessmentPrepareInput,
  platform?: NodeJS.Platform
): Promise<AiAssessmentPreview> {
  pruneExpiredAuthorizations();
  const session = getPracticeSession(app, input.sessionId);
  const response = session?.responses.find(
    item => item.id === input.responseId
  );
  if (!session || !response)
    throw new Error(
      "The answer version to grade doesn't exist or doesn't belong to the current training session."
    );
  if (
    !input.questionText.trim() ||
    input.questionText.length > 50_000 ||
    !Number.isFinite(input.scoreMaximum) ||
    input.scoreMaximum <= 0 ||
    input.scoreMaximum > 1_000
  )
    throw new Error("Invalid problem statement or full-marks range.");
  const provider = await getAiProviderForUse(app, storage, undefined, platform);
  const token = randomUUID();
  const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
  const preview: AiAssessmentPreview = {
    authorizationToken: token,
    expiresAt,
    providerId: provider.id,
    providerLabel: provider.providerLabel,
    model: provider.model,
    sessionTitle: session.title,
    referenceKey: session.referenceKey,
    answerFormat: response.answerFormat,
    questionText: describeFigures(input.questionText.trim()),
    answerText: response.content,
    scoreMaximum: input.scoreMaximum,
    attachments: response.attachments,
    disclosure: [
      "Will send the problem statement text, the text content of the selected answer version, the answer format and full marks.",
      response.attachments.length
        ? "The current version never uploads paper attachments or original images; attachment names and counts are shown only on this Mac."
        : "This answer has no paper attachments.",
      "The model output is first saved only as an AI scoring draft awaiting review, never written to the official report automatically.",
    ],
  };
  authorizations.set(token, {
    ...preview,
    responseId: response.id,
    sessionId: session.id,
  });
  return preview;
}

function normalizeString(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}
export function parseJson(content: string) {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1] ?? content;
  const start = fenced.indexOf("{");
  const end = fenced.lastIndexOf("}");
  if (start < 0 || end <= start)
    throw new Error("The AI response isn't parseable scoring JSON.");
  return JSON.parse(fenced.slice(start, end + 1)) as Record<string, unknown>;
}
export function normalizeAssessment(
  content: string,
  preview: AuthorizedAssessment
): SaveAssessmentInput {
  const data = parseJson(content);
  const scoreAwarded = Number(data.score_awarded);
  const scoreMaximum = Number(data.score_maximum ?? preview.scoreMaximum);
  if (
    !Number.isFinite(scoreAwarded) ||
    !Number.isFinite(scoreMaximum) ||
    scoreMaximum !== preview.scoreMaximum ||
    scoreAwarded < 0 ||
    scoreAwarded > scoreMaximum
  )
    throw new Error("The total score in the AI scoring JSON is invalid.");
  const evidence: AssessmentEvidenceInput[] = Array.isArray(data.evidence)
    ? data.evidence.slice(0, 30).map((item, ordinal) => {
        const row = item as Record<string, unknown>;
        const maximumPoints = Number(row.maximum_points);
        const awardedPoints = Number(row.awarded_points);
        if (
          !Number.isFinite(maximumPoints) ||
          !Number.isFinite(awardedPoints) ||
          maximumPoints < 0 ||
          awardedPoints < 0 ||
          awardedPoints > maximumPoints
        )
          throw new Error("The AI scoring criteria format is invalid.");
        return {
          criterion: normalizeString(row.criterion, 500),
          maximumPoints,
          awardedPoints,
          rationale: normalizeString(row.rationale, 4_000),
          responseQuote: normalizeString(row.response_quote, 4_000),
          ordinal: ordinal + 1,
        };
      })
    : [];
  if (!evidence.length)
    throw new Error(
      "The AI scoring draft needs at least one entry in its scoring criteria."
    );
  const evidenceMaximum = evidence.reduce(
    (sum, item) => sum + item.maximumPoints,
    0
  );
  const evidenceAwarded = evidence.reduce(
    (sum, item) => sum + item.awardedPoints,
    0
  );
  if (
    Math.abs(evidenceMaximum - scoreMaximum) > 0.001 ||
    Math.abs(evidenceAwarded - scoreAwarded) > 0.001
  )
    throw new Error("The AI scoring criteria don't add up to the total score.");
  const mistakes: AssessmentMistakeInput[] = Array.isArray(data.mistakes)
    ? data.mistakes.slice(0, 20).map((item, ordinal) => {
        const row = item as Record<string, unknown>;
        const category = normalizeString(row.category, 30);
        const severity = normalizeString(row.severity, 30);
        if (!validCategories.has(category) || !validSeverities.has(severity))
          throw new Error("The AI error cause categories format is invalid.");
        return {
          category: category as AssessmentMistakeInput["category"],
          severity: severity as AssessmentMistakeInput["severity"],
          module: normalizeString(row.module, 180),
          note: normalizeString(row.note, 4_000),
          ordinal: ordinal + 1,
        };
      })
    : [];
  const modules: AssessmentModuleInput[] = Array.isArray(data.modules)
    ? data.modules.slice(0, 12).map((item, ordinal) => {
        const row = item as Record<string, unknown>;
        const maximumPoints = Number(row.maximum_points);
        const awardedPoints = Number(row.awarded_points);
        if (
          !Number.isFinite(maximumPoints) ||
          !Number.isFinite(awardedPoints) ||
          maximumPoints <= 0 ||
          awardedPoints < 0 ||
          awardedPoints > maximumPoints
        )
          throw new Error("The AI module breakdown format is invalid.");
        return {
          module: normalizeString(row.module, 180),
          maximumPoints,
          awardedPoints,
          note: normalizeString(row.note, 2_000),
          ordinal: ordinal + 1,
        };
      })
    : [];
  return {
    sessionId: preview.sessionId,
    responseId: preview.responseId,
    status: "draft",
    scoreAwarded,
    scoreMaximum,
    summary: normalizeString(data.summary, 4_000),
    overallFeedback: normalizeString(data.overall_feedback, 12_000),
    evidence,
    mistakes,
    modules,
  };
}

function buildPrompt(preview: AuthorizedAssessment) {
  const schema = `{"score_awarded":number,"score_maximum":${preview.scoreMaximum},"summary":string,"overall_feedback":string,"evidence":[{"criterion":string,"maximum_points":number,"awarded_points":number,"rationale":string,"response_quote":string}],"mistakes":[{"category":"conceptual|method|reasoning|completeness|calculation|communication|time|other","severity":"minor|moderate|major","module":string,"note":string}],"modules":[{"module":string,"maximum_points":number,"awarded_points":number,"note":string}]}`;
  return `You are a rigorous grading assistant for the Euclid Mathematics Contest. Grade only from the problem statement and the answer; don't invent conditions the problem doesn't give. Grade out of ${preview.scoreMaximum} marks. Output strict JSON, no Markdown, no extra text. The points and maximums of the scoring criteria must add up to the total score and ${preview.scoreMaximum} respectively. JSON structure: ${schema}\n\nProblem statement:\n${preview.questionText}\n\nAnswer:\n${preview.answerText || "(This answer version has no sendable text content; never guess from attachments.)"}`;
}

export async function runAuthorizedAiAssessment(
  app: App,
  storage: SecureStringStorage,
  authorizationToken: string,
  platform?: NodeJS.Platform
): Promise<AiAssessmentRunResult> {
  const preview = authorizations.get(authorizationToken);
  if (!preview)
    throw new Error(
      "This AI grading authorization doesn't exist or has already been used; review the send scope again and confirm."
    );
  authorizations.delete(authorizationToken);
  if (Date.parse(preview.expiresAt) < Date.now())
    throw new Error(
      "This AI grading authorization has expired; review the send scope again and confirm."
    );
  const provider = await getAiProviderForUse(
    app,
    storage,
    preview.providerId,
    platform
  );
  const auditId = randomUUID();
  createAiRunAudit(app, {
    id: auditId,
    providerId: provider.id,
    sessionId: preview.sessionId,
    responseId: preview.responseId,
    action: "assessment",
    status: "authorized",
    requestSummary: `Problem statement ${preview.questionText.length} characters; answer text ${preview.answerText.length} characters; full marks ${preview.scoreMaximum}; ${preview.attachments.length} attachments (not uploaded)`,
  });
  updateAiRunAudit(app, auditId, { status: "running" });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch(
      apiUrl(provider.baseUrl, "/chat/completions"),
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
            {
              role: "system",
              content:
                "You are a precise mathematical competition evaluator. Return valid JSON only.",
            },
            {
              role: "user",
              content: buildPrompt(preview) + aiLanguageNote(app),
            },
          ],
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
      }
    );
    if (!response.ok)
      throw new Error(`Service returned HTTP ${response.status}.`);
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content =
      typeof json.choices?.[0]?.message?.content === "string"
        ? json.choices[0].message.content
        : "";
    if (!content)
      throw new Error("The AI service returned no usable scoring content.");
    const assessment = saveAiAssessmentDraft(
      app,
      normalizeAssessment(content, preview)
    );
    const excerpt = content.slice(0, 4_000);
    updateAiRunAudit(app, auditId, {
      status: "succeeded",
      assessmentId: assessment.id,
      responseExcerpt: excerpt,
    });
    return {
      auditId,
      assessment,
      providerLabel: provider.providerLabel,
      model: provider.model,
      responseExcerpt: excerpt,
    };
  } catch (error) {
    const message = safeFailure(error);
    updateAiRunAudit(app, auditId, { status: "failed", errorMessage: message });
    throw new Error(message, { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeTutorPlan(content: string): TutorPlan {
  const data = parseJson(content);
  const methods = Array.isArray(data.methods)
    ? data.methods
        .slice(0, 5)
        .map(item => {
          const row = item as Record<string, unknown>;
          return {
            name: normalizeString(row.name, 120),
            outline: normalizeString(row.outline, 4_000),
            keyIdea: normalizeString(row.key_idea, 2_000),
            pitfalls: normalizeString(row.pitfalls, 2_000),
          };
        })
        .filter(item => item.name && item.outline)
    : [];
  if (methods.length < 3)
    throw new Error(
      "The AI explanation JSON needs at least three complete methods."
    );
  const prerequisiteKnowledge = Array.isArray(data.prerequisite_knowledge)
    ? data.prerequisite_knowledge
        .map(item => normalizeString(item, 500))
        .filter(Boolean)
        .slice(0, 12)
    : [];
  const variants = Array.isArray(data.variants)
    ? data.variants
        .map(item => normalizeString(item, 1_000))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const plan = {
    prerequisiteKnowledge,
    entryPoint: normalizeString(data.entry_point, 4_000),
    thoughtSource: normalizeString(data.thought_source, 4_000),
    methods,
    similarType: normalizeString(data.similar_type, 2_000),
    variants,
    socraticQuestion: normalizeString(data.socratic_question, 2_000),
  };
  if (!plan.entryPoint || !plan.socraticQuestion)
    throw new Error(
      "The AI explanation JSON lacks an entry point or Socratic follow-ups."
    );
  return plan;
}

function buildTutorPrompt(preview: AuthorizedTutor) {
  const schema = `{"prerequisite_knowledge":[string],"entry_point":string,"thought_source":string,"methods":[{"name":string,"outline":string,"key_idea":string,"pitfalls":string}],"similar_type":string,"variants":[string],"socratic_question":string}`;
  return `You are a Socratic tutor for the Euclid Mathematics Contest. Based on the problem statement, make an interactive explanation plan, and don't invent conditions the problem doesn't give. You must give at least three substantially different methods; for each, describe the prerequisite knowledge, where to start, where the idea comes from, key techniques, common pitfalls, the type of similar past problems, and at least two variant follow-up questions. Output strict JSON, no Markdown. Structure: ${schema}\n\nProblem statement:\n${preview.questionText}`;
}

export async function prepareTutorSession(
  app: App,
  storage: SecureStringStorage,
  input: TutorPrepareInput,
  platform?: NodeJS.Platform
): Promise<TutorPreview> {
  pruneExpiredAuthorizations();
  const question = getQuestionBankQuestion(app, input.questionId);
  if (!question)
    throw new Error(
      "The interactive explanation question doesn't exist or hasn't been published yet."
    );
  const provider = await getAiProviderForUse(app, storage, undefined, platform);
  const preview: TutorPreview = {
    authorizationToken: randomUUID(),
    expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
    providerLabel: provider.providerLabel,
    model: provider.model,
    questionId: question.id,
    questionText: describeFigures(composeQuestionText(question)),
    answerText: "",
    disclosure: [
      "Will send the published question's problem statement text and the selected model.",
      "The current interactive explanation never uploads originals, scanned images, paper attachments or handwriting binary data.",
      "Only after confirming is a three-method explanation plan generated and saved as a local interactive session.",
    ],
  };
  tutorAuthorizations.set(preview.authorizationToken, {
    ...preview,
    providerId: provider.id,
  });
  return preview;
}

export async function runAuthorizedTutorSession(
  app: App,
  storage: SecureStringStorage,
  authorizationToken: string,
  platform?: NodeJS.Platform
): Promise<TutorSession> {
  const preview = tutorAuthorizations.get(authorizationToken);
  if (!preview)
    throw new Error(
      "This interactive explanation authorization doesn't exist or has already been used; confirm the send scope again."
    );
  tutorAuthorizations.delete(authorizationToken);
  if (Date.parse(preview.expiresAt) < Date.now())
    throw new Error(
      "This interactive explanation authorization has expired; confirm again."
    );
  const provider = await getAiProviderForUse(
    app,
    storage,
    preview.providerId,
    platform
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch(
      apiUrl(provider.baseUrl, "/chat/completions"),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${provider.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          model: provider.model,
          temperature: 0.25,
          messages: [
            {
              role: "system",
              content:
                "You are a rigorous mathematical contest tutor. Return valid JSON only.",
            },
            {
              role: "user",
              content: buildTutorPrompt(preview) + aiLanguageNote(app),
            },
          ],
          response_format: { type: "json_object" },
        }),
        signal: controller.signal,
      }
    );
    if (!response.ok)
      throw new Error(`Service returned HTTP ${response.status}.`);
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content =
      typeof json.choices?.[0]?.message?.content === "string"
        ? json.choices[0].message.content
        : "";
    if (!content)
      throw new Error(
        "The AI service returned no usable interactive explanation content."
      );
    const plan = normalizeTutorPlan(content);
    const session = createTutorSession(app, {
      questionId: preview.questionId,
      providerId: provider.id,
      questionText: preview.questionText,
      answerText: preview.answerText,
    });
    return saveTutorPlan(app, session.id, plan);
  } catch (error) {
    throw new Error(safeFailure(error), { cause: error });
  } finally {
    clearTimeout(timer);
  }
}

export async function askTutorQuestion(
  app: App,
  storage: SecureStringStorage,
  sessionId: string,
  message: string,
  platform?: NodeJS.Platform
): Promise<TutorSession> {
  const session = getTutorSession(app, sessionId);
  if (!session || session.status !== "active")
    throw new Error(
      "The interactive explanation session doesn't exist or has been archived."
    );
  const updated = appendTutorMessage(app, sessionId, "user", message);
  const provider = await getAiProviderForUse(
    app,
    storage,
    session.providerId,
    platform
  );
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch(
      apiUrl(provider.baseUrl, "/chat/completions"),
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${provider.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: provider.model,
          temperature: 0.3,
          messages: [
            {
              role: "system",
              content:
                "You are a Socratic Euclid contest tutor. Give a concise hint, do not reveal a full solution unless the learner explicitly asks after trying.",
            },
            {
              role: "user",
              content: `Problem statement:\n${session.questionText}\n\nThree-method plan:\n${JSON.stringify(session.plan ?? {})}\n\nStudent follow-up: ${message}${aiLanguageNote(app)}`,
            },
          ],
        }),
        signal: controller.signal,
      }
    );
    if (!response.ok)
      throw new Error(`Service returned HTTP ${response.status}.`);
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const answer =
      typeof json.choices?.[0]?.message?.content === "string"
        ? json.choices[0].message.content.trim()
        : "";
    if (!answer)
      throw new Error("The AI service returned no usable interactive reply.");
    return appendTutorMessage(
      app,
      updated.id,
      "assistant",
      answer.slice(0, 20_000)
    );
  } catch (error) {
    throw new Error(safeFailure(error), { cause: error });
  } finally {
    clearTimeout(timer);
  }
}
