// Screens and the turn loop. Connects rules, board, learning and storage.
import { $, bn, esc, sleep, rollDie, icon, COLORS, LEVELS } from './util.js';
import * as E from './engine.js';
import { chooseMove } from './ai.js';
import { store, settings, saveSettings, progressOf, saveProgress } from './store.js';
import { play, unlock } from './audio.js';
import { initSpeech, speak } from './speech.js';
import { Board, cellInfo, MARKS } from './board.js';
import { startUpdates, APK } from './update.js';
import { nextCard, showCard, accuracy } from './learn.js';
import { SETS, ART, art, num, numberWord, board as chosen, SILENT, entry, pair, tag, ipa, lang, sayText } from './letterset.js';
import { sheet, anyOpen, letterSheet, guideSheet, progressSheet, rulesSheet, settingsSheet, logSheet } from './sheets.js';

let bigUpdate = false, G = null, board = null, runId = 0, waiting = null, shown = null;
const app = $('#app');
const mark = c => `<svg class="mk c-${COLORS[c].key}" viewBox="-40 -40 80 80" aria-hidden="true"><circle r="38"/><g>${MARKS[COLORS[c].mark]}</g></svg>`;
const human = p => p.kind === 'human';
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pace = ms => settings.speed === 'fast' ? ms * .5 : ms;

/* ---------- settings ---------- */
let refit = () => {}, nikosh = null, drawn = null, repick = () => {};
function hasNikosh() { // compare text width against a fallback to see whether the font exists
  if (nikosh !== null) return nikosh;
  const c = document.createElement('canvas').getContext('2d'), w = f => { c.font = `40px ${f}`; return c.measureText('শিক্ষামূলক লুডু').width; };
  return nikosh = w('Nikosh, monospace') !== w('monospace') || w('Nikosh, serif') !== w('serif');
}
function apply(root) {
  const h = document.documentElement;
  h.dataset.font = settings.font; h.dataset.text = settings.text; h.dataset.cells = settings.cells;
  const n = root && root.querySelector && $('.nikosh-note', root);
  if (n) n.textContent = settings.font === 'nikosh' && !hasNikosh() ? 'এই ডিভাইসে Nikosh নেই, তাই Noto দেখাচ্ছে' : '';
  if (board && G && $('#board')) {
    if (drawn !== settings.set) { drawn = settings.set; board.draw(G); showInfo(null); repick(); }
    board.fit(); if (document.fonts) document.fonts.ready.then(() => board.fit());
  }
  const b = $('#mute'); if (b) { b.innerHTML = icon(settings.sound ? 'sound' : 'mute'); b.setAttribute('aria-label', settings.sound ? 'শব্দ বন্ধ করো' : 'শব্দ চালু করো'); }
}

/* ---------- full screen ---------- */
// The APK hides the system bars; a browser uses the Fullscreen API. If refused, play goes on normally.
function fullScreen(on) {
  const cap = window.Capacitor, bars = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.SystemBars;
  try {
    if (bars) Promise.resolve(on ? bars.hide({}) : bars.show({})).catch(() => {});
    else if (on && !document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    else if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch { /* not supported */ }
}

/* ---------- older Android WebView ---------- */
const OLD = !(window.CSS && CSS.supports('width', 'min(1px, 2px)'));   // before version 79
function oldBoardSize() {                                             // landscape only; same sum as --b in styles.css
  const w = innerWidth, h = innerHeight;
  document.documentElement.style.setProperty('--bfix', Math.floor(Math.min(h - 16, w * .64)) + 'px');
}
function supportOldWebView() {
  const t = document.createElement('div');
  t.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute';
  t.append(document.createElement('i'), document.createElement('i')); document.body.appendChild(t);
  if (t.scrollHeight !== 1) document.documentElement.classList.add('nogap');
  t.remove();
  if (OLD) { document.documentElement.classList.add('oldview'); oldBoardSize(); addEventListener('resize', oldBoardSize); }
}

/* ---------- home ---------- */
const DEFAULTS = { tokens: 4, rows: [
  { kind: 'human', name: 'খেলোয়াড় ১', level: 'a' }, { kind: 'off', name: 'খেলোয়াড় ২', level: 'a' },
  { kind: 'smart', name: 'খেলোয়াড় ৩', level: 'a' }, { kind: 'off', name: 'খেলোয়াড় ৪', level: 'a' }] };
const KINDS = { human: 'মানুষ', easy: 'সহজ বট', smart: 'চালাক বট', off: 'নেই' };

function home() {
  fullScreen(false);
  runId++; if (waiting) waiting(null); G = null;
  const s = store.get('setup', DEFAULTS), saved = store.get('game', null);
  document.body.className = 'at-home';
  app.innerHTML = `<main class="home">
    <div class="title"><svg viewBox="0 0 340 90" aria-hidden="true">${[6, 1, 5].map((n, i) => `<g transform="translate(${50 + i * 118} 45) rotate(${[-9, 5, -4][i]})" class="c-${['red', 'yellow', 'blue'][i]}"><rect x="-36" y="-36" width="72" height="72" rx="15"/>${pips(n, 19, 6.5)}</g>`).join('')}</svg>
      <h1>শিক্ষামূলক লুডু</h1><p>খেলতে খেলতে বাংলা, ইংরেজি আর গণিত।</p></div>
    ${bigUpdate ? `<a class="resume" href="${APK}" target="_blank" rel="noopener"><b>নতুন অ্যাপ এসেছে</b><span>চাপ দিয়ে নামাও, তারপর ইনস্টল করো। অগ্রগতি থেকে যাবে।</span></a>` : ''}
    ${saved ? '<button class="resume" id="resume"><b>আগের খেলা চালিয়ে যাও</b><span>' + saved.players.map(p => esc(p.name)).join(', ') + '</span></button>' : ''}
    <form class="setup"><h2>কে কে খেলবে?</h2>
      ${s.rows.map((r, i) => `<div class="prow" data-i="${i}">${mark(i)}<input name="n" maxlength="14" value="${esc(r.name)}" aria-label="${COLORS[i].name} খেলোয়াড়ের নাম" autocomplete="off">
        <select name="k" aria-label="${COLORS[i].name}: কে খেলবে">${Object.entries(KINDS).map(([v, n]) => `<option value="${v}" ${r.kind === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <select name="l" aria-label="${COLORS[i].name}: শ্রেণি">${Object.entries(LEVELS).map(([v, n]) => `<option value="${v}" ${r.level === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`).join('')}
      <label class="row"><span>বোর্ডের ধরন</span><select name="b">${Object.entries(SETS).map(([v, n]) => `<option value="${v}" ${settings.set === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="row"><span>প্রত্যেকের গুটি</span><select name="t"><option value="4" ${s.tokens === 4 ? 'selected' : ''}>৪টি (পুরো খেলা)</option><option value="2" ${s.tokens === 2 ? 'selected' : ''}>২টি (ছোট খেলা)</option></select></label>
      <label class="row"><span>শেখার স্টপে প্রশ্ন</span><input type="checkbox" role="switch" name="q" ${settings.question ? 'checked' : ''}></label>
      <p class="err" role="alert"></p><button class="primary">খেলা শুরু করো</button></form>
    <nav class="links"><button data-go="guide">বর্ণের অভিধান</button><button data-go="prog">অগ্রগতি</button><button data-go="rules">নিয়ম</button><button data-go="set">সেটিংস</button></nav>
    <footer class="maker"><img src="${__LOGO__}" alt="অংকবাড়ি+ লোগো" width="84" height="84"><div><b>অংকবাড়ির তৈরি</b><span>গণিত শেখার নতুন ঠিকানা</span></div>
      ${__MAKER_APP__ ? `<a href="${__MAKER_APP__}" target="_blank" rel="noopener">অংকবাড়ি অ্যাপ নামাও</a>` : ''}</footer></main>`;
  const f = $('.setup');
  const read = () => ({ tokens: +f.t.value, rows: [...f.querySelectorAll('.prow')].map((r, i) => ({ name: $('[name=n]', r).value.trim() || DEFAULTS.rows[i].name, kind: $('[name=k]', r).value, level: $('[name=l]', r).value })) });
  const paint = () => f.querySelectorAll('.prow').forEach(r => { const k = $('[name=k]', r).value; r.classList.toggle('off', k === 'off'); r.classList.toggle('bot', k === 'easy' || k === 'smart'); });
  paint();
  f.onchange = () => { paint(); settings.question = f.q.checked; settings.set = f.b.value; saveSettings(); store.set('setup', read()); };
  f.onsubmit = e => {
    e.preventDefault(); unlock();
    const v = read(), on = v.rows.map((r, color) => ({ ...r, color })).filter(r => r.kind !== 'off');
    if (on.length < 2) { $('.err').textContent = 'অন্তত দুজন লাগবে। আরেকটি সারিতে মানুষ বা বট বেছে নাও।'; return; }
    const names = on.filter(human).map(r => r.name);
    if (new Set(names).size < names.length) { $('.err').textContent = 'দুজনের নাম এক হলে অগ্রগতি মিশে যাবে। আলাদা নাম দাও।'; return; }
    store.set('setup', v);
    on.forEach(r => { if (!human(r)) r.name = `${COLORS[r.color].name} বট`; });
    start(E.createGame({ players: on, tokens: v.tokens }));
  };
  if (saved) $('#resume').onclick = () => { unlock(); start(saved); };
  $('.links').onclick = e => { const g = e.target.dataset.go; if (g) ({ guide: () => guideSheet(metAll()), prog: progressSheet, rules: rulesSheet, set: () => settingsSheet(r => { apply(r); f.q.checked = settings.question; f.b.value = settings.set; }) })[g](); };
}
const metAll = () => { const p = Object.values(store.get('progress', {})); return [...new Set(p.flatMap(x => x.letters))]; };

/* ---------- dice ---------- */
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
function pips(n, d = 24, r = 8) { return PIPS[n].map(([x, y]) => `<circle class="pip" cx="${x * d}" cy="${y * d}" r="${r}"/>`).join(''); }
const face = n => { $('#die g').innerHTML = pips(n); };
async function tumble(n) {
  const d = $('#die'); play('roll');
  if (!reduced()) { d.classList.add('spin'); for (let i = 0; i < 6; i++) { face(1 + Math.floor(Math.random() * 6)); await sleep(pace(85)); } d.classList.remove('spin'); }
  face(n); $('#dieval').textContent = num(n);
}

/* ---------- game ---------- */
function start(game) {
  if (settings.full) fullScreen(true);
  G = game; shown = null;
  document.body.className = 'at-game';
  app.innerHTML = `<main class="game">
    <header class="bar"><button class="iconbtn" id="quit" aria-label="শুরুর পাতায় ফেরো">${icon('back')}</button><h1>শিক্ষামূলক লুডু</h1>
      <button class="iconbtn" id="guide" aria-label="বর্ণের অভিধান">${icon('book')}</button><button class="iconbtn" id="zoom" aria-label="বোর্ড বড় করো" aria-pressed="false">${icon('zoom')}</button>
      <button class="iconbtn" id="mute"></button><button class="iconbtn" id="set" aria-label="সেটিংস">${icon('gear')}</button></header>
    <div class="board" id="board"></div>
    <section class="info" id="info" aria-label="ঘরের অক্ষর"></section>
    <section class="dock" id="dock"><button id="die" aria-label="ছক্কা চালো" disabled><svg viewBox="-50 -50 100 100"><rect x="-46" y="-46" width="92" height="92" rx="20"/><g>${pips(1)}</g></svg><span id="dieval"></span></button>
      <div class="say-turn"><h2 id="who" aria-live="polite"></h2><p id="msg"></p><div id="chips"></div></div></section>
    <button class="log" id="log" aria-label="সব দান দেখো">${icon('list')}<span></span></button><ol class="loglist side"></ol>
    <div id="toast" aria-live="polite"></div></main>`;
  board = new Board($('#board'), { onCell: showInfo, onToken: t => waiting && waiting({ token: t }) });
  drawn = settings.set; board.draw(G); refit = () => { clearTimeout(refit.t); refit.t = setTimeout(() => { if (G && $('#board')) board.resize(G); }, 60); }; apply(); showInfo(null); paintLog();
  $('#quit').onclick = home;
  $('#guide').onclick = () => guideSheet(metAll());
  $('#set').onclick = () => { let was = settings.full; settingsSheet(r => { if (was !== settings.full) fullScreen(was = settings.full); apply(r); }); };
  $('#mute').onclick = () => { settings.sound = !settings.sound; saveSettings(); unlock(); apply(); };
  $('#zoom').onclick = e => {
    const p = E.current(G), t = Math.max(0, p.tokens.findIndex(x => x >= 0 && x < E.FINISH)), on = !board.zoomed, b = e.currentTarget;
    board.setZoom(on, board.xy(p.color, p.tokens[t], t)); b.innerHTML = icon(on ? 'unzoom' : 'zoom'); b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', on ? 'পুরো বোর্ড দেখাও' : 'বোর্ড বড় করো');
  };
  $('#die').onclick = () => { unlock(); if (settings.full) fullScreen(true); if (waiting) waiting({ roll: true }); };
  $('#log').onclick = () => logSheet(G.log);
  $('#info').onclick = e => { const s = e.target.closest('[data-say]'); if (s) speak(s.dataset.say, s.dataset.lang); else if (shown && shown.letter) letterSheet(shown.letter, shown.pic); };
  $('#chips').onclick = e => { const b = e.target.closest('[data-t]'); if (b && waiting) waiting({ token: +b.dataset.t }); };
  loop();
}

/** Sounds in the bar under the board; each carries its phonetic symbol. */
function chips(k) {
  const s = entry(k).sounds, only = /^en/.test(settings.set);
  if (lang(k) === 'bn') return `<i>${s[0].bn} <em class="ipa">${ipa(s[0])}</em></i><i class="eg">${s[0].word}</i>`;
  return s.filter(x => !only || x.ipa).map(x => `<i class="${x.bn === SILENT ? 'mute' : ''}">${only ? '' : x.bn} <em class="ipa">${ipa(x)}</em></i>`).join('');
}
function showInfo(info) {
  shown = info;
  const el = $('#info'); if (!el) return;
  if (info && !info.letter) {
    const w = numberWord(info.n), l = chosen().digits;
    el.innerHTML = `<b class="pos">${info.home >= 0 ? '<small>বাড়ির পথ</small>' : ''}<span class="ltr">${num(info.n)}</span></b><span class="snd grow"><i>${w}</i></span><button class="iconbtn say-${l}" data-lang="${l}" data-say="${w}" aria-label="${w} শোনো">${icon('sound')}</button>`;
    return;
  }
  if (info && info.pic) {
    const l = lang(info.letter), p = info.pic;
    el.innerHTML = `<b class="pos">${num(info.n)}</b><button class="open" aria-label="${info.letter} এর বিস্তারিত"><span class="ltr">${pair(info.letter)}</span>${art(p.id)}<span class="pw"><strong>${p.word}</strong><small>${p.say}, ${p.mean}</small></span></button><button class="iconbtn say-${l}" data-lang="${l}" data-say="${p.word}" aria-label="${p.word} শোনো">${icon('sound')}</button>`;
    return;
  }
  el.innerHTML = info ? `<b class="pos ${info.home >= 0 ? 'c-' + COLORS[info.home].key : ''}">${info.home >= 0 ? '<small>বাড়ির পথ</small>' : ''}${num(info.n)}</b><button class="open" aria-label="${info.letter} এর বিস্তারিত"><span class="ltr">${pair(info.letter)}-</span><span class="snd">${chips(info.letter)}</span></button>
    <button class="iconbtn say-${lang(info.letter)}" data-lang="${lang(info.letter)}" data-say="${esc(sayText(info.letter))}" aria-label="${info.letter} শোনো">${icon('sound')}</button>`
    : `<p>বোর্ডের যেকোনো ঘরে চাপ দাও, ${chosen().track ? 'বর্ণের উচ্চারণ' : 'সংখ্যার নাম'} এখানে দেখবে।</p>`;
}
const say = t => { $('#msg').textContent = t; };
function log(p, t) { G.log.unshift({ c: COLORS[p.color].key, t: `${p.name}: ${t}` }); G.log.length = Math.min(G.log.length, 60); paintLog(); }
function paintLog() {
  $('#log span').textContent = G.log[0] ? G.log[0].t : 'এখনো কোনো দান হয়নি';
  $('.loglist.side').innerHTML = G.log.slice(0, 30).map(l => `<li class="c-${l.c}">${esc(l.t)}</li>`).join('');
}
const wait = () => new Promise(res => { waiting = v => { waiting = null; res(v); }; });
const place = (color, pos) => { if (pos === E.FINISH) return 'পাকা হবে'; const c = cellInfo(color, pos); return `${num(c.n)} <b>${tag(c.letter)}</b>`; };

async function loop() {
  const me = ++runId, live = () => runId === me;
  while (G.phase !== 'over') {
    while (anyOpen()) { await sleep(120); if (!live()) return; }
    store.set('game', G);
    const p = E.current(G), pi = G.turn, bot = !human(p), dieBtn = $('#die');
    $('#dock').className = 'dock c-' + COLORS[p.color].key; $('#who').innerHTML = `${mark(p.color)}${esc(p.name)}`;
    board.turn(p.color); board.allow(pi, []); $('#chips').innerHTML = '';

    if (G.phase === 'roll') {
      say(bot ? 'বট চালছে' : G.sixes ? 'ছয় পেয়েছ, আবার চালো' : 'তোমার পালা, ছক্কা চালো');
      if (bot) { await sleep(pace(650)); if (!live()) return; if (anyOpen()) continue; }
      else {
        dieBtn.disabled = false; dieBtn.classList.add('ready');
        let v; do { v = await wait(); if (!live()) return; } while (!v || !v.roll);
        dieBtn.disabled = true; dieBtn.classList.remove('ready');
      }
      const d = rollDie();
      await tumble(d); if (!live()) return;
      const r = E.roll(G, d);
      if (r.type !== 'move') {
        const t = r.type === 'forfeit' ? 'পরপর তিন ছয়, দান বাতিল' : `${num(d)}, কোনো চাল নেই`;
        say(t); log(p, t); store.set('game', G); await sleep(pace(1000)); if (!live()) return; continue;
      }
      store.set('game', G);
    } else { face(G.die); $('#dieval').textContent = num(G.die); }

    const moves = E.legalMoves(G);
    let token;
    if (bot) { say('বট ভাবছে'); await sleep(pace(450)); if (!live()) return; token = chooseMove(G, p.kind); }
    else if (settings.autoMove && new Set(moves.map(m => m.from)).size === 1) { token = moves[0].token; await sleep(pace(250)); if (!live()) return; }
    else {
      say('কোন গুটি চালবে?');
      repick = () => { board.allow(pi, moves); $('#chips').innerHTML = moves.map(m => `<button data-t="${m.token}"><i>${bn(m.token + 1)}</i>${place(p.color, m.to)}</button>`).join(''); };
      $('#dock').classList.add('picking'); repick();
      let v; do { v = await wait(); if (!live()) return; } while (!v || !moves.some(m => m.token === v.token));
      repick = () => {}; $('#dock').classList.remove('picking'); token = v.token; board.allow(pi, []); $('#chips').innerHTML = '';
    }

    const res = E.applyMove(G, token), info = cellInfo(p.color, res.to);
    store.set('game', G); say('');
    if (res.from === E.YARD) play('leave');
    await board.animate(G, res, reduced() ? 30 : pace(170), () => { if (res.from !== E.YARD) play('step'); });
    if (!live()) return;
    if (info) { showInfo(info); meet(p, info.letter); }
    let line = res.finished ? `${num(res.die)}, গুটি ${bn(token + 1)} পাকা হয়েছে` : `${num(res.die)}, গুটি ${bn(token + 1)} গেল ${num(info.n)}${info.letter ? ` (${tag(info.letter)})` : ''}`;
    if (res.captured.length) { play('capture'); line += `, ${res.captured.map(c => G.players[c.player].name).filter((x, i, a) => a.indexOf(x) === i).join(' ও ')}-এর গুটি কাটা পড়ল`; }
    if (res.finished) play('home');
    log(p, line);
    if (res.stop) { await learn(p); if (!live()) return; }
    store.set('game', G);
    if (res.won) { if (await summary(res.player, live)) continue; return; }
    await sleep(pace(250)); if (!live()) return;
  }
}

function meet(p, letter) {
  if (!letter) return;                          // number boards have no letters
  if (!p.letters.includes(letter)) p.letters.push(letter);
  if (human(p)) { const r = progressOf(p.name); if (!r.letters.includes(letter)) { r.letters.push(letter); saveProgress(); } }
}

async function learn(p) {
  p.stops++; board.sync(G); play('stop');
  if (!human(p)) return;                       // bots pass through stops without a card
  const r = progressOf(p.name); r.stops++;
  const card = nextCard(p), answer = ok => { p.answered++; r.answered++; if (ok) { p.correct++; r.correct++; } saveProgress(); if (G) store.set('game', G); };
  if (settings.cards === 'full') { await sleep(200); await showCard(card, p.name, answer); return; }
  const t = $('#toast');
  t.innerHTML = `<div><b>${esc(card.title)}</b><span>${esc(card.text)}</span></div><button>পুরোটা পড়ো</button>`;
  t.className = 'on'; clearTimeout(learn.timer);
  learn.timer = setTimeout(() => { t.className = ''; }, 8000);
  $('button', t).onclick = () => { t.className = ''; showCard(card, p.name, answer); };
}

/** Returns true when the remaining players want to continue. */
async function summary(winner, live) {
  const over = G.phase === 'over', first = G.ranking[0] === winner && !G.counted;
  if (first) {
    G.counted = true;
    G.players.filter(human).forEach(p => { progressOf(p.name).games++; }); if (human(G.players[winner])) progressOf(G.players[winner].name).wins++;
    saveProgress();
  }
  if (over) store.remove('game'); else store.set('game', G);
  play('win');
  const sum = p => p.tokens.reduce((a, b) => a + b, 0);
  const order = [...G.ranking, ...G.players.map((_, i) => i).filter(i => !G.ranking.includes(i)).sort((a, b) => sum(G.players[b]) - sum(G.players[a]))];
  const total = G.players.filter(human).reduce((a, p) => a + p.stops, 0);
  const s = sheet(`<header><h2>${esc(G.players[G.ranking[0]].name)} জিতেছে</h2></header>
    <p class="lead">সবাই মিলে ${bn(total)}টি শেখার স্টপ পেরিয়েছ।</p>
    <div class="scroll"><table><thead><tr><th>স্থান</th><th>খেলোয়াড়</th><th>স্টপ</th><th>সঠিক</th>${chosen().track ? '<th>বর্ণ</th>' : ''}<th>কাটা</th></tr></thead><tbody>
    ${order.map((i, k) => { const p = G.players[i], done = G.ranking.includes(i); return `<tr><td>${done ? bn(k + 1) : 'খেলছে'}</td><th scope="row">${mark(p.color)}${esc(p.name)}</th><td>${bn(p.stops)}</td><td>${human(p) ? accuracy(p) : 'বট'}</td>${chosen().track ? `<td>${bn(p.letters.length)}</td>` : ''}<td>${bn(p.captures)}</td></tr>`; }).join('')}</tbody></table></div>
    ${over ? '' : '<button class="primary" data-close="go">বাকিদের খেলা চলুক</button>'}
    <button class="${over ? 'primary' : 'quiet'}" data-close="again">একই দল নিয়ে আবার খেলো</button><button class="quiet" data-close="home">শুরুর পাতায় ফেরো</button>`, 'end');
  const v = await s.closed;
  if (!live()) return false;
  if (!over && v !== 'again' && v !== 'home') return true;
  if (v === 'again') { store.remove('game'); start(E.createGame({ tokens: G.players[0].tokens.length, players: G.players.map(({ color, name, kind, level }) => ({ color, name, kind, level })) })); }
  else { store.remove('game'); home(); }
  return false;
}

document.addEventListener('keydown', e => {
  if (!G || anyOpen() || !waiting || /INPUT|SELECT/.test(e.target.tagName)) return;
  if (e.key === ' ' && !e.target.closest('button,[role=button]')) { e.preventDefault(); unlock(); waiting({ roll: true }); }
  const n = '1234'.indexOf(e.key) >= 0 && e.key ? +e.key : '১২৩৪'.indexOf(e.key) + 1;
  if (n) waiting({ token: n - 1 });
});
document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(ART).map(([k, v]) => `<symbol id="art-${k}" viewBox="0 0 32 32">${v}</symbol>`).join('')}</svg>`);
addEventListener('resize', () => refit()); supportOldWebView(); initSpeech(); apply(); home();
// Android may bring the bars back while the app is in the background.
document.addEventListener('visibilitychange', () => { if (!document.hidden && G && settings.full) fullScreen(true); });
startUpdates(() => !G && !anyOpen(), () => { if (!bigUpdate) { bigUpdate = true; if (!G && !anyOpen()) home(); } });
