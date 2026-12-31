/** Read-aloud using the browser's built-in voices. Little ones get everything spoken. */
let enabled = true;
let preferred: SpeechSynthesisVoice | null = null;

function pickVoice(): void {
  if (!('speechSynthesis' in window)) return;
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  const wishList = ['Samantha', 'Google UK English Female', 'Google US English', 'Microsoft Aria', 'Karen', 'Moira'];
  preferred = wishList.map((n) => voices.find((v) => v.name.includes(n))).find(Boolean) ?? voices[0] ?? null;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.onvoiceschanged = pickVoice;
}

export function setVoiceEnabled(on: boolean): void {
  enabled = on;
  if (!on && 'speechSynthesis' in window) speechSynthesis.cancel();
}

export function speak(text: string, opts: { pitch?: number } = {}): void {
  if (!enabled || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/×/g, ' times ').replace(/(\d+)\/(\d+)/g, '$1 over $2'));
  if (preferred) u.voice = preferred;
  u.rate = 0.95;
  u.pitch = opts.pitch ?? 1.1;
  speechSynthesis.speak(u);
}

export function stopSpeaking(): void {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
