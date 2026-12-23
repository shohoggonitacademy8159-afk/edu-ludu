// Every board the player can choose: letters, letters with pictures, or numbers.
import english from '../data/letters.json';
import bangla from '../data/bangla.json';
import pictures from '../data/pictures.json';
import numbers from '../data/numbers.json';
import { bn, dual } from './util.js';
import { settings } from './store.js';

const AZ = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const BOARDS = {
  both: { track: english.track, home: english.home },
  en: { track: [...AZ, ...AZ], home: [[...'AEIOU'], [...'CGSTX'], [...'BDPQR'], [...'MNVWY']] },
  bn: { track: bangla.track, home: bangla.home },
  bnpic: { track: bangla.track, home: bangla.home, pic: k => pictures.bn[k], digits: 'bn' },
  // A–Z goes round twice; the second round shows a second picture
  enpic: { track: [...AZ, ...AZ], home: [[...'AEIOU'], [...'CGSTX'], [...'BDPQR'], [...'MNVWY']], pic: (k, i) => pictures.en[k][i < 26 ? 0 : 1], digits: 'en' },
  bnnum: { digits: 'bn' }, ennum: { digits: 'en' },
};
export const SETS = { both: 'দুই ভাষা (Ff-ফ)', en: 'শুধু ইংরেজি (Ff)', bn: 'শুধু বাংলা (ক)', bnpic: 'বাংলা বর্ণ ও ছবি', enpic: 'ইংরেজি বর্ণ ও ছবি', bnnum: 'শুধু বাংলা সংখ্যা', ennum: 'শুধু ইংরেজি সংখ্যা' };
export const SILENT = 'নীরব';
export const board = () => BOARDS[settings.set] || BOARDS.both;
/** Numerals follow the board: both scripts, or only the chosen one. */
export const num = n => ({ bn: bn(n), en: String(n) })[board().digits] || dual(n);
export const numberWord = n => numbers[board().digits][n - 1];
export const ART = pictures.art;
export const art = (id, attr = '') => `<svg class="art" viewBox="0 0 32 32" ${attr} aria-hidden="true"><use href="#art-${id}"/></svg>`;
export const isBangla = k => k in bangla.letters;
export const entry = k => english.letters[k] || bangla.letters[k];
export const ENGLISH = Object.keys(english.letters), BANGLA = Object.keys(bangla.letters);

/** ং and ঃ sit on a no-break space so no dotted circle is drawn. ঁ keeps the circle, which shows it goes above a letter. */
export const show = k => /^[ংঃ]$/.test(k) ? '\u00a0' + k : k;
/** F -> "Ff". Combinations stay small ("ch"), so EE never looks like E. */
export const pair = k => isBangla(k) ? show(k) : k.length === 1 ? k + k.toLowerCase() : k.toLowerCase();
export const ipa = s => s.ipa ? `/${s.ipa}/` : '';
/** The one sound taught first, used on the English-only board. */
export const phonic = k => { const e = entry(k); return `/${e.phonic || e.sounds[0].ipa}/`; };

/** Two lines for a board cell, e.g. "Ff-ফ" + other sounds, "Ff" + "/f/", or "ক" + "ko /k/". */
export function cellLabel(k) {
  const s = entry(k).sounds;
  if (isBangla(k)) return { main: show(k), more: `${s[0].bn} ${ipa(s[0])}`.trim() };
  if (settings.set === 'en') return { main: pair(k), more: phonic(k) };
  const [first, ...rest] = s.map(x => x.bn).filter(x => x !== SILENT);
  return { main: `${pair(k)}-${first}`, more: rest.join(', ') };
}
/** Short name for buttons and the move log. */
export const tag = k => !k ? '' : isBangla(k) || /^en/.test(settings.set) ? pair(k) : `${pair(k)}-${entry(k).sounds[0].bn}`;
export const lang = k => isBangla(k) ? 'bn' : 'en';
/** A lone consonant is unclear when spoken, so example words follow the letter name. */
export const sayText = k => [k.length === 1 ? k : '', ...entry(k).sounds.map(s => s.word)].filter(Boolean).join(isBangla(k) ? '। ' : '. ');
