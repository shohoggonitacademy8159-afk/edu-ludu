#!/usr/bin/env bash
# One signing key for every APK, so a new version installs over the old one and keeps saved progress.
# The key lives in a DRAFT release, which only people who can edit this repository can open.
set -euo pipefail
mkdir -p "$RUNNER_TEMP/key" && cd "$RUNNER_TEMP/key"
found=$(gh release list --limit 100 --json tagName --jq '[.[] | select(.tagName == "signing-key")] | length')
if [ "$found" = "0" ]; then
  # Never make a second key once an app has been published with the first.
  if gh release view app >/dev/null 2>&1; then echo "::error::signing-key draft is missing"; exit 1; fi
  openssl rand -hex 24 > pass.txt
  keytool -genkeypair -keystore ludo.jks -alias ludo -keyalg RSA -keysize 2048 -validity 20000 \
    -storepass "$(cat pass.txt)" -keypass "$(cat pass.txt)" -dname "CN=Educational Ludo" 2>/dev/null
  gh release create signing-key --draft --title "signing-key (do not delete)" \
    --notes "The app's signing key. If this is deleted, existing users must uninstall before updating." ludo.jks pass.txt
else
  gh release download signing-key --pattern 'ludo.jks' --pattern 'pass.txt' --clobber
fi
echo "::add-mask::$(cat pass.txt)"
test -s ludo.jks
