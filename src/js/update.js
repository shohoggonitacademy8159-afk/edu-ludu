// Automatic updates, Android app only. The browser file has no feed address and never connects.
//
// When the app opens with internet it reads one small file from this project's GitHub "live" branch.
// A newer build is downloaded quietly, checked against its SHA-256, and used the next time the app
// opens. If a new build fails to start, the updater goes back to the last good one by itself.
// Without internet nothing happens and the game works as usual.
import { store, settings } from './store.js';

export const BUILD = __BUILD__;                     // 0 in the browser file
const FEED = __FEED__;                              // '' in the browser file
export const APK = __APK__;
const HOUR = 36e5;
const cap = window.Capacitor;
const updater = FEED && cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.CapacitorUpdater;
export const isApp = !!updater;

const load = () => store.get('update', {});
const save = s => store.set('update', s);
const valid = u => u && Number.isInteger(u.build) && Number.isInteger(u.native)
  && typeof u.url === 'string' && u.url.startsWith(FEED) && /^[0-9a-f]{64}$/.test(u.checksum);

let busy = false;
/** idle(): true when a reload would interrupt nobody. onBig(): a new APK is needed. */
async function check(idle, onBig) {
  if (busy) return;
  busy = true;
  try {
    let s = load();
    if (s.tried > BUILD) { s.bad = s.tried; }       // that build did not start; never fetch it again
    s.tried = 0; save(s);

    const installed = parseInt(String((await updater.current()).native), 10) || 1;
    if (s.big > installed) onBig();

    if (s.ready && s.ready.build > BUILD && s.ready.build !== s.bad && idle()) {
      const next = s.ready;
      s.ready = null; s.tried = next.build; save(s);
      try { await updater.set({ id: next.id }); return; }  // the page reloads into the new build
      catch { s.tried = 0; s.last = 0; save(s); }
    }
    if (!settings.autoUpdate || Date.now() - (s.last || 0) < HOUR || (s.ready && s.ready.build > BUILD)) return;

    const res = await fetch(FEED + 'update.json', { cache: 'no-store' });
    const u = res.ok ? await res.json() : null;
    if (!valid(u)) return;
    s = load(); s.last = Date.now(); save(s);
    if (u.native > installed) { s.big = u.native; save(s); onBig(); return; }
    if (u.build <= BUILD || u.build === s.bad) return;
    const b = await updater.download({ url: u.url, version: `${u.native}.0.${u.build}`, checksum: u.checksum });
    s = load(); s.ready = { id: b.id, build: u.build }; save(s);
  } catch { /* offline or interrupted: try again next time */ } finally { busy = false; }
}

/** Call once the first screen is on show: that is what marks this build as good. */
export function startUpdates(idle, onBig) {
  if (!updater) return;
  console.log('Educational Ludo build ' + BUILD);
  Promise.resolve(updater.notifyAppReady({})).catch(() => {}).then(() => check(idle, onBig));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(idle, onBig); });
}
