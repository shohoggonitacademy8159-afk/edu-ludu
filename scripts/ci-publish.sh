#!/usr/bin/env bash
# Publishes the APK (always the same link), then the small update that installed apps download.
set -euo pipefail
native=$(node -p "require('./package.json').updates.nativeVersion")
cp android/app/build/outputs/apk/release/app-release.apk "$RUNNER_TEMP/edu-ludo.apk"
if gh release view app >/dev/null 2>&1; then
  gh release upload app "$RUNNER_TEMP/edu-ludo.apk" --clobber
else
  gh release create app --latest --title "শিক্ষামূলক লুডু (Android)" --notes "edu-ludo.apk নামিয়ে ইনস্টল করুন।" "$RUNNER_TEMP/edu-ludo.apk"
fi
out="$RUNNER_TEMP/live"; mkdir -p "$out"
(cd dist && zip -q -X "$out/bundle-$BUILD.zip" index.html)
sum=$(sha256sum "$out/bundle-$BUILD.zip" | cut -d' ' -f1)
echo "{\"build\":$BUILD,\"native\":$native,\"url\":\"https://raw.githubusercontent.com/$GH_REPO/live/bundle-$BUILD.zip\",\"checksum\":\"$sum\"}" > "$out/update.json"
cat "$out/update.json"
cd "$out" && git init -q -b live && git add . && git -c user.name=github-actions -c user.email=actions@github.com commit -qm "Build $BUILD"
git push -qf "https://x-access-token:$GH_TOKEN@github.com/$GH_REPO.git" live
