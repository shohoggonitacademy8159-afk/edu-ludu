// Persistence behind three calls (get, set, remove). To move to SQLite, replace only this file.
const PREFIX = 'eduludo.v1.';
const memory = {};                                   // used when storage is blocked or full
export const store = {
  get(key, fallback) {
    try { const raw = localStorage.getItem(PREFIX + key); if (raw !== null) return JSON.parse(raw); } catch { /* fall through */ }
    return key in memory ? memory[key] : fallback;
  },
  set(key, value) { memory[key] = value; try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* memory only */ } },
  remove(key) { delete memory[key]; try { localStorage.removeItem(PREFIX + key); } catch { /* ignore */ } },
};

export const settings = {
  sound: true, question: true, cards: 'full', subjects: ['en', 'bn', 'ma'], autoMove: true,
  speed: 'normal', full: true, autoUpdate: true, cells: 'both', set: 'both', font: 'noto', text: 'normal', ...store.get('settings', {}),
};
export const saveSettings = () => store.set('settings', settings);

// Progress is kept per player name, so siblings sharing a phone have separate records.
const progress = store.get('progress', {});
export const allProgress = () => progress;
export function progressOf(name) {
  if (!Object.prototype.hasOwnProperty.call(progress, name)) progress[name] = { games: 0, wins: 0, stops: 0, answered: 0, correct: 0, letters: [], seen: {} };
  return progress[name];
}
export const saveProgress = () => store.set('progress', progress);
export function clearProgress() { Object.keys(progress).forEach(k => delete progress[k]); store.remove('progress'); }
