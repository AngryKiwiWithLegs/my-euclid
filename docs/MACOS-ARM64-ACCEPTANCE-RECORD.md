# My Euclid: Apple Silicon Real-Device Acceptance Record

**Acceptance date:** 2026-08-27
**Target device:** The user's Apple Silicon Mac  
**Build commit:** `5372882` (extends the one-click automatic macOS acceptance coverage)

## Automated real-device acceptance passed

The user ran `scripts/verify-macos-arm64.sh` on the target Mac. The script completed and printed `PASS: arm64 build, core local regression, DMG layout, and integrity checks completed.`. This means the project has completed, in a real Apple Silicon environment, dependency installation, native dependency rebuilding, building, core local regressions, the interactive explanation mock chain, AI draft/human scoring differences, confirmed score report isolation, backup and restore, arm64 DMG generation, the DMG mount layout check and the `hdiutil verify` integrity check.

The latest commit also reran, in an isolated environment, the build, the TypeScript check and the regressions for SQLite, document archiving, answers/handwriting, local OCR, score reports, AI config security, AI grading, interactive explanations, question bank publishing, AI/human differences, mock exams and IRT adaptive training, all passing. This item never simulates or reads the user's real Agnes AI key.

| Acceptance item | Actual result | Evidence |
| --- | --- | --- |
| Apple Silicon build | Pass | The script continued after the arm64 precheck and printed the final PASS |
| Core local regressions | Pass | The final PASS explicitly includes core local regression |
| arm64 DMG | Pass | The final PASS explicitly includes arm64 build and DMG layout |
| DMG integrity | Pass | The final PASS explicitly includes integrity checks |
| App signing | Pass (development signing) | `Apple Development: developer@example.com (TEAMID0001)`; with timestamp |
| Hardened Runtime | Enabled | `flags=0x10000(runtime)` |
| First window launch | Pass | After fixing preload, resource paths and Hash routing, the latest DMG went straight into the workbench on the target Mac's first launch |
| Agnes AI connection/model discovery | Pass | After the user entered the key only inside the app on the target Mac, the connection test succeeded; the key was never passed through chat |
| Keychain persistence | Pass | After fully quitting and reopening the app, Agnes AI still shows as configured and the key isn't echoed |
| Interactive explanation automatic chain | Pass | The one-click script includes regressions for the per-use authorization mock, three-method plans, session saving, follow-ups and invalid response rejection |
| AI/human scoring differences | Pass | The one-click script verifies that per-item citations and score differences for the same answer can be kept, and that AI drafts don't count in the confirmed report |
| Local backup and restore | Pass | The one-click script covers score report backup, preflight and consistency of confirmed statistics after restore |

## Distribution signing and notarization status

> Gatekeeper's assessment of the app in the mounted DMG is `rejected`.

This isn't a build failure. The actual output proves the app currently uses an **Apple Development** identity, not a **Developer ID Application** identity meant for external distribution; and Apple notarization hasn't been completed. So this DMG can serve as a personal development/test build, but can't yet be claimed as a notarized public release. Notarization requires the certificate owner to run Developer ID signing and notarization with Apple Developer credentials.

## Manual acceptance still to be done by the device owner

The latest arm64 DMG went straight into the workbench on first launch from “Applications” on the target Mac; the Keychain, model discovery and all locally automatable loops have passed. Interactive explanation and grading requests to real Agnes AI still keep per-use user confirmation, which automated scripts can't and shouldn't bypass. The user can later confirm one real request themselves on a non-sensitive published question to complete an experience-level supplementary check; API keys must never appear in screenshots, logs or feedback.
