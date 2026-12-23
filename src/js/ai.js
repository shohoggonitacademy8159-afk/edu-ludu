// Offline bots. "easy" picks at random; "smart" scores each legal move.
import { legalMoves, capturesAt, globalIndex, SAFE, FINISH, LAST_TRACK, TRACK, current } from './engine.js';

/** How many opponent tokens could hit this position with one roll. */
export function danger(g, pi, pos) {
  const cell = globalIndex(g.players[pi].color, pos);
  if (cell === null || SAFE.has(cell)) return 0;
  let n = 0;
  g.players.forEach((p, i) => i !== pi && p.tokens.forEach(t => {
    const c = globalIndex(p.color, t);
    if (c === null) return;
    const gap = (cell - c + TRACK) % TRACK;
    if (gap >= 1 && gap <= 6 && t + gap <= LAST_TRACK) n++;
  }));
  return n;
}

export function chooseMove(g, kind, rnd = Math.random) {
  const moves = legalMoves(g), pi = g.turn;
  if (kind === 'easy') return moves[Math.floor(rnd() * moves.length)].token;
  const score = m => {
    let s = m.to * 0.5 + rnd();
    capturesAt(g, pi, m.to).forEach(c => { s += 50 + c.from; });
    if (m.to === FINISH) s += 45;
    if (m.from < 0) s += 35;
    if (m.from <= LAST_TRACK && m.to > LAST_TRACK && m.to < FINISH) s += 25;
    const cell = globalIndex(current(g).color, m.to);
    if (cell !== null && SAFE.has(cell)) s += 20;
    return s + 18 * danger(g, pi, m.from) - 18 * danger(g, pi, m.to);
  };
  return moves.map(m => [score(m), m.token]).sort((a, b) => b[0] - a[0])[0][1];
}
