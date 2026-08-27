# My Euclid: Local Agnes AI Config

My Euclid uses the OpenAI-compatible `/models` and `/chat/completions` paths. Agnes AI officially states its API is OpenAI-style compatible, and gives a unified v1 base address and Bearer authentication. [1] [2]

| My Euclid field | Value to enter | Notes |
| --- | --- | --- |
| Service name | `Agnes AI` | Only for local identification; can be customized |
| HTTPS API base address | `https://apihub.agnes-ai.com/v1` | Don't append `/chat/completions` |
| Model identifier | `agnes-2.5-flash` | A text/vision model listed in the official model catalog; if model discovery returns something different, go by what your account actually returns [3] |
| API key | Paste your Agnes API key only on this Mac | Never send it through chat, screenshots, logs or Git |

In My Euclid installed on the target Mac, open **AI services** on the left, fill in the four fields above and save. The key should be encrypted and saved only by the main process when the macOS Keychain is available; don't screenshot the input box after saving. When you click “Test connection/model discovery”, the app sends a request to `GET /models`; afterward, quit and reopen the app completely to confirm the setting still shows “Configured” and the key isn't echoed.

> Interactive explanations and AI grading never send content automatically just because a config is saved. Before every real call, My Euclid still shows the send scope and asks for confirmation; interactive explanations send only the published problem statement text, never originals, scans, paper attachments or handwriting binaries.

If model discovery fails, first check that the API key in your account is valid, that the base address stays at the v1 root path in the table above, and that you didn't paste the key into the model field by mistake. Don't paste the key into terminal commands or chat windows.

## References

[1] [Agnes AI API Overview](https://agnes-ai.com/doc)  
[2] [Agnes AI Quickstart](https://wiki.agnes-ai.com/en/docs/quickstart)  
[3] [Agnes AI Official Model Catalog](https://github.com/AgnesAI-Labs/AgnesAI-Models)
