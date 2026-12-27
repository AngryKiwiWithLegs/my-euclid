#!/usr/bin/env bash
# Checks the installer in release/ from the point of view of someone who downloaded it:
# the app is copied out of the DMG, its signature must be intact (a broken one makes macOS
# call a downloaded app "damaged", with no way to open it), and it must start.
set -euo pipefail

cd "$(dirname "$0")/.."
DMG="$(find release -maxdepth 1 -name '*.dmg' -print -quit)"
[[ -n "$DMG" ]] || { echo "FAIL: no DMG in release/"; exit 1; }
hdiutil verify -quiet "$DMG"

WORK="$(mktemp -d)"
MOUNT="$WORK/dmg"
APP="$WORK/My Euclid.app"
cleanup() {
  hdiutil detach "$MOUNT" -quiet 2>/dev/null || true
  rm -rf "$WORK"
}
trap cleanup EXIT

mkdir "$MOUNT"
hdiutil attach "$DMG" -nobrowse -readonly -quiet -mountpoint "$MOUNT"
ditto "$MOUNT/My Euclid.app" "$APP"

codesign --verify --deep --strict --verbose=2 "$APP"
echo "Version: $(plutil -extract CFBundleShortVersionString raw "$APP/Contents/Info.plist")"
echo "Oldest macOS: $(plutil -extract LSMinimumSystemVersion raw "$APP/Contents/Info.plist")"
echo "Gatekeeper (a rejection is expected until the app is notarized):"
spctl --assess --type execute --verbose=4 "$APP" 2>&1 || true

"$APP/Contents/MacOS/My Euclid" &
PID=$!
sleep 15
kill -0 "$PID"
test -s "$HOME/Library/Application Support/My Euclid/my-euclid.sqlite"
screencapture -x release/first-launch.png || true
kill "$PID"
echo "PASS: $DMG"
