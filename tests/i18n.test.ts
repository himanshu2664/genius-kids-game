import { describe, expect, it } from 'vitest';
import { en } from '../client/src/i18n/en';
import { es } from '../client/src/i18n/es';
import { hi } from '../client/src/i18n/hi';

const vars = (s: string) => (s.match(/\{[a-z]+\}/gi) ?? []).sort().join();

describe('translations', () => {
  for (const [name, lang] of [['hi', hi], ['es', es]] as const) {
    it(`${name} has every key, the same {values} and list lengths`, () => {
      for (const key of Object.keys(en) as (keyof typeof en)[]) {
        expect(lang[key], key).toBeTruthy();
        expect(vars(lang[key]), key).toBe(vars(en[key]));
        expect(lang[key].split('|').length, key).toBe(en[key].split('|').length);
      }
    });
    it(`${name} is really translated`, () => {
      const keys = Object.keys(en) as (keyof typeof en)[];
      const same = keys.filter((k) => lang[k] === en[k] && en[k].length > 12);
      expect(same.length / keys.length).toBeLessThan(0.1);
    });
  }
});
