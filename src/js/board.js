// Draws the SVG board and animates tokens. Knows positions, not rules.
import { bn, dual, esc, sleep, COLORS } from './util.js';
import { STARTS, STARS, YARD, FINISH, LAST_TRACK, globalIndex } from './engine.js';
import { board as set, cellLabel, num, art, pair } from './letterset.js';

const run = (r, c, dr, dc, n) => Array.from({ length: n }, (_, i) => [r + dr * i, c + dc * i]);
export const TRACK_RC = [ // cell 1 is the red start; order is clockwise
  ...run(6, 1, 0, 1, 5), ...run(5, 6, -1, 0, 6), [0, 7], ...run(0, 8, 1, 0, 6), ...run(6, 9, 0, 1, 6), [7, 14],
  ...run(8, 14, 0, -1, 6), ...run(9, 8, 1, 0, 6), [14, 7], ...run(14, 6, -1, 0, 6), ...run(8, 5, 0, -1, 6), [7, 0], [6, 0],
];
const HOME_RC = [run(7, 1, 0, 1, 5), run(1, 7, 1, 0, 5), run(7, 13, 0, -1, 5), run(13, 7, -1, 0, 5)];
const YARD_RC = [[0, 0], [0, 9], [9, 9], [9, 0]];
const GOAL = [[655, 750], [750, 655], [845, 750], [750, 845]];

/** What a player's position means to a learner: number label + letter. */
export function cellInfo(color, pos) {
  if (pos >= 0 && pos <= LAST_TRACK) return trackInfo(globalIndex(color, pos));
  if (pos > LAST_TRACK && pos < FINISH) return homeInfo(color, pos - LAST_TRACK - 1);
  return null;
}
// letter is null on the number boards; pic is set only on the picture boards
const make = (n, row, i, stop, home) => {
  const letter = row ? row[i] : null, b = set();
  return { n, letter, pic: b.pic ? b.pic(letter, home < 0 ? i : 0) : null, stop, home };
};
export const trackInfo = i => make(i + 1, set().track, i, STARS.includes(i) || STARTS.includes(i), -1);
export const homeInfo = (color, i) => make(i + 1, set().home && set().home[color], i, false, color);

const star = (cx, cy, R, r) => Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI * i / 5 - Math.PI / 2, q = i % 2 ? r : R;
  return `${(cx + q * Math.cos(a)).toFixed(1)},${(cy + q * Math.sin(a)).toFixed(1)}`;
}).join(' ');
export const MARKS = {
  circle: '<circle r="20"/>', triangle: '<path d="M0-25L24 17H-24z"/>', square: '<rect x="-18" y="-18" width="36" height="36" rx="4"/>', diamond: '<path d="M0-25L25 0 0 25-25 0z"/>',
};
// Alpona: the white rice-paste floor pattern drawn at Bengali festivals, here used for each yard.
function alpona(cx, cy) {
  const ring = (n, d) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${360 / n * i})">${d}</g>`).join('');
  return `<g class="alpona" transform="translate(${cx} ${cy})">
    ${ring(8, '<path d="M0-50C-38-100-30-150 0-186 30-150 38-100 0-50z"/><path d="M0-78C-13-108-10-132 0-150 10-132 13-108 0-78z"/>')}
    ${ring(8, '<g transform="rotate(22.5)"><path d="M0-112C-20-140-16-172 0-194 16-172 20-140 0-112"/><circle class="dot" cy="-212" r="7"/></g>')}
    <circle r="40"/><circle r="22"/><circle class="dot" r="8"/></g>`;
}
function cell([r, c], info, cls, attr) {
  const x = c * 100, y = r * 100;
  if (!info.letter || info.pic) {
    const name = info.pic ? `${info.letter}, ${info.pic.word}` : num(info.n);
    const small = info.stop && info.pic ? `<polygon class="star" points="${star(x + 83, y + 19, 15, 7)}"/>` : info.stop ? `<polygon class="star" points="${star(x + 50, y + 54, 46, 23)}"/>` : '';
    return `<g class="cell ${info.pic ? 'pic' : 'digit'} ${cls}" ${attr} role="button" aria-label="${name}${info.stop ? ', শেখার স্টপ' : ''}"><rect x="${x}" y="${y}" width="100" height="100"/>`
      + (info.pic ? `<rect class="in" x="${x + 6}" y="${y + 6}" width="88" height="88" rx="12"/>${art(info.pic.id, `x="${x + 19}" y="${y + 36}" width="62" height="62"`)}${small}<text class="over" x="${x + 50}" y="${y + 35}">${pair(info.letter)}</text></g>`
        : `${small}<text class="big" x="${x + 50}" y="${y + 69}">${num(info.n)}</text></g>`);
  }
  const l = cellLabel(info.letter);
  const aria = `ঘর ${dual(info.n)}, অক্ষর ${l.main}${l.more ? ', ' + l.more : ''}${info.stop ? ', শেখার স্টপ' : ''}`;
  return `<g class="cell ${cls}" ${attr} role="button" aria-label="${aria}"><rect x="${x}" y="${y}" width="100" height="100"/>
    ${info.stop ? `<polygon class="star" points="${star(x + 50, y + 66, 35, 19)}"/>` : ''}
    <text class="num" x="${x + 50}" y="${y + 25}">${dual(info.n)}</text>
    <text class="let" x="${x + 50}" y="${y + (!l.more ? 72 : /^[\u0980-\u09ff]/.test(l.main) ? 67 : 63)}" data-max="${/^[\u0980-\u09ff]/.test(l.main) ? 38 : l.main.length < 4 ? 42 : 37}">${l.main}</text>${l.more ? `<text class="let more" x="${x + 50}" y="${y + 90}" data-max="27">${l.more}</text>` : ''}</g>`;
}

export class Board {
  constructor(host, { onCell, onToken }) {
    this.host = host; this.zoomed = false; this.el = {};
    host.innerHTML = '<div class="board-inner"></div>';
    this.inner = host.firstChild;
    const hit = e => {
      const t = e.target.closest('.token.can');
      if (t) return onToken(+t.dataset.t);
      const c = e.target.closest('.cell');
      if (c) onCell(c.dataset.h !== undefined ? homeInfo(+c.dataset.h, +c.dataset.i) : trackInfo(+c.dataset.i));
    };
    host.addEventListener('click', hit);
    host.addEventListener('pointerover', e => { if (e.pointerType === 'mouse' && e.target.closest('.cell')) hit({ target: e.target.closest('.cell') }); });
    host.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('.token.can')) { e.preventDefault(); hit(e); } });
  }
  draw(g) {
    const cells = TRACK_RC.map((rc, i) => cell(rc, trackInfo(i), (STARTS.includes(i) ? `start c-${COLORS[STARTS.indexOf(i)].key}` : STARS.includes(i) ? 'stop' : ''), `data-i="${i}"`)).join('')
      + HOME_RC.map((l, h) => l.map((rc, i) => cell(rc, homeInfo(h, i), `home c-${COLORS[h].key}`, `data-h="${h}" data-i="${i}"`)).join('')).join('');
    const yards = YARD_RC.map(([r, c], i) => {
      const x = c * 100, y = r * 100, p = g.players.find(q => q.color === i);
      return `<g class="yard c-${COLORS[i].key} ${p ? '' : 'empty'}" data-y="${i}"><rect x="${x + 4}" y="${y + 4}" width="592" height="592" rx="26"/>
        ${alpona(x + 300, y + 300)}
        <text class="yname" x="${x + 300}" y="${y + 58}">${p ? esc(p.name) : ''}</text><text class="ystat" x="${x + 300}" y="${y + 572}"></text>
        ${p ? p.tokens.map((_, t) => { const [a, b] = this.spot(i, t); return `<circle class="spot" cx="${a}" cy="${b}" r="50"/>`; }).join('') : ''}
        <rect class="glow" x="${x + 14}" y="${y + 14}" width="572" height="572" rx="20"/></g>`;
    }).join('');
    const goal = ['600,600 750,750 600,900', '600,600 750,750 900,600', '900,600 750,750 900,900', '600,900 750,750 900,900']
      .map((p, i) => `<polygon class="goal c-${COLORS[i].key}" points="${p}"/>`).join('');
    const toks = g.players.map((p, pi) => p.tokens.map((_, t) =>
      `<g class="token c-${COLORS[p.color].key}" data-p="${pi}" data-t="${t}" aria-label="${COLORS[p.color].name} গুটি ${bn(t + 1)}"><circle class="hit" r="58"/><g class="body"><ellipse class="shade" cy="8" rx="35" ry="33"/><circle class="pulse" r="40"/><circle class="disc" r="35"/><g class="mark">${MARKS[COLORS[p.color].mark]}</g><text y="10">${bn(t + 1)}</text></g></g>`).join('')).join('');
    this.inner.innerHTML = `<svg viewBox="-8 -8 1516 1516" aria-label="লুডু বোর্ড">${yards}${cells}${goal}<g class="tokens">${toks}</g></svg>`;
    this.el = {};
    this.inner.querySelectorAll('.token').forEach(e => { this.el[e.dataset.p + '-' + e.dataset.t] = e; });
    this.layer = this.inner.querySelector('.tokens');
    this.sync(g, true);
    this.fit();
    if (document.fonts) document.fonts.ready.then(() => this.fit());
  }
  /** Shrink each label until it really fits its cell. Runs again when the font changes. */
  fit() {
    const all = [...this.inner.querySelectorAll('.let')];
    all.forEach(t => { t.style.fontSize = t.dataset.max + 'px'; });
    const w = all.map(t => t.getComputedTextLength());
    all.forEach((t, i) => { if (w[i] > 88) t.style.fontSize = (t.dataset.max * 88 / w[i]).toFixed(1) + 'px'; });
  }
  spot(color, t) { const [r, c] = YARD_RC[color]; return [c * 100 + 300 + (t % 2 ? 115 : -115), r * 100 + 300 + (t > 1 ? 115 : -115)]; }
  xy(color, pos, t) {
    if (pos === YARD) return this.spot(color, t);
    if (pos === FINISH) { const [x, y] = GOAL[color], v = color % 2 === 0; const o = (t - 1.5) * 42; return v ? [x - 22 * (color ? -1 : 1), y + o] : [x + o, y - 22 * (color === 1 ? 1 : -1)]; }
    const [r, c] = pos <= LAST_TRACK ? TRACK_RC[globalIndex(color, pos)] : HOME_RC[color][pos - LAST_TRACK - 1];
    return [c * 100 + 50, r * 100 + 63];
  }
  place(pi, t, x, y, s = 1) { const e = this.el[pi + '-' + t]; e.style.transform = `translate(${x}px,${y}px) scale(${s})`; }
  /** Snap every token to the game state; tokens sharing a cell are fanned out. */
  sync(g) {
    const groups = {};
    g.players.forEach((p, pi) => p.tokens.forEach((pos, t) => {
      const [x, y] = this.xy(p.color, pos, t);
      if (pos === YARD) this.place(pi, t, x, y, 1.25);
      else if (pos === FINISH) this.place(pi, t, x, y, .55);
      else (groups[x + ',' + y] = groups[x + ',' + y] || []).push([pi, t, x, y]);
    }));
    Object.values(groups).forEach(a => {
      if (a.length === 1) return this.place(...a[0], 1);
      const per = a.length <= 4 ? 2 : a.length <= 9 ? 3 : 4, gap = 88 / per, rows = Math.ceil(a.length / per);
      a.forEach(([pi, t, x, y], i) => this.place(pi, t, x + (i % per - (per - 1) / 2) * gap, y + (Math.floor(i / per) - (rows - 1) / 2) * Math.min(gap, 68 / rows), [0, 0, .7, .46, .36][per]));
    });
    g.players.forEach(p => {
      const e = this.inner.querySelector(`[data-y="${p.color}"] .ystat`);
      e.textContent = `স্টপ ${bn(p.stops)}   পাকা ${bn(p.tokens.filter(t => t === FINISH).length)}/${bn(p.tokens.length)}`;
    });
  }
  turn(color) { this.inner.querySelectorAll('.yard').forEach(e => e.classList.toggle('on', +e.dataset.y === color)); }
  allow(pi, moves) {
    Object.values(this.el).forEach(e => { e.classList.remove('can'); e.removeAttribute('tabindex'); e.removeAttribute('role'); });
    moves.forEach(m => { const e = this.el[pi + '-' + m.token]; e.classList.add('can'); e.setAttribute('tabindex', '0'); e.setAttribute('role', 'button'); this.layer.appendChild(e); });
  }
  async animate(g, res, step, onStep) {
    const { player: pi, token: t } = res, color = g.players[pi].color, e = this.el[pi + '-' + t];
    this.layer.appendChild(e);
    e.style.transitionDuration = step + 'ms';
    for (let pos = res.from + 1; pos <= res.to; pos++) {
      const [x, y] = this.xy(color, pos, t);
      this.place(pi, t, x, y, 1.12); this.follow(x, y); onStep();
      await sleep(step + 25);
    }
    e.style.transitionDuration = '';
    this.sync(g);
  }
  setZoom(on, focus) { this.zoomed = on; this.host.classList.toggle('zoomed', on); if (on) { const [x, y] = focus || [750, 750]; this.follow(x, y, 'auto'); } }
  follow(x, y, behavior = 'smooth') {
    if (!this.zoomed) return;
    const k = this.inner.offsetWidth / 1516, h = this.host;
    h.scrollTo({ left: (x + 8) * k - h.clientWidth / 2, top: (y + 8) * k - h.clientHeight / 2, behavior });
  }
}
