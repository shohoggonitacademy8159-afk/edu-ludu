// Offline pronunciation. Order: native Android engine (APK), then on-device browser voices.
// Network voices are never used, so nothing leaves the device.
const synth = window.speechSynthesis;
const native = () => window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()
  && window.Capacitor.Plugins && window.Capacitor.Plugins.TextToSpeech;
const PREFER = { en: ['en-GB', 'en-US'], bn: ['bn-BD', 'bn-IN'] };
const voice = { en: null, bn: null };
export const canSpeak = lang => !!(native() || voice[lang]);
function pick() {
  const all = synth ? synth.getVoices().filter(v => v.localService) : [];
  for (const l of ['en', 'bn']) {
    const mine = all.filter(v => v.lang.toLowerCase().startsWith(l));
    voice[l] = PREFER[l].map(p => mine.find(v => v.lang.replace('_', '-') === p)).find(Boolean) || mine[0] || null;
    document.documentElement.classList.toggle('no-' + l, !canSpeak(l));   // hides buttons that would stay silent
  }
}
export function initSpeech() { pick(); if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', pick); }
export function speak(text, lang = 'en') {
  const n = native();
  if (n) {
    const [first, second] = lang === 'bn' ? PREFER.bn : ['en-US', 'en-GB'], go = l => n.speak({ text, lang: l, rate: .8 });
    Promise.resolve(n.stop()).catch(() => {}).then(() => go(first)).catch(() => go(second)).catch(() => {});
    return;
  }
  const v = voice[lang];
  if (!v) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = v; u.lang = v.lang; u.rate = .8; synth.speak(u);
}
