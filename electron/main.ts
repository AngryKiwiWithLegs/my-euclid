import {
  app,
  BrowserWindow,
  type BrowserWindowConstructorOptions,
  dialog,
  ipcMain,
  nativeTheme,
  net,
  safeStorage,
  shell,
} from "electron";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  archiveFiles,
  ensureArchiveDirectory,
  importFileFilters,
} from "./archive.js";
import {
  downloadOfficialPaper,
  listOfficialPapers,
} from "./official-papers.js";
import { exportBackup, preflightBackup, restoreBackup } from "./backup.js";
import {
  createMockExam,
  databaseHealth,
  getAdaptiveTrainingProfile,
  getAssessmentDashboard,
  getAssessmentRecord,
  getDatabase,
  getInkResponse,
  getMockExam,
  getQuestionBankQuestion,
  getQuestionFigure,
  getSessionQuestion,
  listAssessmentRecords,
  listAssessmentSessions,
  listImportJobs,
  listMockExams,
  listQuestionBank,
  publishQuestionDrafts,
  saveAssessmentRecord,
  saveInkResponse,
  saveKnowledgeEdge,
  saveKnowledgeNode,
  saveQuestionIrtParameter,
  startMockExam,
  submitMockExam,
} from "./database.js";
import {
  getReviewDocument,
  listReviewDocuments,
  saveQuestionDrafts,
  updatePageOcr,
} from "./database.js";
import { getReviewPagePreview, recognizeReviewRegion } from "./review-media.js";
import { installMenu } from "./menu.js";
import { nativeText } from "./native-text.js";
import { getPreferences, savePreferences } from "./preferences.js";
import { terminateOcrWorker } from "./ocr.js";
import {
  getAiProviderRegistry,
  removeAiProvider,
  saveAiProvider,
  setDefaultAiProvider,
} from "./ai-config.js";
import {
  askTutorQuestion,
  listAiProviderModels,
  prepareAiAssessment,
  prepareTutorSession,
  runAuthorizedAiAssessment,
  runAuthorizedTutorSession,
  testAiProvider,
} from "./ai-runtime.js";
import {
  autoReviewAllDocuments,
  composeMockExamWithAi,
  generateVariantQuestions,
} from "./ai-authoring.js";
import {
  importResponseAttachments,
  responseFileFilters,
  saveResponse,
} from "./practice.js";
import type {
  AiAssessmentPrepareInput,
  AiProviderConfigInput,
  CreateMockExamInput,
  ImportKind,
  ImportResult,
  MockExamComposeInput,
  NormalizedRect,
  PublishQuestionDraftInput,
  QuestionBankFilter,
  QuestionDraft,
  SaveAssessmentInput,
  SaveInkResponseInput,
  SaveIrtItemParameterInput,
  SaveKnowledgeEdgeInput,
  SaveKnowledgeNodeInput,
  SavePracticeResponseInput,
  TutorPrepareInput,
  VariantGenerateInput,
  MenuCommand,
} from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDevelopment = Boolean(process.env.VITE_DEV_SERVER_URL);

// Unified data directory: development and packaged builds both use "My Euclid"; when the old directory (euclid-prep-client) has more data, it's migrated as a whole.
const canonicalUserData = path.join(app.getPath("appData"), "My Euclid");
if (app.getPath("userData") !== canonicalUserData) {
  try {
    const legacyUserData = path.join(
      app.getPath("appData"),
      "euclid-prep-client"
    );
    const canonicalDb = path.join(canonicalUserData, "my-euclid.sqlite");
    const legacyDb = path.join(legacyUserData, "my-euclid.sqlite");
    const dbSize = (file: string) =>
      fs.existsSync(file) ? fs.statSync(file).size : 0;
    if (dbSize(legacyDb) > dbSize(canonicalDb)) {
      if (fs.existsSync(canonicalUserData)) {
        for (const entry of fs.readdirSync(canonicalUserData)) {
          if (
            entry !== "my-euclid.sqlite" &&
            entry !== "archive" &&
            entry !== "secure"
          )
            fs.rmSync(path.join(canonicalUserData, entry), {
              recursive: true,
              force: true,
            });
        }
      }
      for (const entry of ["my-euclid.sqlite", "archive", "secure"]) {
        const from = path.join(legacyUserData, entry);
        if (fs.existsSync(from))
          fs.cpSync(from, path.join(canonicalUserData, entry), {
            recursive: true,
          });
      }
    }
    app.setPath("userData", canonicalUserData);
  } catch {
    /* When migration fails, keep the default directory without affecting launch */
  }
}
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireLocalId(value: unknown, label: string) {
  if (typeof value !== "string" || !uuidPattern.test(value))
    throw new Error(`Invalid ${label}.`);
  return value;
}

function requireNormalizedRect(value: unknown): NormalizedRect {
  if (!value || typeof value !== "object")
    throw new Error("Invalid selection area.");
  const rect = value as Record<string, unknown>;
  const numbers = [rect.x, rect.y, rect.width, rect.height];
  if (
    !numbers.every(
      number => typeof number === "number" && Number.isFinite(number)
    )
  )
    throw new Error("The selection area contains invalid coordinates.");
  const [x, y, width, height] = numbers as number[];
  if (
    x < 0 ||
    y < 0 ||
    width < 0.01 ||
    height < 0.01 ||
    width > 1 ||
    height > 1 ||
    x + width > 1 ||
    y + height > 1
  )
    throw new Error(
      "The selection area goes beyond the original page boundary."
    );
  return { x, y, width, height };
}

function requireAssessment(input: unknown): SaveAssessmentInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid score record parameters.");
  const data = input as SaveAssessmentInput;
  if (
    !uuidPattern.test(data.sessionId) ||
    !uuidPattern.test(data.responseId) ||
    !["draft", "confirmed"].includes(data.status)
  )
    throw new Error("Invalid session, answer or status for the score record.");
  if (
    !Number.isFinite(data.scoreAwarded) ||
    !Number.isFinite(data.scoreMaximum) ||
    data.scoreAwarded < 0 ||
    data.scoreMaximum <= 0 ||
    data.scoreAwarded > data.scoreMaximum
  )
    throw new Error("The total score must be between 0 and full marks.");
  if (
    typeof data.overallFeedback !== "string" ||
    typeof data.summary !== "string" ||
    data.overallFeedback.length > 12_000 ||
    data.summary.length > 4_000
  )
    throw new Error("The scoring explanation exceeds the storage limit.");
  if (
    !Array.isArray(data.evidence) ||
    !Array.isArray(data.mistakes) ||
    !Array.isArray(data.modules) ||
    data.evidence.length > 30 ||
    data.mistakes.length > 20 ||
    data.modules.length > 12
  )
    throw new Error(
      "The number of scoring criteria, error causes or modules exceeds the storage limit."
    );
  const validEvidence = data.evidence.every(
    item =>
      typeof item?.criterion === "string" &&
      typeof item.rationale === "string" &&
      typeof item.responseQuote === "string" &&
      Number.isFinite(item.maximumPoints) &&
      Number.isFinite(item.awardedPoints) &&
      item.maximumPoints >= 0 &&
      item.awardedPoints >= 0 &&
      item.awardedPoints <= item.maximumPoints
  );
  const validMistakes = data.mistakes.every(
    item =>
      [
        "conceptual",
        "method",
        "reasoning",
        "completeness",
        "calculation",
        "communication",
        "time",
        "other",
      ].includes(item?.category) &&
      ["minor", "moderate", "major"].includes(item?.severity) &&
      typeof item.module === "string" &&
      typeof item.note === "string"
  );
  const validModules = data.modules.every(
    item =>
      typeof item?.module === "string" &&
      typeof item.note === "string" &&
      Number.isFinite(item.maximumPoints) &&
      Number.isFinite(item.awardedPoints) &&
      item.maximumPoints > 0 &&
      item.awardedPoints >= 0 &&
      item.awardedPoints <= item.maximumPoints
  );
  if (!validEvidence || !validMistakes || !validModules)
    throw new Error("Invalid scoring criteria, error cause or module fields.");
  return data;
}

function requireAiConfig(input: unknown): AiProviderConfigInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid AI service config.");
  const value = input as AiProviderConfigInput;
  if (
    ![value.providerLabel, value.baseUrl, value.model].every(
      field => typeof field === "string"
    ) ||
    (value.apiKey !== undefined && typeof value.apiKey !== "string") ||
    typeof value.enabled !== "boolean"
  )
    throw new Error("Invalid AI service config fields.");
  return value;
}

function requireAiAssessmentPrepare(input: unknown): AiAssessmentPrepareInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid AI grading authorization parameters.");
  const value = input as AiAssessmentPrepareInput;
  if (
    !uuidPattern.test(value.sessionId) ||
    !uuidPattern.test(value.responseId) ||
    typeof value.questionText !== "string" ||
    !Number.isFinite(value.scoreMaximum)
  )
    throw new Error("Invalid AI grading authorization fields.");
  return value;
}

function requireQuestionBankFilter(input: unknown): QuestionBankFilter {
  if (!input || typeof input !== "object") return {};
  const value = input as QuestionBankFilter;
  if (
    value.query !== undefined &&
    (typeof value.query !== "string" || value.query.length > 200)
  )
    throw new Error("Invalid question bank search criteria.");
  if (
    value.competitionYear !== undefined &&
    (!Number.isInteger(value.competitionYear) ||
      value.competitionYear < 1900 ||
      value.competitionYear > 2100)
  )
    throw new Error("Invalid contest year.");
  if (
    value.difficulty !== undefined &&
    (!Number.isFinite(value.difficulty) ||
      value.difficulty < 1 ||
      value.difficulty > 5)
  )
    throw new Error("Invalid difficulty filter.");
  if (
    value.limit !== undefined &&
    (!Number.isInteger(value.limit) || value.limit < 1 || value.limit > 500)
  )
    throw new Error("Invalid question bank limit.");
  return value;
}

function requirePublishQuestionInputs(
  input: unknown
): PublishQuestionDraftInput[] {
  if (!Array.isArray(input) || !input.length || input.length > 100)
    throw new Error(
      "Choose at least one confirmed question to publish, and no more than 100 at a time."
    );
  input.forEach(item => {
    if (
      !item ||
      typeof item !== "object" ||
      !uuidPattern.test((item as PublishQuestionDraftInput).questionDraftId)
    )
      throw new Error("Invalid question publish identifier.");
    const metadata = (item as PublishQuestionDraftInput).metadata;
    if (
      !metadata ||
      typeof metadata.sourceName !== "string" ||
      typeof metadata.primaryTopic !== "string" ||
      typeof metadata.questionType !== "string" ||
      !Array.isArray(metadata.secondaryTopics) ||
      !Array.isArray(metadata.methods) ||
      !Array.isArray(metadata.tags) ||
      !Array.isArray(metadata.subquestions)
    )
      throw new Error("Invalid question publish metadata.");
  });
  return input as PublishQuestionDraftInput[];
}

function requireCreateMockExam(input: unknown): CreateMockExamInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid mock exam creation parameters.");
  const value = input as CreateMockExamInput;
  if (
    typeof value.title !== "string" ||
    !Array.isArray(value.questionIds) ||
    value.questionIds.some(id => !uuidPattern.test(id)) ||
    (value.durationSeconds !== undefined &&
      (!Number.isInteger(value.durationSeconds) ||
        value.durationSeconds < 60 ||
        value.durationSeconds > 21600))
  )
    throw new Error("Invalid mock exam paper fields.");
  return value;
}

function requireKnowledgeNode(input: unknown): SaveKnowledgeNodeInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid knowledge node parameters.");
  const value = input as SaveKnowledgeNodeInput;
  if (
    typeof value.name !== "string" ||
    typeof value.description !== "string" ||
    (value.id !== undefined && !uuidPattern.test(value.id))
  )
    throw new Error("Invalid knowledge node fields.");
  return value;
}
function requireKnowledgeEdge(input: unknown): SaveKnowledgeEdgeInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid knowledge dependency parameters.");
  const value = input as SaveKnowledgeEdgeInput;
  if (
    !uuidPattern.test(value.prerequisiteNodeId) ||
    !uuidPattern.test(value.dependentNodeId) ||
    (value.id !== undefined && !uuidPattern.test(value.id)) ||
    !Number.isFinite(value.strength)
  )
    throw new Error("Invalid knowledge dependency fields.");
  return value;
}
function requireIrtParameter(input: unknown): SaveIrtItemParameterInput {
  if (!input || typeof input !== "object")
    throw new Error("Invalid IRT parameters.");
  const value = input as SaveIrtItemParameterInput;
  if (
    !uuidPattern.test(value.questionId) ||
    !Array.isArray(value.nodeIds) ||
    value.nodeIds.some(id => !uuidPattern.test(id)) ||
    !["manual", "heuristic"].includes(value.source) ||
    !Number.isFinite(value.difficulty) ||
    !Number.isFinite(value.discrimination) ||
    !Number.isFinite(value.guessing)
  )
    throw new Error("Invalid IRT parameter fields.");
  return value;
}

let mainWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;

function openWindow(
  options: BrowserWindowConstructorOptions,
  query: Record<string, string> = {}
) {
  const isMac = process.platform === "darwin";
  const window = new BrowserWindow({
    titleBarStyle: isMac ? "hiddenInset" : "default",
    trafficLightPosition: { x: 19, y: 18 },
    // On the Mac the system draws the translucent sidebar; elsewhere the page paints it
    ...(isMac
      ? { vibrancy: "sidebar" as const, backgroundColor: "#00000000" }
      : {}),
    autoHideMenuBar: true,
    ...options,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  // Defense in depth: block window.open and any navigation away from the expected target; external links can only go through app:open-external (HTTPS only).
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    const devServer = process.env.VITE_DEV_SERVER_URL;
    if (devServer && url.startsWith(devServer)) return;
    if (!isDevelopment && url.startsWith("file:")) return;
    event.preventDefault();
  });
  if (isDevelopment) {
    const url = new URL(process.env.VITE_DEV_SERVER_URL!);
    for (const [key, value] of Object.entries(query))
      url.searchParams.set(key, value);
    void window.loadURL(url.toString());
  } else
    void window.loadFile(
      path.join(app.getAppPath(), "dist", "public", "index.html"),
      { query }
    );
  return window;
}

function createWindow() {
  const window = openWindow({
    title: "My Euclid",
    width: 1280,
    height: 840,
    minWidth: 1020,
    minHeight: 640,
  });
  mainWindow = window;
  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });
  return window;
}

function openSettings() {
  if (settingsWindow) {
    settingsWindow.focus();
    return;
  }
  settingsWindow = openWindow(
    {
      title: text("Settings"),
      width: 860,
      height: 640,
      minWidth: 760,
      minHeight: 480,
      fullscreenable: false,
    },
    { window: "settings" }
  );
  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
}

/** Copy for system dialogs and the menu bar, in the interface language. */
const text = (source: string) =>
  nativeText(source, getPreferences(app).language);

/** Applies the saved language and appearance to everything outside the pages themselves. */
function applyPreferences() {
  const preferences = getPreferences(app);
  nativeTheme.themeSource = preferences.appearance;
  installMenu({ send: sendMenuCommand, openSettings, text });
  settingsWindow?.setTitle(text("Settings"));
  for (const window of BrowserWindow.getAllWindows())
    window.webContents.send("app:preferences-changed", preferences);
}

/** Menu commands go to the main window, which is opened again first if it was closed. */
function sendMenuCommand(command: MenuCommand) {
  if (mainWindow) {
    mainWindow.show();
    mainWindow.webContents.send("app:menu-command", command);
    return;
  }
  const window = createWindow();
  window.webContents.once("did-finish-load", () =>
    window.webContents.send("app:menu-command", command)
  );
}

app.whenReady().then(async () => {
  getDatabase(app);
  await ensureArchiveDirectory(app);
  ipcMain.handle("archive:get-health", () => databaseHealth(app, true));
  ipcMain.handle("archive:list-import-jobs", () => listImportJobs(app));
  ipcMain.handle("official-papers:list", () => listOfficialPapers(app));
  ipcMain.handle("official-papers:download", (_event, year: number) =>
    // net.fetch follows the system proxy settings; Node's fetch does not
    downloadOfficialPaper(app, year, (url, init) => net.fetch(url, init))
  );
  ipcMain.handle("library:get-figure", (_event, figureId: string) =>
    getQuestionFigure(app, requireLocalId(figureId, "figure ID"))
  );
  ipcMain.handle("library:get-session-question", (_event, sessionId: string) =>
    getSessionQuestion(app, requireLocalId(sessionId, "session ID"))
  );
  ipcMain.handle("review:list-documents", () => listReviewDocuments(app));
  ipcMain.handle("review:get-document", (_event, sourceDocumentId: string) =>
    getReviewDocument(app, requireLocalId(sourceDocumentId, "document ID"))
  );
  ipcMain.handle("review:get-page-preview", (_event, pageId: string) =>
    getReviewPagePreview(app, requireLocalId(pageId, "page ID"))
  );
  ipcMain.handle(
    "review:recognize-region",
    async (_event, input: { pageId: string; rect: NormalizedRect }) =>
      recognizeReviewRegion(
        app,
        requireLocalId(input?.pageId, "page ID"),
        requireNormalizedRect(input?.rect)
      )
  );
  ipcMain.handle(
    "review:update-page-ocr",
    (_event, pageId: string, ocrText: string) => {
      if (typeof ocrText !== "string" || ocrText.length > 500_000)
        throw new Error(
          "The OCR text is invalid or exceeds the storage limit."
        );
      return updatePageOcr(app, requireLocalId(pageId, "page ID"), ocrText);
    }
  );
  ipcMain.handle(
    "review:save-question-drafts",
    (_event, sourceDocumentId: string, questions: QuestionDraft[]) =>
      saveQuestionDrafts(
        app,
        requireLocalId(sourceDocumentId, "document ID"),
        questions
      )
  );
  ipcMain.handle(
    "review:publish-question-drafts",
    (_event, sourceDocumentId: string, inputs: PublishQuestionDraftInput[]) =>
      publishQuestionDrafts(
        app,
        requireLocalId(sourceDocumentId, "document ID"),
        requirePublishQuestionInputs(inputs)
      )
  );
  ipcMain.handle(
    "library:list-questions",
    (_event, filter: QuestionBankFilter) =>
      listQuestionBank(app, requireQuestionBankFilter(filter))
  );
  ipcMain.handle("library:get-question", (_event, questionId: string) =>
    getQuestionBankQuestion(
      app,
      requireLocalId(questionId, "question bank question ID")
    )
  );
  ipcMain.handle("mock-exam:list", () => listMockExams(app));
  ipcMain.handle("mock-exam:get", (_event, examId: string) =>
    getMockExam(app, requireLocalId(examId, "mock exam ID"))
  );
  ipcMain.handle("mock-exam:create", (_event, input: CreateMockExamInput) =>
    createMockExam(app, requireCreateMockExam(input))
  );
  ipcMain.handle("mock-exam:start", (_event, examId: string) =>
    startMockExam(app, requireLocalId(examId, "mock exam ID"))
  );
  ipcMain.handle("mock-exam:submit", (_event, examId: string) =>
    submitMockExam(app, requireLocalId(examId, "mock exam ID"))
  );
  ipcMain.handle("adaptive:get-profile", () => getAdaptiveTrainingProfile(app));
  ipcMain.handle(
    "adaptive:save-node",
    (_event, input: SaveKnowledgeNodeInput) =>
      saveKnowledgeNode(app, requireKnowledgeNode(input))
  );
  ipcMain.handle(
    "adaptive:save-edge",
    (_event, input: SaveKnowledgeEdgeInput) =>
      saveKnowledgeEdge(app, requireKnowledgeEdge(input))
  );
  ipcMain.handle(
    "adaptive:save-item-parameter",
    (_event, input: SaveIrtItemParameterInput) =>
      saveQuestionIrtParameter(app, requireIrtParameter(input))
  );
  ipcMain.handle("assessment:list-sessions", () => listAssessmentSessions(app));
  ipcMain.handle("assessment:list-records", () => listAssessmentRecords(app));
  ipcMain.handle("assessment:get-record", (_event, assessmentId: string) =>
    getAssessmentRecord(app, requireLocalId(assessmentId, "score record ID"))
  );
  ipcMain.handle("assessment:get-dashboard", () => getAssessmentDashboard(app));
  ipcMain.handle(
    "assessment:save-manual",
    (_event, input: SaveAssessmentInput) =>
      saveAssessmentRecord(app, requireAssessment(input))
  );
  ipcMain.handle("ai:get-provider-registry", () =>
    getAiProviderRegistry(app, safeStorage)
  );
  ipcMain.handle("ai:save-provider", (_event, input: AiProviderConfigInput) =>
    saveAiProvider(app, safeStorage, requireAiConfig(input))
  );
  ipcMain.handle("ai:set-default-provider", (_event, providerId: string) =>
    setDefaultAiProvider(
      app,
      safeStorage,
      requireLocalId(providerId, "AI service ID")
    )
  );
  ipcMain.handle("ai:remove-provider", (_event, providerId: string) =>
    removeAiProvider(
      app,
      safeStorage,
      requireLocalId(providerId, "AI service ID")
    )
  );
  ipcMain.handle("ai:test-provider", (_event, providerId: string) =>
    testAiProvider(
      app,
      safeStorage,
      requireLocalId(providerId, "AI service ID")
    )
  );
  ipcMain.handle("ai:list-models", (_event, providerId: string) =>
    listAiProviderModels(
      app,
      safeStorage,
      requireLocalId(providerId, "AI service ID")
    )
  );
  ipcMain.handle("ai:auto-review-all", async () =>
    autoReviewAllDocuments(app, safeStorage)
  );
  ipcMain.handle(
    "ai:generate-variants",
    (_event, input: VariantGenerateInput) => {
      if (
        !input ||
        typeof input.questionId !== "string" ||
        !uuidPattern.test(input.questionId)
      )
        throw new Error("Invalid variant question identifier.");
      if (
        input.count !== undefined &&
        (!Number.isInteger(input.count) || input.count < 1 || input.count > 5)
      )
        throw new Error("The number of variants must be 1 to 5.");
      return generateVariantQuestions(app, safeStorage, {
        questionId: input.questionId,
        count: input.count,
      });
    }
  );
  ipcMain.handle(
    "ai:compose-mock-exam",
    (_event, input?: MockExamComposeInput) => {
      if (input !== undefined && input !== null && typeof input !== "object")
        throw new Error("Invalid AI exam assembly parameters.");
      if (
        input?.title !== undefined &&
        (typeof input.title !== "string" || input.title.trim().length > 200)
      )
        throw new Error("Invalid exam paper title.");
      return composeMockExamWithAi(app, safeStorage, {
        title: typeof input?.title === "string" ? input.title : undefined,
      });
    }
  );
  ipcMain.handle(
    "ai:prepare-assessment",
    (_event, input: AiAssessmentPrepareInput) =>
      prepareAiAssessment(app, safeStorage, requireAiAssessmentPrepare(input))
  );
  ipcMain.handle("ai:run-assessment", (_event, authorizationToken: string) => {
    if (
      typeof authorizationToken !== "string" ||
      !uuidPattern.test(authorizationToken)
    )
      throw new Error("Invalid AI grading authorization identifier.");
    return runAuthorizedAiAssessment(app, safeStorage, authorizationToken);
  });
  ipcMain.handle("ai:prepare-tutor", (_event, input: TutorPrepareInput) => {
    if (
      !input ||
      typeof input.questionId !== "string" ||
      !uuidPattern.test(input.questionId)
    )
      throw new Error("Invalid interactive explanation question identifier.");
    return prepareTutorSession(app, safeStorage, {
      questionId: input.questionId,
    });
  });
  ipcMain.handle("ai:run-tutor", (_event, authorizationToken: string) => {
    if (
      typeof authorizationToken !== "string" ||
      !uuidPattern.test(authorizationToken)
    )
      throw new Error(
        "Invalid interactive explanation authorization identifier."
      );
    return runAuthorizedTutorSession(app, safeStorage, authorizationToken);
  });
  ipcMain.handle(
    "ai:ask-tutor",
    (_event, input: { sessionId: string; message: string }) => {
      if (
        !input ||
        typeof input.message !== "string" ||
        input.message.length > 20_000
      )
        throw new Error("Invalid interactive explanation follow-up.");
      return askTutorQuestion(
        app,
        safeStorage,
        requireLocalId(input.sessionId, "interactive explanation session ID"),
        input.message
      );
    }
  );
  ipcMain.handle(
    "practice:save-response",
    (_event, input: SavePracticeResponseInput) => {
      if (
        !input ||
        !["keyboard", "handwritten"].includes(input.answerFormat) ||
        !["draft", "submitted"].includes(input.status)
      )
        throw new Error("Invalid answer format or save status.");
      if (input.content.length > 500_000)
        throw new Error("A single answer text exceeds the storage limit.");
      return saveResponse(app, input);
    }
  );
  ipcMain.handle(
    "practice:save-ink-response",
    (_event, input: SaveInkResponseInput) => {
      if (
        !input ||
        !["draft", "submitted"].includes(input.status) ||
        !Number.isFinite(input.canvasWidth) ||
        !Number.isFinite(input.canvasHeight)
      )
        throw new Error("Invalid handwriting save parameters.");
      if (
        input.layers.length > 16 ||
        input.layers.reduce((count, layer) => count + layer.strokes.length, 0) >
          4_000
      )
        throw new Error(
          "The number of handwriting layers or strokes exceeds the local storage limit."
        );
      if (
        input.layers.some(layer =>
          layer.strokes.some(
            stroke =>
              stroke.points.length > 10_000 ||
              stroke.points.some(
                point =>
                  !Number.isFinite(point.x) ||
                  !Number.isFinite(point.y) ||
                  !Number.isFinite(point.t)
              )
          )
        )
      )
        throw new Error(
          "The handwriting point sequence contains invalid data."
        );
      return saveInkResponse(app, input);
    }
  );
  ipcMain.handle("practice:get-ink-response", (_event, responseId: string) =>
    getInkResponse(app, requireLocalId(responseId, "answer ID"))
  );
  ipcMain.handle(
    "practice:select-paper-attachments",
    async (
      _event,
      input: { sessionId?: string; referenceKey: string; title: string }
    ) => {
      const result = await dialog.showOpenDialog({
        title: text("Choose paper answer attachments"),
        buttonLabel: text("Archive to the current answer"),
        filters: responseFileFilters,
        properties: ["openFile", "multiSelections"],
      });
      if (result.canceled) return { cancelled: true };
      return {
        session: await importResponseAttachments(app, {
          ...input,
          filePaths: result.filePaths,
        }),
      };
    }
  );
  ipcMain.handle(
    "archive:select-and-import",
    async (_event, kind: ImportKind): Promise<ImportResult> => {
      if (kind !== "source_document" && kind !== "paper_response")
        throw new Error("Unsupported import type.");
      const result = await dialog.showOpenDialog({
        title:
          kind === "paper_response"
            ? text("Choose scans or photos of paper answers")
            : text("Choose question documents"),
        buttonLabel: text("Archive and create review task"),
        filters: importFileFilters,
        properties: ["openFile", "multiSelections"],
      });
      if (result.canceled) return { jobs: [], cancelled: true };
      return { jobs: await archiveFiles(app, result.filePaths, kind) };
    }
  );
  ipcMain.handle("backup:export", async () => {
    const result = await dialog.showSaveDialog({
      title: text("Export My Euclid local backup"),
      defaultPath: `My-Euclid-${new Date().toISOString().slice(0, 10)}.myeuclid-backup.zip`,
      filters: [
        { name: text("My Euclid backup package"), extensions: ["zip"] },
      ],
    });
    if (result.canceled || !result.filePath) return { cancelled: true };
    return exportBackup(app, result.filePath);
  });
  ipcMain.handle("backup:select-for-restore", async () => {
    const result = await dialog.showOpenDialog({
      title: text("Choose a My Euclid backup package"),
      filters: [
        { name: text("My Euclid backup package"), extensions: ["zip"] },
      ],
      properties: ["openFile"],
    });
    if (result.canceled || !result.filePaths[0]) return { cancelled: true };
    return { selection: await preflightBackup(app, result.filePaths[0]) };
  });
  ipcMain.handle("backup:restore", async (_event, token: string) =>
    restoreBackup(app, token)
  );
  ipcMain.handle("app:open-external", async (_event, url: string) => {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:")
      throw new Error("Only HTTPS links may be opened.");
    await shell.openExternal(parsed.toString());
  });
  ipcMain.handle("app:open-settings", () => openSettings());
  ipcMain.on("app:get-preferences", event => {
    event.returnValue = getPreferences(app);
  });
  ipcMain.handle("app:save-preferences", (_event, change: unknown) => {
    savePreferences(app, change);
    applyPreferences();
  });
  applyPreferences();
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (mainWindow) mainWindow.show();
  else createWindow();
});
app.on("will-quit", () => {
  void terminateOcrWorker();
});
