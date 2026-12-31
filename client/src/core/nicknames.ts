import { pick, type Rng } from './rng';

const ADJECTIVES = ['Sunny', 'Brave', 'Clever', 'Happy', 'Zippy', 'Cosmic', 'Bouncy', 'Mighty', 'Sparkly', 'Jolly', 'Speedy', 'Curious'] as const;
const ANIMALS = ['Panda', 'Tiger', 'Otter', 'Falcon', 'Koala', 'Dolphin', 'Fox', 'Penguin', 'Rhino', 'Owl', 'Gecko', 'Llama'] as const;

/** Kids never type a name: nicknames come only from these safe lists. */
export function makeNickname(rng: Rng): string {
  return `${pick(rng, ADJECTIVES)} ${pick(rng, ANIMALS)}`;
}

export function isSafeNickname(name: string): boolean {
  const [adj, animal, ...rest] = name.split(' ');
  return rest.length === 0 && (ADJECTIVES as readonly string[]).includes(adj) && (ANIMALS as readonly string[]).includes(animal);
}
