# Per-Use Authorized AI Grading

My Euclid's real AI grading sends network requests only after the user completes an explicit authorization flow. Saving answers, switching training sessions, opening error evidence, importing paper answers and viewing reports never trigger AI requests. The software first reads the enabled default provider config from the macOS Keychain and generates a one-time authorization preview locally, valid for ten minutes; in the preview the user can check the service name, model, problem statement text, answer text, answer format, full marks and the attachment handling boundary.

| Stage | What's processed | Sent to the provider? |
| --- | --- | --- |
| Service test and model discovery | Requests `GET /models` with the saved key, returning only model identifiers, latency and redacted status. | Yes, but no questions or answers are sent. |
| Authorization preview | Reads the selected local answer version and shows the problem statement, answer text and metadata to be sent. | No. |
| Explicit confirmation | Submits the problem statement, answer text and full marks to `POST /chat/completions` with the default service's model. | Yes. |
| Structural validation | Verifies the total score, per-item rationales, error causes, module breakdown and score sums. | No; done entirely locally. |
| Draft review | Saves a valid result as a local score record with `origin=ai` and `status=draft`. | No; it enters the report only after human confirmation. |

Paper attachments, original images, scanned PDFs and handwriting binary data are **not** uploaded in grading requests in the current version. If the selected answer has no sendable text, the preview says so clearly, and the system never tries to read attachment content or guess the answer from attachments. To have a paper answer graded by AI, the user should first confirm the text to send in the local OCR review workbench.

## OpenAI-compatible protocol

A custom provider needs an HTTPS base address, a model identifier and a Bearer API key. Connection tests and model discovery call `<baseUrl>/models`; grading calls `<baseUrl>/chat/completions`, asking for a JSON result with `response_format: {"type":"json_object"}`. The result must contain at least the total score, scoring criteria that add up exactly to the total score, a summary and overall feedback. Non-compliant formats, HTTP errors, timeouts or expired authorizations never create a scoring draft.

Every confirmed grading is written to the local `ai_run_audits`, recording the provider identifier, session/answer links, authorization time, a summary of the request scope, run status and a limited response summary; keys never appear in the audit table, visible SQLite fields, logs, the renderer or backup packages.

## Verification

`scripts/verify-ai-runtime.mjs` uses a local mock OpenAI-compatible service to verify model discovery, unauthorized rejection, one-time tokens, the send scope, structured scoring drafts, malformed-format rejection and failure auditing. Run:

```bash
pnpm build:electron
pnpm exec electron --runAsNode scripts/verify-ai-runtime.mjs
```

This verification doesn't replace verification of the real Keychain, real server permissions, model compatibility and network environment on the target Apple Silicon Mac.
