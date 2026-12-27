# Releasing

Publishing a version is visible to everyone, so the project owner approves each one.

1. Set `version` in `package.json` and write `docs/releases/v<version>.md`. Merge both into `main`.
2. Run the **Prepare a release** workflow on `main`. It tests, builds and checks the DMG, then puts it with its checksum in a **draft** release. Only people with write access can see a draft.
3. Download the DMG from the draft on a Mac and open it from Applications, following the first-launch steps in the notes.
4. After approval, open the draft on the Releases page and choose **Publish release**. This also creates the tag.

If something is wrong with a draft, fix it on `main` and run the workflow again; the draft is refreshed. A published version is never replaced: raise the version number instead.

## Signing

The app has a free local ("ad hoc") signature, set by `mac.identity` in `package.json`. It is what lets a downloaded copy be opened with **Open Anyway**; without a valid signature, macOS calls the app damaged. `scripts/check-mac-installer.sh` checks it in every CI run.

Opening without that step needs notarization, which requires a paid Apple Developer account and a Developer ID certificate. With those, change `mac.identity`, turn `hardenedRuntime` back on and add notarization to the release workflow. The first update signed that way, like any update with a local signature, may make macOS ask once for access to the saved AI service key.
