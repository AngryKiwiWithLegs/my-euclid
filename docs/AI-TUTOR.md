# AI Interactive Explanations: Per-Use Authorization and Local Auditing

My Euclid's interactive explanations are triggered only by the user from the “Explain” entry point of a **published question**. Before each call, the desktop app first shows the provider, model, problem statement text and send boundary; only after the user confirms is a one-time authorization token generated, valid for ten minutes. The token expires as soon as it's used.

## Send and retention boundaries

> Interactive explanation requests send only the published question's **problem statement text** and the selected model identifier.

Original documents, page scans, paper answer attachments, handwriting binaries, training answer text, API keys and local backup content are never sent with interactive explanation requests. API keys are decrypted briefly in the main process only when the macOS Keychain is available; they're never returned to the renderer or written to SQLite, logs, the Git repository or backup packages.

| Step | System behavior | Written to the report? |
| --- | --- | --- |
| User reviews the send scope | Creates a one-time authorization preview without a network request | No |
| User confirms generation | Sends the problem statement text, validates the JSON and saves a local session | No |
| User follow-up | Saves the user's question and the hint-style AI reply to the same session | No |
| Invalid model response | Refuses to save the session, keeping the error boundary | No |

## Explanation plan quality bar

The structured plan returned by the model must have at least three **substantially different and complete** methods, each including a name and a derivation outline. The plan must also include prerequisite knowledge, an entry point, the source of the idea, similar problem types, at least two variants and one Socratic follow-up; when the three methods, entry point or follow-up are missing, the system rejects the response and doesn't create a local session.

The follow-up stage asks the model to give concise hints first, unless the learner explicitly asks for a full solution after trying. Sessions and their messages are kept only in local SQLite, making it easy to look back at your own questioning path, but they never affect confirmed scores, report aggregation or IRT ability estimates.

## Current verification scope

`scripts/verify-tutor-flow.mjs` uses a local mock OpenAI-compatible service to verify that unauthorized runs are rejected, the send preview doesn't leak keys, three-method plans are persisted, follow-ups save messages in both directions, and invalid two-method JSON doesn't create a session. This test isn't equivalent to real provider or macOS Keychain verification; both must be done on the target Apple Silicon Mac.
