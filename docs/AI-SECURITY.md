# Secure AI Service Config

## Current boundaries

My Euclid's AI service config is completely separate from sources, answers, the SQLite database and backup packages. Users can add, edit, enable/disable, delete and switch between multiple OpenAI-compatible providers in the app; each record contains the service name, HTTPS base address, model identifier, enabled state and key. The full provider profiles are encrypted together and written to `secure/ai-provider-config.bin` in the app's private directory; the renderer can only read a redacted summary and never reads API keys. Backups contain only SQLite and `archive/`, so they never include this secure config file. This config layer is deliberately limited to macOS: on non-macOS environments, service keys are never saved even if Electron offers other storage backends.

The default provider can only be an enabled service. When the default service is disabled or deleted, the system automatically picks the next available service; when none is available, no default is kept. A single-provider config written by an old version is recognized as the default provider on first read, so existing config isn't lost; the first later save writes it in the multi-provider format.

On macOS, Electron `safeStorage` uses Keychain Access to store the app's encryption key; the docs also say `isEncryptionAvailable()` returns true only when the Keychain is available. [1]

> 当前版本仅实现安全配置、状态读取与移除。它不发起网络评分请求，不会因保存配置自动上传题目、答卷、笔迹、附件或评分依据；真实判卷仍须由小明在未来版本中逐次主动授权。

## Local verification

`scripts/verify-ai-config-security.mjs` uses an isolated directory and a mock encryptor to verify: non-macOS refuses to save keys; an old single config can migrate; multiple providers can be added, edited, enabled/disabled, set as default and deleted; keys never appear in status objects or in plaintext in the encrypted file; and backup zips contain no `secure/` paths or key content. This test verifies the app's isolation and backup boundaries, and doesn't replace real Keychain verification on the target Apple Silicon Mac.

## References

[1]: https://www.electronjs.org/docs/latest/api/safe-storage "Electron safeStorage API"
