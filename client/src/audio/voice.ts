import { voiceLang } from '../i18n';

/** Read-aloud using the browser's built-in voices. Little ones get everything spoken. */
let enabled = true;
const byLang = new Map<string, SpeechSynthesisVoice | null>();

const WISH: Record<string, string[]> = {
  en: ['Samantha', 'Google UK English Female', 'Google US English', 'Microsoft Aria', 'Karen', 'Moira'],
  hi: ['Google हिन्दी', 'Lekha', 'Microsoft Swara', 'Microsoft Kalpana'],
  es: ['Google español', 'Monica', 'Paulina', 'Microsoft Elvira'],
};

function voiceFor(lang: string): SpeechSynthesisVoice | null {
  if (byLang.has(lang)) return byLang.get(lang)!;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  const v = (WISH[lang] ?? []).map((n) => voices.find((x) => x.name.includes(n))).find(Boolean) ?? voices[0] ?? null;
  if (voices.length) byLang.set(lang, v);
  return v;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  speechSynthesis.onvoiceschanged = () => byLang.clear();
}

export function setVoiceEnabled(on: boolean): void {
  enabled = on;
  if (!on && 'speechSynthesis' in window) speechSynthesis.cancel();
}

export function speak(text: string, opts: { pitch?: number } = {}): void {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const lang = voiceLang();
  const u = new SpeechSynthesisUtterance(text.replace(/×/g, ' × ').replace(/(\d+)\/(\d+)/g, '$1 / $2').replace(/[→←↑↓]/g, (a) => ({ '→': ' right ', '←': ' left ', '↑': ' up ', '↓': ' down ' })[a]!));
  const v = voiceFor(lang);
  if (v) u.voice = v;
  u.lang = lang;
  u.rate = 0.95;
  u.pitch = opts.pitch ?? 1.1;
  speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) speechSynthesis.cancel();
}
