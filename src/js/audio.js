// All sounds are synthesised with Web Audio, so there are no audio files to load.
import { settings } from './store.js';
let ctx;
export function unlock() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = ctx || new AC(); if (ctx.state === 'suspended') ctx.resume(); } catch { /* no audio device */ }
}
function tone(freq, at, dur, type = 'sine', vol = .16, slide) {
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .02);
}
function knock(at, vol = .3) {
  const n = Math.floor(ctx.sampleRate * .045), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 900; g.gain.value = vol;
  s.connect(f).connect(g).connect(ctx.destination); s.start(ctx.currentTime + at);
}
const FX = {
  roll: () => [0, .08, .15, .24, .35, .48].forEach((t, i) => knock(t, .55 - i * .06)),
  step: () => tone(520, 0, .06, 'triangle', .12),
  leave: () => { tone(392, 0, .1, 'triangle'); tone(587, .09, .16, 'triangle'); },
  capture: () => tone(640, 0, .4, 'sawtooth', .1, 110),
  stop: () => { tone(784, 0, .5, 'sine', .12); tone(1175, .1, .6, 'sine', .09); },
  right: () => { tone(659, 0, .12); tone(880, .11, .22); },
  wrong: () => tone(220, 0, .25, 'triangle', .14, 165),
  home: () => [523, 659, 784].forEach((f, i) => tone(f, i * .09, .2, 'triangle')),
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * .13, .28, 'triangle', .17)),
};
export function play(name) { if (settings.sound && ctx && ctx.state === 'running') { try { FX[name](); } catch { /* ignore */ } } }
