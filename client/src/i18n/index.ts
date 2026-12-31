import { en, type Strings } from './en';

type StringKey = { [K in keyof Strings]: Strings[K] extends string ? K : never }[keyof Strings];

const table: Strings = en;

/** Look up a translated string and fill in {placeholders}. */
export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  return (table[key] as string).replace(/\{(\w+)\}/g, (_, v: string) => String(vars[v] ?? `{${v}}`));
}

export function tList(key: 'great'): readonly string[] {
  return table[key];
}
