import { app, BrowserWindow, dialog, ipcMain, safeStorage, shell } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { archiveFiles, ensureArchiveDirectory, importFileFilters } from "./archive.js";
import { exportBackup, preflightBackup, restoreBackup } from "./backup.js";
import { databaseHealth, getAssessmentDashboard, getAssessmentRecord, getDatabase, getInkResponse, listAssessmentRecords, listAssessmentSessions, listImportJobs, saveAssessmentRecord, saveInkResponse } from "./database.js";
import { getReviewDocument, listReviewDocuments, saveQuestionDrafts, updatePageOcr } from "./database.js";
import { getReviewPagePreview, recognizeReviewRegion } from "./review-media.js";
import { getAiProviderRegistry, removeAiProvider, saveAiProvider, setDefaultAiProvider } from "./ai-config.js";
import { listAiProviderModels, prepareAiAssessment, runAuthorizedAiAssessment, testAiProvider } from "./ai-runtime.js";
import { importResponseAttachments, responseFileFilters, saveResponse } from "./practice.js";
import type { AiAssessmentPrepareInput, AiProviderConfigInput, ImportKind, ImportResult, NormalizedRect, QuestionDraft, SaveAssessmentInput, SaveInkResponseInput, SavePracticeResponseInput } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isDevelopment = Boolean(process.env.VITE_DEV_SERVER_URL);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function requireLocalId(value: unknown, label: string) {
  if (typeof value !== "string" || !uuidPattern.test(value)) throw new Error(`${label}无效。`);
  return value;
}

function requireNormalizedRect(value: unknown): NormalizedRect {
  if (!value || typeof value !== "object") throw new Error("Invalid selection area.");
  const rect = value as Record<string, unknown>;
  const numbers = [rect.x, rect.y, rect.width, rect.height];
  if (!numbers.every(number => typeof number === "number" && Number.isFinite(number))) throw new Error("框选区域包含无效坐标。");
  const [x, y, width, height] = numbers as number[];
  if (x < 0 || y < 0 || width < 0.01 || height < 0.01 || width > 1 || height > 1 || x + width > 1 || y + height > 1) throw new Error("框选区域超出原始页面边界。");
  return { x, y, width, height };
}

function requireAssessment(input: unknown): SaveAssessmentInput {
  if (!input || typeof input !== "object") throw new Error("评分档案参数无效。");
  const data = input as SaveAssessmentInput;
  if (!uuidPattern.test(data.sessionId) || !uuidPattern.test(data.responseId) || !["draft", "confirmed"].includes(data.status)) throw new Error("评分档案的会话、答卷或状态无效。");
  if (!Number.isFinite(data.scoreAwarded) || !Number.isFinite(data.scoreMaximum) || data.scoreAwarded < 0 || data.scoreMaximum <= 0 || data.scoreAwarded > data.scoreMaximum) throw new Error("总分必须介于 0 与满分之间。");
  if (typeof data.overallFeedback !== "string" || typeof data.summary !== "string" || data.overallFeedback.length > 12_000 || data.summary.length > 4_000) throw new Error("评分说明超过保存限制。");
  if (!Array.isArray(data.evidence) || !Array.isArray(data.mistakes) || !Array.isArray(data.modules) || data.evidence.length > 30 || data.mistakes.length > 20 || data.modules.length > 12) throw new Error("评分依据、错因或模块数量超过保存限制。");
  const validEvidence = data.evidence.every(item => typeof item?.criterion === "string" && typeof item.rationale === "string" && typeof item.responseQuote === "string" && Number.isFinite(item.maximumPoints) && Number.isFinite(item.awardedPoints) && item.maximumPoints >= 0 && item.awardedPoints >= 0 && item.awardedPoints <= item.maximumPoints);
  const validMistakes = data.mistakes.every(item => ["conceptual", "method", "reasoning", "completeness", "calculation", "communication", "time", "other"].includes(item?.category) && ["minor", "moderate", "major"].includes(item?.severity) && typeof item.module === "string" && typeof item.note === "string");
  const validModules = data.modules.every(item => typeof item?.module === "string" && typeof item.note === "string" && Number.isFinite(item.maximumPoints) && Number.isFinite(item.awardedPoints) && item.maximumPoints > 0 && item.awardedPoints >= 0 && item.awardedPoints <= item.maximumPoints);
  if (!validEvidence || !validMistakes || !validModules) throw new Error("评分依据、错因或模块字段无效。");
  return data;
}

function requireAiConfig(input: unknown): AiProviderConfigInput {
  if (!input || typeof input !== "object") throw new Error("Invalid AI service config.");
  const value = input as AiProviderConfigInput;
  if (![value.providerLabel, value.baseUrl, value.model].every(field => typeof field === "string") || (value.apiKey !== undefined && typeof value.apiKey !== "string") || typeof value.enabled !== "boolean") throw new Error("AI 服务配置字段无效。");
  return value;
}

function requireAiAssessmentPrepare(input: unknown): AiAssessmentPrepareInput {
  if (!input || typeof input !== "object") throw new Error("AI 判卷授权参数无效。");
  const value = input as AiAssessmentPrepareInput;
  if (!uuidPattern.test(value.sessionId) || !uuidPattern.test(value.responseId) || typeof value.questionText !== "string" || !Number.isFinite(value.scoreMaximum)) throw new Error("AI 判卷授权字段无效。");
  return value;
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 980,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: "#F5F0E5",
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });
  if (isDevelopment) window.loadURL(process.env.VITE_DEV_SERVER_URL!);
  else window.loadFile(path.join(app.getAppPath(), "dist", "public", "index.html"));
  return window;
}

app.whenReady().then(async () => {
  getDatabase(app);
  await ensureArchiveDirectory(app);
  ipcMain.handle("archive:get-health", () => databaseHealth(app, true));
  ipcMain.handle("archive:list-import-jobs", () => listImportJobs(app));
  ipcMain.handle("review:list-documents", () => listReviewDocuments(app));
  ipcMain.handle("review:get-document", (_event, sourceDocumentId: string) => getReviewDocument(app, requireLocalId(sourceDocumentId, "资料标识")));
  ipcMain.handle("review:get-page-preview", (_event, pageId: string) => getReviewPagePreview(app, requireLocalId(pageId, "页面标识")));
  ipcMain.handle("review:recognize-region", async (_event, input: { pageId: string; rect: NormalizedRect }) => recognizeReviewRegion(app, requireLocalId(input?.pageId, "页面标识"), requireNormalizedRect(input?.rect)));
  ipcMain.handle("review:update-page-ocr", (_event, pageId: string, ocrText: string) => {
    if (typeof ocrText !== "string" || ocrText.length > 500_000) throw new Error("OCR 文本无效或超过保存限制。");
    return updatePageOcr(app, requireLocalId(pageId, "page ID"), ocrText);
  });
  ipcMain.handle("review:save-question-drafts", (_event, sourceDocumentId: string, questions: QuestionDraft[]) => saveQuestionDrafts(app, sourceDocumentId, questions));
  ipcMain.handle("assessment:list-sessions", () => listAssessmentSessions(app));
  ipcMain.handle("assessment:list-records", () => listAssessmentRecords(app));
  ipcMain.handle("assessment:get-record", (_event, assessmentId: string) => getAssessmentRecord(app, requireLocalId(assessmentId, "评分档案标识")));
  ipcMain.handle("assessment:get-dashboard", () => getAssessmentDashboard(app));
  ipcMain.handle("assessment:save-manual", (_event, input: SaveAssessmentInput) => saveAssessmentRecord(app, requireAssessment(input)));
  ipcMain.handle("ai:get-provider-registry", () => getAiProviderRegistry(app, safeStorage));
  ipcMain.handle("ai:save-provider", (_event, input: AiProviderConfigInput) => saveAiProvider(app, safeStorage, requireAiConfig(input)));
  ipcMain.handle("ai:set-default-provider", (_event, providerId: string) => setDefaultAiProvider(app, safeStorage, requireLocalId(providerId, "AI 服务标识")));
  ipcMain.handle("ai:remove-provider", (_event, providerId: string) => removeAiProvider(app, safeStorage, requireLocalId(providerId, "AI 服务标识")));
  ipcMain.handle("ai:test-provider", (_event, providerId: string) => testAiProvider(app, safeStorage, requireLocalId(providerId, "AI 服务标识")));
  ipcMain.handle("ai:list-models", (_event, providerId: string) => listAiProviderModels(app, safeStorage, requireLocalId(providerId, "AI 服务标识")));
  ipcMain.handle("ai:prepare-assessment", (_event, input: AiAssessmentPrepareInput) => prepareAiAssessment(app, safeStorage, requireAiAssessmentPrepare(input)));
  ipcMain.handle("ai:run-assessment", (_event, authorizationToken: string) => {
    if (typeof authorizationToken !== "string" || !uuidPattern.test(authorizationToken)) throw new Error("AI 判卷授权标识无效。");
    return runAuthorizedAiAssessment(app, safeStorage, authorizationToken);
  });
  ipcMain.handle("practice:save-response", (_event, input: SavePracticeResponseInput) => {
    if (!input || !["keyboard", "handwritten"].includes(input.answerFormat) || !["draft", "submitted"].includes(input.status)) throw new Error("作答格式或保存状态无效。");
    if (input.content.length > 500_000) throw new Error("单次作答文本超过保存限制。");
    return saveResponse(app, input);
  });
  ipcMain.handle("practice:save-ink-response", (_event, input: SaveInkResponseInput) => {
    if (!input || !["draft", "submitted"].includes(input.status) || !Number.isFinite(input.canvasWidth) || !Number.isFinite(input.canvasHeight)) throw new Error("笔迹保存参数无效。");
    if (input.layers.length > 16 || input.layers.reduce((count, layer) => count + layer.strokes.length, 0) > 4_000) throw new Error("笔迹图层或笔画数量超过本地保存限制。");
    if (input.layers.some(layer => layer.strokes.some(stroke => stroke.points.length > 10_000 || stroke.points.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.t))))) throw new Error("笔迹点序列包含无效数据。");
    return saveInkResponse(app, input);
  });
  ipcMain.handle("practice:get-ink-response", (_event, responseId: string) => getInkResponse(app, responseId));
  ipcMain.handle("practice:select-paper-attachments", async (_event, input: { sessionId?: string; referenceKey: string; title: string }) => {
    const result = await dialog.showOpenDialog({ title: "选择纸质答案附件", buttonLabel: "归档到当前作答", filters: responseFileFilters, properties: ["openFile", "multiSelections"] });
    if (result.canceled) return { cancelled: true };
    return { session: await importResponseAttachments(app, { ...input, filePaths: result.filePaths }) };
  });
  ipcMain.handle("archive:select-and-import", async (_event, kind: ImportKind): Promise<ImportResult> => {
    if (kind !== "source_document" && kind !== "paper_response") throw new Error("不支持的导入类型。");
    const result = await dialog.showOpenDialog({
      title: kind === "paper_response" ? "选择纸质答卷扫描件或照片" : "选择题目资料",
      buttonLabel: "Archive and create review task",
      filters: importFileFilters,
      properties: ["openFile", "multiSelections"],
    });
    if (result.canceled) return { jobs: [], cancelled: true };
    return { jobs: await archiveFiles(app, result.filePaths, kind) };
  });
  ipcMain.handle("backup:export", async () => {
    const result = await dialog.showSaveDialog({ title: "导出 My Euclid 本地备份", defaultPath: `My-Euclid-${new Date().toISOString().slice(0, 10)}.myeuclid-backup.zip`, filters: [{ name: "My Euclid 备份包", extensions: ["zip"] }] });
    if (result.canceled || !result.filePath) return { cancelled: true };
    return exportBackup(app, result.filePath);
  });
  ipcMain.handle("backup:select-for-restore", async () => {
    const result = await dialog.showOpenDialog({ title: "选择 My Euclid 备份包", filters: [{ name: "My Euclid 备份包", extensions: ["zip"] }], properties: ["openFile"] });
    if (result.canceled || !result.filePaths[0]) return { cancelled: true };
    return { selection: await preflightBackup(app, result.filePaths[0]) };
  });
  ipcMain.handle("backup:restore", async (_event, token: string) => restoreBackup(app, token));
  ipcMain.handle("app:open-external", async (_event, url: string) => {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") throw new Error("只允许打开 HTTPS 链接。");
    await shell.openExternal(parsed.toString());
  });
  createWindow();
});

app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
