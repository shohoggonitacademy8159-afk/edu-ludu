// Dialogs: letter detail, A–Z guide, progress, rules, settings, log.
import { bn, esc, icon, SUBJECTS } from './util.js';
import { settings, saveSettings, allProgress, clearProgress } from './store.js';
import { speak } from './speech.js';
import { isApp, BUILD } from './update.js';
import { SETS, SILENT, ENGLISH, BANGLA, entry, pair, ipa, art, lang, isBangla, sayText } from './letterset.js';

export function sheet(html, cls = '') {
  const el = document.createElement('dialog');
  el.className = 'sheet ' + cls;
  el.innerHTML = `<div class="sheet-in">${html}</div>`;
  document.body.appendChild(el);
  const closed = new Promise(res => el.addEventListener('close', () => { el.remove(); res(el.returnValue); }));
  el.addEventListener('click', e => {
    const c = e.target.closest('[data-close]');
    if (e.target === el || c) el.close(c ? c.dataset.close : '');
    const s = e.target.closest('[data-say]');
    if (s) speak(s.dataset.say, s.dataset.lang);
  });
  el.showModal();
  const h = el.querySelector('h2'); if (h) { h.tabIndex = -1; h.focus(); }
  return { el, closed };
}
export const anyOpen = () => !!document.querySelector('dialog[open]');
const head = t => `<header><h2>${t}</h2><button class="iconbtn" data-close aria-label="বন্ধ করো">${icon('close')}</button></header>`;

const sayBtn = (text, lang, label) => `<button class="iconbtn say-${lang}" data-say="${esc(text)}" data-lang="${lang}" aria-label="${esc(label)} শোনো">${icon('sound')}</button>`;

export function letterSheet(key, pic) {
  const L = entry(key), l = lang(key), bangla = l === 'bn';
  return sheet(`${head(`<span class="big">${pair(key)}</span> ${L.name}`)}
    ${pic ? `<div class="photo">${art(pic.id)}<p><strong>${pic.word}</strong>${pic.say}<small>${pic.mean}</small></p>${sayBtn(pic.word, l, pic.word)}</div>` : ''}<p class="lead">${esc(L.rule)}</p>
    <ul class="sounds">${L.sounds.map(s => `<li><b class="${s.bn === SILENT ? 'mute' : ''}">${s.bn}${s.ipa ? `<em class="ipa">${ipa(s)}</em>` : ''}</b><span><strong>${s.word}</strong> ${s.say}<small>${s.mean}</small></span>${sayBtn(s.word, l, s.word)}</li>`).join('')}</ul>
    <button class="primary say-${l}" data-say="${esc(sayText(key))}" data-lang="${l}">${bangla ? 'উচ্চারণ শোনো' : 'সব উচ্চারণ শোনো'}</button>
    <p class="note tts-${l}">এই ডিভাইসে অফলাইন ${bangla ? 'বাংলা' : 'ইংরেজি'} ভয়েস নেই। ডিভাইসের সেটিংসে Text-to-speech থেকে ${bangla ? 'বাংলা' : 'ইংরেজি'} ভয়েস নামালে শোনার বোতাম আসবে।</p>`);
}

export function guideSheet(met = [], tab = /^bn/.test(settings.set) ? 'bn' : 'en') {
  const tile = k => { const [a, ...r] = entry(k).sounds; return `<button class="gt ${met.includes(k) ? 'met' : ''}" data-k="${k}"><b>${isBangla(k) ? pair(k) : `${pair(k)}-${a.bn}`}</b><span>${isBangla(k) ? a.bn : r.map(s => s.bn).join(', ')}</span><em class="ipa">${isBangla(k) ? ipa(a) : `/${[...new Set(entry(k).sounds.map(s => s.ipa).filter(Boolean))].join(', ')}/`}</em></button>`; };
  const grid = ks => `<div class="guide">${ks.map(tile).join('')}</div>`;
  const view = t => { const all = t === 'bn' ? BANGLA : ENGLISH, n = all.filter(k => met.includes(k)).length;
    return `<p class="lead">বর্ণে চাপ দিলে উদাহরণসহ উচ্চারণ দেখবে।${n ? ` তুমি বোর্ডে ${bn(n)}/${bn(all.length)}টি পেয়েছ, সেগুলো রঙিন।` : ''}</p>` + (t === 'bn'
      ? `<h3>স্বরবর্ণ</h3>${grid(BANGLA.slice(0, 11))}<h3>ব্যঞ্জনবর্ণ</h3>${grid(BANGLA.slice(11, 50))}<h3>দুটি পরিচিত যুক্তবর্ণ</h3>${grid(BANGLA.slice(50))}<p class="note">/ / চিহ্নের ভেতরে আন্তর্জাতিক ধ্বনিলিপি (IPA)। ইংরেজি হরফে লেখা উচ্চারণ কাছাকাছি, হুবহু নয়: ট ও ত দুটোই to লেখা হয়।</p>`
      : `${grid(ENGLISH.filter(k => k.length === 1))}<h3>দুই বা বেশি অক্ষর মিলে এক ধ্বনি</h3>${grid(ENGLISH.filter(k => k.length > 1))}<p class="note">/ / চিহ্নের ভেতরে আন্তর্জাতিক ধ্বনিলিপি (IPA)। বাংলা বানান কাছাকাছি উচ্চারণ বোঝায়, হুবহু নয়।</p>`); };
  const s = sheet(`${head('বর্ণের অভিধান')}<div class="tabs">${[['en', 'ইংরেজি বর্ণ'], ['bn', 'বাংলা বর্ণ']].map(([v, n]) => `<button data-tab="${v}" aria-pressed="${v === tab}">${n}</button>`).join('')}</div><div class="view">${view(tab)}</div>`, 'wide');
  s.el.addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'), b = e.target.closest('[data-k]');
    if (t) { s.el.querySelector('.view').innerHTML = view(t.dataset.tab); s.el.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-pressed', x === t)); }
    if (b) letterSheet(b.dataset.k);
  });
  return s;
}

export function progressSheet() {
  const rows = Object.entries(allProgress()).sort((a, b) => b[1].stops - a[1].stops);
  const s = sheet(`${head('শেখার অগ্রগতি')}${rows.length ? `<ul class="prog">${rows.map(([n, p]) => `<li><h3>${esc(n)}</h3><dl>
      <div><dt>খেলা</dt><dd>${bn(p.games)}</dd></div><div><dt>জয়</dt><dd>${bn(p.wins)}</dd></div><div><dt>স্টপ</dt><dd>${bn(p.stops)}</dd></div>
      <div><dt>সঠিক উত্তর</dt><dd>${bn(p.correct)}/${bn(p.answered)}</dd></div></dl>
      <p>ইংরেজি বর্ণ ${bn(p.letters.filter(k => !isBangla(k)).length)}/${bn(ENGLISH.length)}, বাংলা বর্ণ ${bn(p.letters.filter(isBangla).length)}/${bn(BANGLA.length)}</p></li>`).join('')}</ul>
      <button class="quiet" data-clear>সব অগ্রগতি মুছে ফেলো</button>` : '<p class="lead">এখনো কোনো রেকর্ড নেই। একটি খেলা শুরু করলে প্রত্যেকের স্টপ, উত্তর ও অক্ষরের হিসাব এখানে জমবে।</p>'}
    <p class="note">সব তথ্য শুধু এই ডিভাইসে থাকে।</p>`);
  s.el.addEventListener('click', e => {
    const b = e.target.closest('[data-clear]');
    if (!b) return;
    if (b.dataset.clear) { clearProgress(); s.el.close(); } else { b.dataset.clear = '1'; b.classList.add('warn'); b.textContent = 'নিশ্চিত? আবার চাপ দিলে মুছে যাবে'; }
  });
  return s;
}

export const rulesSheet = () => sheet(`${head('খেলার নিয়ম')}<ul class="rules">
  <li>ছয় পড়লে গুটি ঘর থেকে বের হয়।</li>
  <li>ছয় পড়লে, প্রতিপক্ষের গুটি কাটলে বা নিজের গুটি পাকা হলে আরেকবার চালার সুযোগ।</li>
  <li>পরপর তিনবার ছয় পড়লে সেই দান বাতিল, পালা চলে যায়।</li>
  <li>তারা দেওয়া ৮টি ঘর নিরাপদ, সেখানে গুটি কাটা যায় না। এগুলোই শেখার স্টপ।</li>
  <li>অন্য ঘরে প্রতিপক্ষের যত গুটি থাকে, সব কাটা পড়ে।</li>
  <li>মাঝখানে পৌঁছালে গুটি পাকা হয়। সেখানে ঢুকতে ঠিক যত দরকার তত পড়তে হবে।</li>
  <li>যার সব গুটি আগে পাকা হয়, সে জেতে।</li></ul>
  <p class="note">কিবোর্ডে: ছক্কা চালতে Space, গুটি বাছতে 1 থেকে 4।</p>`);

export function logSheet(log) {
  return sheet(`${head('সব দান')}${log.length ? `<ol class="loglist">${log.map(l => `<li class="c-${l.c}">${esc(l.t)}</li>`).join('')}</ol>` : '<p class="lead">এখনো কোনো দান হয়নি।</p>'}`);
}

export function settingsSheet(apply) {
  const sw = (k, t, d = '') => `<label class="row"><span>${t}${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" role="switch" data-b="${k}" ${settings[k] ? 'checked' : ''}></label>`;
  const sel = (k, t, o, d = '') => `<label class="row"><span>${t}${d ? `<small>${d}</small>` : ''}</span><select data-s="${k}">${Object.entries(o).map(([v, n]) => `<option value="${v}" ${settings[k] === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
  const s = sheet(`${head('সেটিংস')}
    <h3>শেখা</h3>
    ${sel('cards', 'শেখার কার্ড', { full: 'পুরো কার্ড', brief: 'ছোট বার্তা' }, 'ছোট বার্তা খেলা থামায় না')}
    ${sw('question', 'কার্ডে একটি প্রশ্ন', 'বন্ধ রাখলে খেলা দ্রুত চলে')}
    <fieldset class="row subj"><legend>বিষয়</legend>${Object.entries(SUBJECTS).map(([k, n]) => `<label><input type="checkbox" data-sub="${k}" ${settings.subjects.includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</fieldset>
    <h3>খেলা</h3>
    ${sw('sound', 'শব্দ')}${sw('autoMove', 'একটিই চাল থাকলে নিজে চলবে')}
    ${sw('full', 'খেলার সময় পুরো পর্দা')}
    ${sel('speed', 'গুটির গতি', { normal: 'সাধারণ', fast: 'দ্রুত' })}
    <h3>দেখা</h3>
    ${sel('set', 'বোর্ডের ধরন', SETS)}
    ${sel('cells', 'বর্ণের ঘরে দেখাও', { both: 'সংখ্যা ও বর্ণ', num: 'শুধু সংখ্যা', let: 'শুধু বর্ণ' })}
    ${sel('font', 'বাংলা ফন্ট', { noto: 'Noto Sans Bengali', nikosh: 'Nikosh', system: 'ডিভাইসের ফন্ট' }, '<span class="nikosh-note"></span>')}
    ${sel('text', 'লেখার আকার', { normal: 'সাধারণ', large: 'বড়' })}
    ${isApp ? `<h3>আপডেট</h3>${sw('autoUpdate', 'নিজে নিজে আপডেট', 'ইন্টারনেট থাকলে নতুন সংস্করণ নামে, পরের বার অ্যাপ খুললে চালু হয়')}<p class="note">সংস্করণ ${bn(BUILD)}</p>` : ''}`);
  s.el.addEventListener('change', e => {
    const d = e.target.dataset;
    if (d.b) settings[d.b] = e.target.checked;
    if (d.s) settings[d.s] = e.target.value;
    if (d.sub) {
      const on = [...s.el.querySelectorAll('[data-sub]:checked')].map(x => x.dataset.sub);
      if (on.length) settings.subjects = on; else e.target.checked = true; // at least one subject stays on
    }
    saveSettings(); apply(s.el);
  });
  apply(s.el);
  return s;
}
