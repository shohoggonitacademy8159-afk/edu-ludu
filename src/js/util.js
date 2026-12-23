export const bn = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
export const dual = n => `${bn(n)} - ${n}`;
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const $ = (sel, root = document) => root.querySelector(sel);
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Fair die: rejection sampling removes modulo bias. */
export function rollDie() {
  const b = new Uint8Array(1);
  do crypto.getRandomValues(b); while (b[0] >= 252);
  return b[0] % 6 + 1;
}
export const COLORS = [
  { key: 'red', name: 'লাল', mark: 'circle' }, { key: 'green', name: 'সবুজ', mark: 'triangle' },
  { key: 'yellow', name: 'হলুদ', mark: 'square' }, { key: 'blue', name: 'নীল', mark: 'diamond' },
];
export const LEVELS = { n: 'প্লে–নার্সারি', o: 'শ্রেণি ১–২', a: 'শ্রেণি ৩–৫', b: 'শ্রেণি ৬–৮', c: 'শ্রেণি ৯–১২' };
export const SUBJECTS = { en: 'ইংরেজি', bn: 'বাংলা', ma: 'গণিত' };
const P = {
  back: 'M15 5l-7 7 7 7', book: 'M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.500 5-2 9-2V4c-4 0-7 .5-9 2zm0 0v14',
  zoom: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21M10.500 7.500v6M7.500 10.500h6', unzoom: 'M10.500 4a6.500 6.500 0 100 13 6.500 6.500 0 000-13zM15.500 15.500L21 21M7.500 10.500h6',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.500 9a4 4 0 010 6M19 6.500a8 8 0 010 11', mute: 'M4 9v6h4l5 4V5L8 9zM17 9.500l5 5M22 9.500l-5 5',
  gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', close: 'M6 6l12 12M18 6L6 18', list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
