# My Euclid: Apple Silicon Real-Device Acceptance

These notes are for **Apple Silicon (arm64) Macs**. Since only a folder is connected and there's no remote terminal control, building, installing and Keychain verification must be run by the device owner in the macOS “Terminal”; the script never reads, prints, uploads or exports any API key.

## 1. Get the project and run the one-click check

Run the following commands in “Terminal” in order. If the project already exists, just go into the project directory and run the second command.

```bash
git clone https://github.com/AngryKiwiWithLegs/my-euclid.git "$HOME/Documents/My Euclid/my-euclid"
cd "$HOME/Documents/My Euclid/my-euclid"
bash scripts/verify-macos-arm64.sh
```

The script checks the `arm64` architecture, installs locked dependencies, rebuilds the `better-sqlite3` native module, runs the build and core local regressions, makes the arm64 DMG, and verifies the DMG can be mounted and contains `My Euclid.app`. Output is written to `macos-arm64-acceptance.log`; this log shouldn't contain API keys. Please send back the log contents (you can delete sensitive file paths first) to record the acceptance.

> If the terminal says `pnpm` doesn't exist, first install the long-term support version of Node.js and pnpm, then rerun; don't bypass installation with system privileges or turn off macOS security protections.

## 2. Manual desktop checks

Run `pnpm dev:desktop` in the same project directory. After the app opens, use a non-sensitive test document to do the following: import one page of material, check OCR/selection, create handwritten and paper attachment answers, save and restore a test backup. The focus here is verifying the real GUI, the SQLite native module, file permissions and the restore flow.

Then manually add your own OpenAI-compatible provider in **My Euclid → Settings…**. Confirm the key isn't echoed after entry; test model discovery; choose a published question, first review the interactive explanation's send scope, then confirm generating three methods and send one follow-up; finally keep an AI draft and a human-confirmed score for the same answer, check the per-item difference panel and confirm only the human-confirmed record enters the report. Don't give your key, model access tokens or keys in screenshots to anyone.

| Checkpoint | Pass criteria | How to record |
| --- | --- | --- |
| Keychain | After saving the config and restarting the app, it still shows “Configured”, but the key isn't echoed | Record success/failure only |
| Real service | Model discovery, the authorization preview, explanations and grading are all triggered by manual confirmation | Record the service name, not the key |
| Local restore | Backup preflight and restore complete, and attachments/score records can still be reviewed | Record pass/failure reason |
| Difference review | The AI draft and human score for the same answer can be compared item by item | Screenshots may cover the problem statement and paths |

## 3. Installing the arm64 DMG and signing status

After running the script, the DMG is in `release/`. Double-click to open it, drag `My Euclid.app` into “Applications”, then launch it from “Applications”. The script's `codesign` and `spctl` output is recorded as one of three states: signed and assessable, signed but not notarized, unsigned. The current repository has no Apple Developer signing identity or notarization credentials configured, so **a buildable arm64 DMG isn't the same as a signed/notarized release**.

After installing, if you don't want to look for the app in Finder, you can run the one-click launch script in the project root:

```bash
bash scripts/open-latest-macos-build.sh
```

The script works in this order: first opens the installed `/Applications/My Euclid.app`; if the app isn't installed yet, opens the newest `.app` found under the repository's `release/`; if there's only a DMG, opens the newest `.dmg` for installation. The script only calls macOS `open`, and never reads userData, the Keychain, problem statements, answers or API keys.

To have the verification script launch the app from inside the read-only DMG to check first launch, use instead:

```bash
bash scripts/verify-macos-arm64.sh --open-dmg
```

When macOS shows a Gatekeeper prompt, don't turn off system protection or use unknown commands. Just record the prompt and send it back; later signing and notarization must use Apple Developer credentials that belong to you.
