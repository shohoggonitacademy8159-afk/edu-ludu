// Pure Ludo rules. No DOM, no storage, no randomness: the die value is passed in.
// Token position: -1 yard, 0..50 shared track, 51..55 home path, 56 finished.
export const YARD = -1, LAST_TRACK = 50, FINISH = 56, TRACK = 52;
export const STARTS = [0, 13, 26, 39];           // red, green, yellow, blue
export const STARS = [8, 21, 34, 47];
export const SAFE = new Set([...STARTS, ...STARS]);

export const globalIndex = (color, pos) =>
  pos >= 0 && pos <= LAST_TRACK ? (STARTS[color] + pos) % TRACK : null;

export function createGame({ players, tokens = 4 }) {
  if (players.length < 2) throw new Error('need at least 2 players');
  return {
    v: 1, turn: 0, phase: 'roll', die: null, sixes: 0, ranking: [], moves: 0, log: [],
    players: [...players].sort((a, b) => a.color - b.color).map(p => ({
      ...p, tokens: Array(tokens).fill(YARD),
      captures: 0, stops: 0, answered: 0, correct: 0, letters: [],
    })),
  };
}

export const isDone = p => p.tokens.every(t => t === FINISH);
export const current = g => g.players[g.turn];

export function legalMoves(g, die = g.die) {
  const out = [];
  current(g).tokens.forEach((pos, token) => {
    if (pos === YARD) { if (die === 6) out.push({ token, from: pos, to: 0 }); }
    else if (pos + die <= FINISH) out.push({ token, from: pos, to: pos + die });
  });
  return out;
}

function pass(g) {
  g.sixes = 0; g.die = null; g.phase = 'roll';
  do { g.turn = (g.turn + 1) % g.players.length; } while (isDone(current(g)));
}
function again(g) { g.die = null; g.phase = 'roll'; }

/** Returns {type:'move'|'none'|'forfeit', again}. */
export function roll(g, die) {
  if (g.phase !== 'roll') throw new Error('not in roll phase');
  g.die = die;
  if (die === 6) {
    if (++g.sixes === 3) { pass(g); return { type: 'forfeit', again: false }; }
  } else g.sixes = 0;
  if (legalMoves(g).length) { g.phase = 'move'; return { type: 'move' }; }
  if (die === 6) { again(g); return { type: 'none', again: true }; }
  pass(g);
  return { type: 'none', again: false };
}

/** Opponent tokens that landing on `to` would send home. */
export function capturesAt(g, pi, to) {
  const cell = globalIndex(g.players[pi].color, to);
  if (cell === null || SAFE.has(cell)) return [];
  const hit = [];
  g.players.forEach((p, i) => i !== pi && p.tokens.forEach((pos, token) => {
    if (globalIndex(p.color, pos) === cell) hit.push({ player: i, token, from: pos });
  }));
  return hit;
}

export function applyMove(g, token) {
  const move = g.phase === 'move' && legalMoves(g).find(m => m.token === token);
  if (!move) throw new Error('illegal move');
  const pi = g.turn, p = g.players[pi], die = g.die;
  const captured = capturesAt(g, pi, move.to);
  p.tokens[token] = move.to;
  captured.forEach(c => { g.players[c.player].tokens[c.token] = YARD; });
  p.captures += captured.length;
  g.moves++;
  const cell = globalIndex(p.color, move.to);
  const finished = move.to === FINISH, won = isDone(p);
  if (won) g.ranking.push(pi);
  const bonus = !won && (die === 6 || captured.length > 0 || finished);
  const left = g.players.filter(q => !isDone(q)).length;
  if (left <= 1) {
    g.players.forEach((q, i) => { if (!isDone(q)) g.ranking.push(i); });
    g.phase = 'over'; g.die = null;
  } else if (bonus) again(g);
  else pass(g);
  return { ...move, player: pi, die, captured, cell, finished, won, bonus, stop: cell !== null && SAFE.has(cell) };
}
