# Secure AI Service Config

## Current boundaries

My Euclid's AI service config is completely separate from sources, answers, the SQLite database and backup packages. Users can add, edit, enable/disable, delete and switch between multiple OpenAI-compatible providers in the app; each record contains the service name, HTTPS base address, model identifier, enabled state and key. The full provider profiles are encrypted together and written to `secure/ai-provider-config.bin` in the app's private directory; the renderer can only read a redacted summary and never reads API keys. Backups contain only SQLite and `archive/`, so they never include this secure config file. This config layer is deliberately limited to macOS: on non-macOS environments, service keys are never saved even if Electron offers other storage backends.

The default provider can only be an enabled service. When the default service is disabled or deleted, the system automatically picks the next available service; when none is available, no default is kept. A single-provider config written by an old version is recognized as the default provider on first read, so existing config isn't lost; the first later save writes it in the multi-provider format.

On macOS, Electron `safeStorage` uses Keychain Access to store the app's encryption key; the docs also say `isEncryptionAvailable()` returns true only when the Keychain is available. [1]

> The current version implements: secure config, status reads, removal and connection tests; per-use authorized AI grading (shows the full send scope first, requests only after the user confirms, and writes results only to drafts awaiting review); AI interactive explanations (builds a send scope preview locally first, requests only after confirmation); AI automatic review (OCR proofreading + splitting and publishing, **off by default**, must be turned on explicitly in the review workbench); AI variant authoring and AI exam assembly (started when the user clicks). Saving config by itself never uploads any material; paper attachments, scans and handwriting binaries never leave the machine. Every grading leaves an audit record in the `ai_run_audits` table.

## Local verification

`scripts/verify-ai-config-security.mjs` uses an isolated directory and a mock encryptor to verify: non-macOS refuses to save keys; an old single config can migrate; multiple providers can be added, edited, enabled/disabled, set as default and deleted; keys never appear in status objects or in plaintext in the encrypted file; and backup zips contain no `secure/` paths or key content. This test verifies the app's isolation and backup boundaries, and doesn't replace real Keychain verification on the target Apple Silicon Mac.

## References

[1]: https://www.electronjs.org/docs/latest/api/safe-storage "Electron safeStorage API"
