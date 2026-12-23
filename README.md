# শিক্ষামূলক লুডু (Educational Ludo)

Offline Ludo from Play–Nursery to Grade 12. The source is split into small modules, and the build joins them into **one HTML file** with fonts, data, styles and code inside. The Android app loads that same file.

```
npm install
npm test                  # rules, bots and learning data
npm run build             # makes dist/index.html
npm run android:prepare   # builds, then creates or updates android/
```

## Structure

```
src/
  data/letters.json   which letter sits on which cell, and every pronunciation
  data/bangla.json    the 50 Bangla letters (and 2 conjuncts) with phonetics
  data/pictures.json  picture, word and pronunciation for each letter
  data/numbers.json   number names 1–52 in Bangla and English
  data/stops.json     learning cards and questions
  js/engine.js        Ludo rules only: no screen, storage or randomness
  js/letterset.js     the seven boards: letters, letters with pictures, numbers
  js/ai.js            easy and smart bots
  js/board.js         draws the board, moves tokens
  js/learn.js         picks and shows learning cards
  js/sheets.js        dictionary, progress, rules, settings, move log
  js/audio.js         generated sound effects
  js/speech.js        offline pronunciation (Android engine or browser voice)
  js/update.js        automatic updates (Android app only)
  js/store.js         saved settings, progress and unfinished game
  js/main.js          start screen, turn loop, end summary
  js/util.js          numerals, dice, icons, shared names
  index.html, styles.css
scripts/build.mjs     joins everything into dist/index.html
scripts/android.mjs   creates or updates the Android project
tests/                automated checks
```

`main.js` is the only module that knows about all the others. `engine.js` knows about none, so the rules can be tested alone or ported to Dart if you move to Flutter.

## Ongkobari credit

The start screen credits Ongkobari. Put the Ongkobari app's download address in `ongkobari.appUrl` in `package.json` to show its download button.

## Editing the lessons

Add an object to `src/data/stops.json`, then run `npm test` and `npm run build`.

| Field | Meaning |
|---|---|
| `id` | Unique, for example `b-ma-6` |
| `level` | `n` = Play–Nursery, `o` = Grades 1–2, `a` = 3–5, `b` = 6–8, `c` = 9–12 |
| `subject` | `en`, `bn` or `ma` |
| `title`, `text`, `example` | The card |
| `question`, `options`, `answer` | `answer` is the position of the right option, counting from 0. Options are shuffled on screen |
| `why` | Shown after answering |

In `letters.json`, `track` lists the letters for cells 1–52, `home` lists the four home paths (red, green, yellow, blue), and `letters` holds the pronunciations.

## Updates and releases

Every push to `main` runs `.github/workflows/build.yml`, which tests the code and publishes:

- **The APK**, always at `releases/download/app/edu-ludo.apk`.
- **A small update** on the `live` branch. Installed apps check it when they open with internet (at most once an hour), download a newer build, and use it the next time they open. If a new build does not start, the app returns to the previous one.

The game itself never needs internet. The check can be turned off in the app's settings, and the browser file (`npm run build`) has no update code address at all.

**When a new APK is needed:** adding or upgrading a Capacitor plugin, or changing the app icon, name or permissions. Then raise `updates.nativeVersion` in `package.json`. Installed apps will show a download link instead of updating by themselves.

**Signing key:** kept in a draft release named `signing-key`, visible only to people who can edit this repository. Do not delete it, or users will have to uninstall before the next APK.

**Security:** whoever can push to `main` can change the app on every phone. Turn on two-factor sign-in for the GitHub account.

To build on a computer you need Node 24+, JDK 21 and the Android SDK: `npm install && npm run android:prepare`, then open `android/` in Android Studio.

### App icon

The Ludo icon and launch screen are vector files in `assets/android/`. `android:prepare` copies them in each time.

### Pronunciation on Android

Android's WebView has no browser speech, so the app uses the phone's own text-to-speech engine through `@capacitor-community/text-to-speech`. It works offline once English and Bangla voices are installed on the phone.

### Moving to SQLite

Progress is a few kilobytes, so localStorage is enough. If you later need class-wide reports, replace `src/js/store.js`. Everything else calls only its `get`, `set` and `remove`. SQLite plugins are asynchronous, so load the saved values once at startup and keep `get` reading from memory.

## Fonts

Noto Sans Bengali and Baloo Da 2 are bundled (SIL Open Font License), plus phonetic symbols from Noto Sans. Pictures are Microsoft Fluent Emoji (MIT License); the cardamom is drawn for this app. To bundle Nikosh, put `Nikosh.woff2` in `assets/fonts/` and rebuild. Otherwise the Nikosh setting works only where Nikosh is installed.

## Rules used

A 6 leaves the yard. A 6, a capture or a finished token gives another roll. Three 6s in a row lose the turn. The 8 star cells are safe. Landing elsewhere captures every opponent token there. There are no blocking pairs. An exact roll is needed to finish.
