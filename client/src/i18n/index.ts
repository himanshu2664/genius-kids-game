import { en, type Key } from './en';

export type Lang = 'en' | 'hi' | 'es';
export const LANGS: { id: Lang; label: string; voice: string }[] = [
  { id: 'en', label: 'English', voice: 'en' },
  { id: 'hi', label: 'हिन्दी', voice: 'hi' },
  { id: 'es', label: 'Español', voice: 'es' },
];

let lang: Lang = 'en';
let table: Record<Key, string> = en;
const loaded: Partial<Record<Lang, Record<Key, string>>> = { en };

/** Loads a language's strings (other languages are split out so English players download less). */
export async function setLang(next: Lang): Promise<void> {
  if (!loaded[next]) {
    loaded[next] = next === 'hi' ? (await import('./hi')).hi : next === 'es' ? (await import('./es')).es : en;
  }
  lang = next;
  table = loaded[next]!;
  document.documentElement.lang = next;
}

export function getLang(): Lang {
  return lang;
}

export function voiceLang(): string {
  return LANGS.find((l) => l.id === lang)!.voice;
}

/** Look up a translated string and fill in {placeholders}. */
export function t(key: Key, vars: Record<string, string | number> = {}): string {
  const s = table[key] ?? en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, v: string) => String(vars[v] ?? `{${v}}`));
}

/** Strings that hold a list use "|" between the items. */
export function tList(key: Key): string[] {
  return t(key).split('|');
}

export type { Key };
