// Bundles src/ into one self-contained HTML file: dist/index.html
import { build } from 'esbuild';
import fs from 'node:fs';
// --app adds the update feed for the Android app. Without it the file never connects to anything.
const app = process.argv.includes('--app'), pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const BUILD = app ? +(process.env.BUILD || 1) : 0, repo = pkg.updates.repo;
const define = {
  __LOGO__: JSON.stringify('data:image/webp;base64,' + fs.readFileSync('assets/ongkobari.webp').toString('base64')),
  __MAKER_APP__: JSON.stringify(pkg.ongkobari.appUrl),   // empty: the download button stays hidden
  __BUILD__: String(BUILD),
  __FEED__: JSON.stringify(app ? `https://raw.githubusercontent.com/${repo}/live/` : ''),
  __APK__: JSON.stringify(`https://github.com/${repo}/releases/download/app/edu-ludo.apk`),
};
const read = f => fs.readFileSync(f, 'utf8'), b64 = f => fs.readFileSync(f).toString('base64');
const fs_ = 'node_modules/@fontsource-variable/';
const BN = 'U+0951-0952,U+0964-0965,U+0980-09FE,U+1CD0,U+1CD2,U+1CD5-1CD6,U+1CD8,U+1CE1,U+1CEA,U+1CED,U+1CF2,U+1CF5-1CF7,U+200C-200D,U+20B9,U+25CC';
const LA = 'U+0000-00FF,U+2000-200B,U+2010-206F,U+2122,U+2212,U+221A';
const face = (fam, file, range, w = '100 900') => `@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(file)}) format("woff2");${range ? `unicode-range:${range}` : ''}}`;
const N = fs_ + 'noto-sans-bengali/files/noto-sans-bengali-', B = fs_ + 'baloo-da-2/files/baloo-da-2-';
let css = [face('Noto Sans Bengali', N + 'bengali-wght-normal.woff2', BN), face('Noto Sans Bengali', N + 'latin-wght-normal.woff2', LA),
  face('Baloo Da 2', B + 'bengali-wght-normal.woff2', BN, '400 800'), face('Baloo Da 2', B + 'latin-wght-normal.woff2', LA, '400 800')].join('\n');
// Phonetic symbols (IPA), subset of Noto Sans
css += face('Ludo IPA', 'assets/fonts/ipa-latin.woff2', 'U+00E6,U+0250-02B9,U+02D0') + face('Ludo IPA', 'assets/fonts/ipa-greek.woff2', 'U+03B8');
const nik = 'assets/fonts/Nikosh.woff2';             // optional: drop the file here to bundle Nikosh
if (fs.existsSync(nik)) { css += face('Nikosh', nik, ''); console.log('Nikosh bundled'); }
const min = await build({ stdin: { contents: read('src/styles.css'), loader: 'css' }, minify: true, write: false, target: 'chrome88' });
css += min.outputFiles[0].text;
const js = (await build({ entryPoints: ['src/js/main.js'], define, bundle: true, minify: true, format: 'iife', charset: 'utf8', target: 'es2019', loader: { '.json': 'json' }, write: false })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', read('src/index.html').replace('CONNECT', app ? "'self' https://raw.githubusercontent.com" : "'self'").replace('ICON', () => 'data:image/svg+xml;base64,' + b64('assets/icon.svg')).replace('/*CSS*/', () => css).replace('/*JS*/', () => js));
console.log('dist/index.html', (fs.statSync('dist/index.html').size / 1024).toFixed(0) + ' KB');
