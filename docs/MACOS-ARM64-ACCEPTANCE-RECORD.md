# My Euclid: Apple Silicon Real-Device Acceptance Record

**验收日期：** 2026-08-26  
**Target device:** The user's Apple Silicon Mac  
**构建提交：** `2eb766e`（修复 electron-builder 26 macOS schema）

## Automated real-device acceptance passed

用户在目标 Mac 上执行 `scripts/verify-macos-arm64.sh`。脚本完成并输出 `PASS: arm64 build, core local regression, DMG layout, and integrity checks completed.`。这表示项目在真实 Apple Silicon 环境已完成依赖安装、原生依赖重建、构建、核心本地回归、arm64 DMG 生成、DMG 挂载布局检查和 `hdiutil verify` 完整性校验。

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

## Distribution signing and notarization status

> Gatekeeper's assessment of the app in the mounted DMG is `rejected`.

This isn't a build failure. The actual output proves the app currently uses an **Apple Development** identity, not a **Developer ID Application** identity meant for external distribution; and Apple notarization hasn't been completed. So this DMG can serve as a personal development/test build, but can't yet be claimed as a notarized public release. Notarization requires the certificate owner to run Developer ID signing and notarization with Apple Developer credentials.

## Manual acceptance still to be done by the device owner

最新 arm64 DMG 已在目标 Mac 从“应用程序”首次直接进入工作台。剩余的手动验收是：在应用内确认 Keychain 配置保存、模型发现、逐次授权的互动讲解与 AI 判卷、AI 草案/人工评分差异面板，以及一份非敏感测试资料的备份恢复。不得在截图、日志或反馈中包含 API 密钥。
