export type Tier = 'little' | 'junior' | 'senior';

export const TIERS: readonly Tier[] = ['little', 'junior', 'senior'];

export const TIER_AGES: Record<Tier, string> = {
  little: '4–6',
  junior: '7–9',
  senior: '10–12',
};
