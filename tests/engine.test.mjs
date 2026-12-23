import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from '../src/js/engine.js';
import { chooseMove } from '../src/js/ai.js';
const read = f => JSON.parse(fs.readFileSync(new URL('../src/data/' + f, import.meta.url)));
const game = (colors = [0, 2], tokens = 4) => E.createGame({ tokens, players: colors.map(color => ({ color, name: 'p' + color })) });
const put = (g, pi, t, pos) => { g.players[pi].tokens[t] = pos; };

test('only a 6 leaves the yard, and gives another roll', () => {
  const g = game();
  assert.deepEqual(E.roll(g, 3), { type: 'none', again: false });
  assert.equal(g.turn, 1);
  E.roll(g, 6); const r = E.applyMove(g, 0);
  assert.equal(r.to, 0); assert.ok(r.bonus && r.stop); assert.equal(g.turn, 1);
});
test('capture sends the token home and gives another roll', () => {
  const g = game(); put(g, 0, 0, 1); put(g, 1, 0, 31); // yellow 31 => global 5
  E.roll(g, 4); const r = E.applyMove(g, 0);
  assert.equal(r.captured.length, 1); assert.equal(g.players[1].tokens[0], E.YARD); assert.equal(g.turn, 0);
});
test('no capture on a star', () => {
  const g = game(); put(g, 0, 0, 4); put(g, 1, 0, 34); // global 8
  E.roll(g, 4); const r = E.applyMove(g, 0);
  assert.equal(r.captured.length, 0); assert.equal(g.players[1].tokens[0], 34); assert.ok(r.stop);
});
test('three sixes in a row lose the turn', () => {
  const g = game();
  E.roll(g, 6); E.applyMove(g, 0); E.roll(g, 6); E.applyMove(g, 0);
  assert.equal(E.roll(g, 6).type, 'forfeit'); assert.equal(g.turn, 1); assert.equal(g.sixes, 0);
});
test('exact roll is needed to finish', () => {
  const g = game(); put(g, 0, 0, 54);
  assert.equal(E.legalMoves(g, 3).length, 0); assert.equal(E.legalMoves(g, 2)[0].to, E.FINISH);
});
test('finishing one token gives another roll; finishing all ends a 2-player game', () => {
  const g = game([0, 2], 2); put(g, 0, 0, 55); put(g, 0, 1, 55);
  E.roll(g, 1); assert.ok(E.applyMove(g, 0).bonus); assert.equal(g.turn, 0);
  E.roll(g, 1); assert.ok(E.applyMove(g, 1).won); assert.equal(g.phase, 'over'); assert.deepEqual(g.ranking, [0, 1]);
});
test('3000 bot games all finish with a full ranking', () => {
  let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
  let smart = 0;
  for (let i = 0; i < 3000; i++) {
    const n = 2 + i % 3, g = game(n === 2 ? [0, 2] : n === 3 ? [0, 1, 3] : [0, 1, 2, 3], i % 2 ? 4 : 2);
    let turns = 0;
    while (g.phase !== 'over') {
      assert.ok(++turns < 6000);
      if (E.roll(g, 1 + Math.floor(rnd() * 6)).type === 'move') E.applyMove(g, chooseMove(g, g.turn === 0 ? 'smart' : 'easy', rnd));
      g.players.forEach(p => p.tokens.forEach(t => assert.ok(t >= -1 && t <= 56)));
    }
    assert.equal(new Set(g.ranking).size, n);
    if (n === 2 && g.ranking[0] === 0) smart++;
  }
  assert.ok(smart > 550, `smart bot won ${smart}/1000`);
});
test('learning data is complete', () => {
  const L = read('letters.json'), S = read('stops.json');
  assert.equal(L.track.length, 52);
  for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') assert.ok(L.track.includes(c));
  [...L.track, ...L.home.flat()].forEach(k => { assert.ok(L.letters[k].sounds.length, k); L.letters[k].sounds.forEach(s => assert.ok(s.bn && s.word && s.say && s.mean, k)); });
  const B = read('bangla.json');
  assert.equal(new Set(B.track).size, 52);
  [...B.track, ...B.home.flat()].forEach(k => { const e = B.letters[k]; assert.ok(e && e.name && e.rule && e.sounds[0].word && e.sounds[0].bn, k); });
  Object.entries(L.letters).forEach(([k, e]) => e.sounds.forEach(s => assert.ok(s.ipa || s.bn === 'নীরব', k)));
  const P = read('pictures.json'), N = read('numbers.json');
  B.track.forEach(k => assert.ok(P.art[P.bn[k].id] && P.bn[k].word.includes(k), k));
  Object.entries(P.en).forEach(([k, a]) => a.forEach(p => assert.ok(P.art[p.id] && p.word.toUpperCase().includes(k), k)));
  assert.ok(N.bn.length === 52 && N.en.length === 52);
  assert.equal(new Set(S.map(c => c.id)).size, S.length);
  for (const c of S) { assert.ok(c.title && c.text && c.why && c.question); assert.equal(new Set(c.options).size, c.options.length); assert.ok(c.options[c.answer] !== undefined); }
  for (const l of 'noabc') for (const s of ['en', 'bn', 'ma']) assert.ok(S.filter(c => c.level === l && c.subject === s).length >= 5);
});
