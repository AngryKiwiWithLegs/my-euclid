import os from "node:os";
import path from "node:path";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import {
  closeDatabase,
  getDatabase,
  savePracticeResponse,
} from "../dist/electron/database.js";
import { saveAiProvider } from "../dist/electron/ai-config.js";
import {
  prepareAiAssessment,
  runAuthorizedAiAssessment,
  testAiProvider,
} from "../dist/electron/ai-runtime.js";

const root = await mkdtemp(path.join(os.tmpdir(), "my-euclid-ai-runtime-"));
const app = {
  getPreferredSystemLanguages: () => ["en-CA"],
  getPath: name =>
    name === "userData"
      ? path.join(root, "user-data")
      : path.join(root, "temp"),
};
const secret = "sk-my-euclid-runtime-test-secret";
const storage = {
  isEncryptionAvailable: () => true,
  encryptString: value =>
    Buffer.from(`encrypted:${Buffer.from(value).toString("base64url")}`),
  decryptString: value =>
    Buffer.from(
      value.toString("utf8").replace(/^encrypted:/, ""),
      "base64url"
    ).toString("utf8"),
};
const originalFetch = globalThis.fetch;
let chatCalls = 0;
let forceInvalid = false;
globalThis.fetch = async (url, init = {}) => {
  const target = String(url);
  if (init.headers?.Authorization !== `Bearer ${secret}`)
    return new Response("unauthorized", { status: 401 });
  if (target.endsWith("/models"))
    return Response.json({
      data: [{ id: "euclid-judge-test" }, { id: "euclid-fast-test" }],
    });
  if (target.endsWith("/chat/completions")) {
    chatCalls += 1;
    const body = JSON.parse(String(init.body));
    if (
      body.model !== "euclid-judge-test" ||
      !String(body.messages?.[1]?.content).includes("Prove that n is even") ||
      !String(body.messages?.[1]?.content).includes("Let n=2k")
    )
      return new Response("bad request body", { status: 400 });
    const content = forceInvalid
      ? JSON.stringify({ score_awarded: 10 })
      : JSON.stringify({
          score_awarded: 7,
          score_maximum: 10,
          summary: "The main argument holds, but the ending is incomplete.",
          overall_feedback:
            "Fill in the definition of divisibility and close the conclusion.",
          evidence: [
            {
              criterion: "Writes n=2k",
              maximum_points: 4,
              awarded_points: 4,
              rationale: "Uses the definition of an even number correctly.",
              response_quote: "Let n=2k",
            },
            {
              criterion: "Completes the divisibility proof",
              maximum_points: 6,
              awarded_points: 3,
              rationale: "The last step is missing.",
              response_quote: "Hence it holds",
            },
          ],
          mistakes: [
            {
              category: "completeness",
              severity: "moderate",
              module: "Proof",
              note: "The conclusion doesn't close.",
            },
          ],
          modules: [
            {
              module: "Proof",
              maximum_points: 10,
              awarded_points: 7,
              note: "Definitions and derivation.",
            },
          ],
        });
    return Response.json({ choices: [{ message: { content } }] });
  }
  return new Response("not found", { status: 404 });
};

try {
  await mkdir(app.getPath("userData"), { recursive: true });
  getDatabase(app);
  const registry = await saveAiProvider(
    app,
    storage,
    {
      providerLabel: "Local mock",
      baseUrl: "https://mock.example/v1",
      model: "euclid-judge-test",
      apiKey: secret,
      enabled: true,
    },
    "darwin"
  );
  const provider = registry.providers[0];
  const connection = await testAiProvider(app, storage, provider.id, "darwin");
  if (
    !connection.ok ||
    connection.models.join(",") !== "euclid-judge-test,euclid-fast-test" ||
    JSON.stringify(connection).includes(secret)
  )
    throw new Error(
      "Model discovery leaked secrets or returned unexpected models."
    );
  const session = savePracticeResponse(app, {
    referenceKey: "E-TEST-01",
    title: "Even number proof",
    answerFormat: "keyboard",
    content: "Let n=2k, so n is even. Hence it holds.",
    status: "submitted",
  });
  const response = session.responses[0];
  await runAuthorizedAiAssessment(
    app,
    storage,
    "00000000-0000-4000-8000-000000000000",
    "darwin"
  )
    .then(() => {
      throw new Error("Unauthorized AI run was unexpectedly accepted.");
    })
    .catch(error => {
      if (
        !String(error.message).includes(
          "doesn't exist or has already been used"
        )
      )
        throw error;
    });
  const preview = await prepareAiAssessment(
    app,
    storage,
    {
      sessionId: session.id,
      responseId: response.id,
      questionText: "Prove that n is even.",
      scoreMaximum: 10,
    },
    "darwin"
  );
  if (
    preview.answerText !== response.content ||
    preview.attachments.length ||
    JSON.stringify(preview).includes(secret)
  )
    throw new Error(
      "Authorization preview did not accurately disclose the send scope."
    );
  const result = await runAuthorizedAiAssessment(
    app,
    storage,
    preview.authorizationToken,
    "darwin"
  );
  if (
    result.assessment.origin !== "ai" ||
    result.assessment.status !== "draft" ||
    result.assessment.scoreAwarded !== 7 ||
    result.assessment.evidence.length !== 2 ||
    chatCalls !== 1
  )
    throw new Error("Structured AI assessment draft was not saved correctly.");
  const db = getDatabase(app);
  const audit = db
    .prepare(
      "SELECT status, action, response_excerpt AS responseExcerpt FROM ai_run_audits WHERE id = ?"
    )
    .get(result.auditId);
  if (
    audit?.status !== "succeeded" ||
    audit?.action !== "assessment" ||
    String(audit.responseExcerpt).includes(secret)
  )
    throw new Error("AI audit did not record the successful run safely.");
  forceInvalid = true;
  const invalidPreview = await prepareAiAssessment(
    app,
    storage,
    {
      sessionId: session.id,
      responseId: response.id,
      questionText: "Prove that n is even.",
      scoreMaximum: 10,
    },
    "darwin"
  );
  await runAuthorizedAiAssessment(
    app,
    storage,
    invalidPreview.authorizationToken,
    "darwin"
  )
    .then(() => {
      throw new Error("Invalid structured response was unexpectedly saved.");
    })
    .catch(error => {
      if (!/scoring JSON|scoring draft/.test(String(error.message)))
        throw error;
    });
  const failedAudit = db
    .prepare(
      "SELECT status FROM ai_run_audits WHERE action = 'assessment' ORDER BY authorized_at DESC LIMIT 1"
    )
    .get();
  if (failedAudit?.status !== "failed")
    throw new Error(
      "Malformed AI response did not produce a failed audit record."
    );
  console.log(
    "AI runtime authorization, structured draft, and audit smoke test passed"
  );
} finally {
  globalThis.fetch = originalFetch;
  closeDatabase();
  await rm(root, { recursive: true, force: true });
}
process.exit(0);
