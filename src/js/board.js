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
// Each team's token has its own outline as well as its own colour. `at` is the baseline of its number.
export const SHAPES = {
  circle: { d: 'M-35 0a35 35 0 1 0 70 0a35 35 0 1 0-70 0z', at: 13 },
  triangle: { d: 'M0-43L42 31H-42z', at: 21 },
  square: { d: 'M-31-31h62v62h-62z', at: 13 },
  diamond: { d: 'M0-45L45 0 0 45-45 0z', at: 13 },
};
// Alpona: the white rice-paste floor pattern drawn at Bengali festivals, here used for each yard.
function alpona(cx, cy) {
  const ring = (n, d) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${360 / n * i})">${d}</g>`).join('');
  return `<g class="alpona" transform="translate(${cx} ${cy})">
    ${ring(8, '<path d="M0-50C-38-100-30-150 0-186 30-150 38-100 0-50z"/><path d="M0-78C-13-108-10-132 0-150 10-132 13-108 0-78z"/>')}
    ${ring(8, '<g transform="rotate(22.5)"><path d="M0-112C-20-140-16-172 0-194 16-172 20-140 0-112"/><circle class="dot" cy="-212" r="7"/></g>')}
    <circle r="40"/><circle r="22"/><circle class="dot" r="8"/></g>`;
}
// Cells are 100 units wide and H units tall. On a phone held upright H grows until the board fills the screen.
let H = 100;
const grow = (base, rate) => base + (H - 100) * rate;
const bangla = t => /^[\u0980-\u09ff\u00a0]/.test(t);
function cell([r, c], info, cls, attr) {
  const x = c * 100, y = r * H, box = `<rect x="${x}" y="${y}" width="100" height="${H}"/>`, tall = H >= 125;
  const text = (kind, at, max, t) => `<text class="${kind}" x="${x + 50}" y="${y + at}" data-max="${max}">${t}</text>`;
  if (!info.letter || info.pic) {
    const name = info.pic ? `${info.letter}, ${info.pic.word}` : num(info.n);
    const open = `<g class="cell ${info.pic ? 'pic' : 'digit'} ${cls}" ${attr} role="button" aria-label="${name}${info.stop ? ', শেখার স্টপ' : ''}">${box}`;
    if (!info.pic) return `${open}${info.stop ? `<polygon class="star" points="${star(x + 50, y + H / 2 + 4, 47, 23)}"/>` : ''}${text('big', H / 2 + grow(19, .06), Math.min(74, grow(54, .3)), num(info.n))}</g>`;
    const L = Math.min(66, H * .38), P = Math.min(90, H - L), top = (H - L - P) / 2;   // letter band, then picture
    return `${open}<rect class="in" x="${x + 5}" y="${y + 5}" width="90" height="${H - 10}" rx="12"/>${art(info.pic.id, `x="${x + 50 - P / 2}" y="${y + top + L - 2}" width="${P}" height="${P}"`)}`
      + (info.stop ? `<polygon class="star" points="${tall ? star(x + 82, y + H - 18, 17, 8) : star(x + 83, y + 19, 15, 7)}"/>` : '') + text('over', top + L - 4, L, pair(info.letter)) + '</g>';
  }
  const l = cellLabel(info.letter), own = bangla(l.main);
  const aria = `ঘর ${dual(info.n)}, অক্ষর ${l.main}${l.more ? ', ' + l.more : ''}${info.stop ? ', শেখার স্টপ' : ''}`;
  return `<g class="cell ${cls}" ${attr} role="button" aria-label="${aria}">${box}
    ${info.stop ? `<polygon class="star" points="${star(x + 50, y + grow(66, .5), Math.min(46, grow(35, .2)), Math.min(25, grow(19, .1)))}"/>` : ''}
    ${text('num', tall ? 31 : 25, tall ? 30 : 27, dual(info.n))}
    ${text('let', l.more ? grow(own ? 67 : 63, .46) : grow(72, .5), Math.min(74, grow(own ? 38 : l.main.length < 4 ? 42 : 37, .42)), l.main)}${l.more ? text('let more', grow(90, .72), Math.min(40, grow(27, .16)), l.more) : ''}</g>`;
}

export class Board {
  constructor(host, { onCell, onToken }) {
    this.host = host; this.zoomed = false; this.el = {}; this.on = null; this.can = null;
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
  /** Cell height that makes the board fill its box: square in landscape, taller on an upright phone. */
  height() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h || w === h || !matchMedia('(max-aspect-ratio: 1/1)').matches) return 100;
    return Math.round(Math.max(100, Math.min(225, (1516 * h / w - 16) / 15)));
  }
  resize(g) { if (this.height() !== H) this.draw(g); }
  draw(g) {
    H = this.height();
    const cells = TRACK_RC.map((rc, i) => cell(rc, trackInfo(i), (STARTS.includes(i) ? `start c-${COLORS[STARTS.indexOf(i)].key}` : STARS.includes(i) ? 'stop' : ''), `data-i="${i}"`)).join('')
      + HOME_RC.map((l, h) => l.map((rc, i) => cell(rc, homeInfo(h, i), `home c-${COLORS[h].key}`, `data-h="${h}" data-i="${i}"`)).join('')).join('');
    const yards = YARD_RC.map(([r, c], i) => {
      const x = c * 100, y = r * H, YH = 6 * H, tall = H >= 125, p = g.players.find(q => q.color === i);
      return `<g class="yard c-${COLORS[i].key} ${p ? '' : 'empty'}" data-y="${i}"><rect x="${x + 4}" y="${y + 4}" width="592" height="${YH - 8}" rx="26"/>
        ${alpona(x + 300, y + YH / 2)}
        <text class="yname" x="${x + 300}" y="${y + (tall ? 80 : 58)}" style="font-size:${tall ? 60 : 44}px">${p ? esc(p.name) : ''}</text><text class="ystat" x="${x + 300}" y="${y + YH - (tall ? 40 : 28)}" style="font-size:${tall ? 46 : 34}px"></text>
        ${p ? p.tokens.map((_, t) => { const [a, b] = this.spot(i, t); return `<circle class="spot" cx="${a}" cy="${b}" r="${tall ? 74 : 55}"/>`; }).join('') : ''}
        <rect class="glow" x="${x + 14}" y="${y + 14}" width="572" height="${YH - 28}" rx="20"/></g>`;
    }).join('');
    const T = 6 * H, M = 7.5 * H, B = 9 * H;
    const goal = [`600,${T} 750,${M} 600,${B}`, `600,${T} 750,${M} 900,${T}`, `900,${T} 750,${M} 900,${B}`, `600,${B} 750,${M} 900,${B}`]
      .map((p, i) => `<polygon class="goal c-${COLORS[i].key}" points="${p}"/>`).join('');
    const shape = p => SHAPES[COLORS[p.color].mark];
    const toks = g.players.map((p, pi) => p.tokens.map((_, t) =>
      `<g class="token c-${COLORS[p.color].key}" data-p="${pi}" data-t="${t}" aria-label="${COLORS[p.color].name} গুটি ${bn(t + 1)}"><circle class="hit" r="58"/><g class="body"><path class="shade" transform="translate(0 7)" d="${shape(p).d}"/><path class="pulse" d="${shape(p).d}"/><path class="edge out" d="${shape(p).d}"/><path class="edge" d="${shape(p).d}"/><path class="disc" d="${shape(p).d}"/><text y="${shape(p).at}">${bn(t + 1)}</text></g></g>`).join('')).join('');
    this.inner.innerHTML = `<svg viewBox="-8 -8 1516 ${15 * H + 16}" aria-label="লুডু বোর্ড">${yards}${cells}${goal}<g class="tokens">${toks}</g></svg>`;
    this.el = {};
    this.inner.querySelectorAll('.token').forEach(e => { this.el[e.dataset.p + '-' + e.dataset.t] = e; });
    this.layer = this.inner.querySelector('.tokens');
    this.sync(g);
    if (this.on !== null) this.turn(this.on);
    if (this.can) this.allow(...this.can);
    this.fit();
    if (document.fonts) document.fonts.ready.then(() => this.fit());
  }
  /** Shrink each label until it really fits its cell. Runs again when the font changes. */
  fit() {
    const all = [...this.inner.querySelectorAll('[data-max]')];
    all.forEach(t => { t.style.fontSize = t.dataset.max + 'px'; });
    const w = all.map(t => t.getComputedTextLength());
    all.forEach((t, i) => { const most = t.classList.contains('big') ? 82 : 91; if (w[i] > most) t.style.fontSize = (t.dataset.max * most / w[i]).toFixed(1) + 'px'; });
  }
  spot(color, t) { const [r, c] = YARD_RC[color]; const d = H >= 125 ? 135 : 115; return [c * 100 + 300 + (t % 2 ? d : -d), (r + 3) * H + (t > 1 ? d : -d) * (H >= 125 ? 1.25 : 1)]; }
  xy(color, pos, t) {
    if (pos === YARD) return this.spot(color, t);
    if (pos === FINISH) { const x = [655, 750, 845, 750][color], y = [7.5, 6, 7.5, 9][color] * H + [0, 1, 0, -1][color] * (H >= 125 ? 70 : 55), v = color % 2 === 0; const o = (t - 1.5) * (H >= 125 ? 58 : 42); return v ? [x - 22 * (color ? -1 : 1), y + o] : [x + o, y - 22 * (color === 1 ? 1 : -1)]; }
    const [r, c] = pos <= LAST_TRACK ? TRACK_RC[globalIndex(color, pos)] : HOME_RC[color][pos - LAST_TRACK - 1];
    return [c * 100 + 50, r * H + grow(63, .76)];
  }
  place(pi, t, x, y, s = 1) { const e = this.el[pi + '-' + t]; e.style.transform = `translate(${x}px,${y}px) scale(${s})`; }
  /** Snap every token to the game state; tokens sharing a cell are fanned out. */
  sync(g) {
    const groups = {};
    g.players.forEach((p, pi) => p.tokens.forEach((pos, t) => {
      const [x, y] = this.xy(p.color, pos, t);
      if (pos === YARD) this.place(pi, t, x, y, H >= 125 ? 1.65 : 1.25);
      else if (pos === FINISH) this.place(pi, t, x, y, H >= 125 ? .85 : .55);
      else (groups[x + ',' + y] = groups[x + ',' + y] || []).push([pi, t, x, y]);
    }));
    // Fade the picture and tint the cell under a token, so the token is what the eye finds first.
    this.inner.querySelectorAll('.cell.occ').forEach(e => e.classList.remove('occ'));
    g.players.forEach(p => p.tokens.forEach(pos => {
      const i = globalIndex(p.color, pos), h = pos - LAST_TRACK - 1;
      const e = i !== null ? this.inner.querySelector(`.cell[data-i="${i}"]:not([data-h])`) : h >= 0 && h < 5 ? this.inner.querySelector(`.cell[data-h="${p.color}"][data-i="${h}"]`) : null;
      if (e) e.classList.add('occ');
    }));
    Object.values(groups).forEach(a => {
      if (a.length === 1) return this.place(...a[0], H >= 125 ? 1.36 : 1.14);
      if (a.length === 2 && H >= 125) return a.forEach(([pi, t, x, y], i) => this.place(pi, t, x, y - grow(63, .76) + H * (i ? .74 : .27), 1.04));
      const per = a.length <= 4 ? 2 : a.length <= 9 ? 3 : 4, gap = 88 / per, rows = Math.ceil(a.length / per);
      a.forEach(([pi, t, x, y], i) => this.place(pi, t, x + (i % per - (per - 1) / 2) * gap, y + (Math.floor(i / per) - (rows - 1) / 2) * Math.min(gap * 1.2, (H - 32) / rows), [0, 0, .62, .42, .32][per] * (H >= 125 ? 1.1 : 1)));
    });
    g.players.forEach(p => {
      const e = this.inner.querySelector(`[data-y="${p.color}"] .ystat`);
      e.textContent = `স্টপ ${bn(p.stops)}   পাকা ${bn(p.tokens.filter(t => t === FINISH).length)}/${bn(p.tokens.length)}`;
    });
  }
  turn(color) { this.on = color; this.inner.querySelectorAll('.yard').forEach(e => e.classList.toggle('on', +e.dataset.y === color)); }
  allow(pi, moves) {
    this.can = moves.length ? [pi, moves] : null;
    Object.values(this.el).forEach(e => { e.classList.remove('can'); e.removeAttribute('tabindex'); e.removeAttribute('role'); });
    moves.forEach(m => { const e = this.el[pi + '-' + m.token]; e.classList.add('can'); e.setAttribute('tabindex', '0'); e.setAttribute('role', 'button'); this.layer.appendChild(e); });
  }
  async animate(g, res, step, onStep) {
    const { player: pi, token: t } = res, color = g.players[pi].color, e = this.el[pi + '-' + t];
    this.layer.appendChild(e);
    e.style.transitionDuration = step + 'ms';
    for (let pos = res.from + 1; pos <= res.to; pos++) {
      const [x, y] = this.xy(color, pos, t);
      this.place(pi, t, x, y, H >= 125 ? 1.5 : 1.25); this.follow(x, y); onStep();
      await sleep(step + 25);
    }
    e.style.transitionDuration = '';
    this.sync(g);
  }
  setZoom(on, focus) { this.zoomed = on; this.host.classList.toggle('zoomed', on); if (on) { const [x, y] = focus || [750, 7.5 * H]; this.follow(x, y, 'auto'); } }
  follow(x, y, behavior = 'smooth') {
    if (!this.zoomed) return;
    const k = this.inner.offsetWidth / 1516, h = this.host;
    h.scrollTo({ left: (x + 8) * k - h.clientWidth / 2, top: (y + 8) * k - h.clientHeight / 2, behavior });
  }
}
