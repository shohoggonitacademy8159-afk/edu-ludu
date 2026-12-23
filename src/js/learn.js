// Chooses stop cards and shows them. Swap src/data/stops.json to change the syllabus.
import { esc, shuffle, icon, LEVELS, SUBJECTS, bn } from './util.js';
import { settings, progressOf, saveProgress } from './store.js';
import { sheet } from './sheets.js';
import { play } from './audio.js';
import cards from '../data/stops.json';

/** Least-seen card for this player's level, so nothing repeats until the pool is used up. */
export function nextCard(player) {
  const seen = progressOf(player.name).seen;
  const pool = cards.filter(c => c.level === player.level && settings.subjects.includes(c.subject));
  const low = Math.min(...pool.map(c => seen[c.id] || 0));
  const card = shuffle(pool.filter(c => (seen[c.id] || 0) === low))[0];
  seen[card.id] = low + 1; saveProgress();
  return card;
}

/** Resolves when the card is closed. onAnswer(correct) fires at most once. */
export function showCard(card, who, onAnswer) {
  const ask = settings.question, opts = shuffle(card.options.map((text, i) => ({ text, ok: i === card.answer })));
  const s = sheet(`<header><h2>${esc(card.title)}</h2><button class="iconbtn" data-close aria-label="বন্ধ করো">${icon('close')}</button></header>
    <p class="tags"><span class="tag s-${card.subject}">${SUBJECTS[card.subject]}</span><span>${LEVELS[card.level]}</span><span>${esc(who)}</span></p>
    <p class="lead">${esc(card.text)}</p><button class="read say-bn" data-lang="bn" data-say="${esc(card.title + '। ' + card.text + (ask ? ' ' + card.question : ''))}">${icon('sound')} পড়ে শোনাও</button><p class="example">${esc(card.example)}</p>
    ${ask ? `<fieldset class="quiz"><legend>${esc(card.question)}</legend>${opts.map((o, i) => `<button data-o="${i}">${esc(o.text)}</button>`).join('')}</fieldset><p class="why" aria-live="polite"></p>` : ''}
    <button class="primary" data-close>খেলায় ফিরে যাও</button>`, 'lesson lv-' + card.level);
  let done = false;
  s.el.addEventListener('click', e => {
    const b = e.target.closest('[data-o]');
    if (!b || done) return;
    done = true;
    const ok = opts[+b.dataset.o].ok;
    s.el.querySelectorAll('[data-o]').forEach((x, i) => { x.disabled = true; if (opts[i].ok) x.classList.add('ok'); });
    if (!ok) b.classList.add('no');
    s.el.querySelector('.why').textContent = (ok ? 'ঠিক হয়েছে। ' : 'হয়নি। ') + card.why;
    play(ok ? 'right' : 'wrong'); onAnswer(ok);
    s.el.querySelector('.primary').focus();
  });
  return s.closed;
}
export const accuracy = p => p.answered ? bn(Math.round(100 * p.correct / p.answered)) + '%' : 'উত্তর নেই';
