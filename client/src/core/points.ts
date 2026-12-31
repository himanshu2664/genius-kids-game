/** Points are stored as a ledger of earnings and spends, never as a bare number. */
export interface LedgerEntry {
  amount: number;
  reason: string;
  at: number;
}

export function balance(ledger: readonly LedgerEntry[]): number {
  return ledger.reduce((sum, e) => sum + e.amount, 0);
}

export function earn(ledger: LedgerEntry[], amount: number, reason: string, at = Date.now()): LedgerEntry {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Earned points must be a positive whole number');
  const entry = { amount, reason, at };
  ledger.push(entry);
  return entry;
}

export function spend(ledger: LedgerEntry[], amount: number, reason: string, at = Date.now()): LedgerEntry {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Spent points must be a positive whole number');
  if (balance(ledger) < amount) throw new Error('Not enough points');
  const entry = { amount: -amount, reason, at };
  ledger.push(entry);
  return entry;
}

export interface ClassResult {
  total: number;
  firstTry: number;
}

/** Stars never drop below 1: finishing always counts. */
export function starsFor(result: ClassResult): 1 | 2 | 3 {
  const ratio = result.total === 0 ? 0 : result.firstTry / result.total;
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

/** Points for a finished class. Replays earn half, to stop point farming. */
export function classPoints(result: ClassResult, isReplay: boolean): number {
  const stars = starsFor(result);
  const full = 20 + stars * 10 + result.firstTry * 2;
  return isReplay ? Math.ceil(full / 2) : full;
}

export const STAR_FIND_POINTS = 5;
export const ALL_STARS_BONUS = 25;
