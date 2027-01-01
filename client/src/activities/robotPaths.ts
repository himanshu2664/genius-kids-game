import { pick, randInt, shuffle, type Rng } from '../core/rng';
import type { Tier } from '../core/tiers';
import { t } from '../i18n';
import { artFrame, numberChoices } from './choices';
import type { QuizQuestion } from './types';

export type Dir = '→' | '←' | '↑' | '↓';
export const DIRS: Dir[] = ['→', '←', '↑', '↓'];
const STEP: Record<Dir, [number, number]> = { '→': [1, 0], '←': [-1, 0], '↑': [0, -1], '↓': [0, 1] };

export interface Puzzle {
  w: number;
  h: number;
  start: [number, number];
  goal: [number, number];
  rocks: [number, number][];
}

/** Turns "3×(→) ↑ ↑" into single moves. */
export function expand(code: string): Dir[] {
  const out: Dir[] = [];
  for (const token of code.trim().split(/\s+/)) {
    const loop = /^(\d+)×\((.+)\)$/.exec(token);
    if (loop) for (let i = 0; i < Number(loop[1]); i++) out.push(...(loop[2].split('') as Dir[]));
    else out.push(token as Dir);
  }
  return out;
}

/** Runs a program; true if the robot ends on the battery without leaving the grid or hitting a rock. */
export function reaches(p: Puzzle, code: string): boolean {
  let [x, y] = p.start;
  for (const d of expand(code)) {
    const s = STEP[d];
    if (!s) return false;
    x += s[0];
    y += s[1];
    if (x < 0 || y < 0 || x >= p.w || y >= p.h) return false;
    if (p.rocks.some(([rx, ry]) => rx === x && ry === y)) return false;
  }
  return x === p.goal[0] && y === p.goal[1];
}

/** The fewest moves from start to goal around the rocks (breadth-first search). */
export function shortest(p: Puzzle): number {
  const seen = new Set([`${p.start[0]},${p.start[1]}`]);
  let frontier: [number, number][] = [p.start];
  for (let steps = 0; frontier.length; steps++) {
    const next: [number, number][] = [];
    for (const [x, y] of frontier) {
      if (x === p.goal[0] && y === p.goal[1]) return steps;
      for (const d of DIRS) {
        const nx = x + STEP[d][0], ny = y + STEP[d][1];
        const k = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= p.w || ny >= p.h || seen.has(k) || p.rocks.some(([rx, ry]) => rx === nx && ry === ny)) continue;
        seen.add(k);
        next.push([nx, ny]);
      }
    }
    frontier = next;
  }
  return -1;
}

/** Groups repeated moves into loops: → → → ↑ becomes 3×(→) ↑. */
export function compress(moves: Dir[]): string {
  const parts: string[] = [];
  for (let i = 0; i < moves.length; ) {
    let j = i;
    while (j < moves.length && moves[j] === moves[i]) j++;
    const n = j - i;
    parts.push(n > 1 ? `${n}×(${moves[i]})` : moves[i]);
    i = j;
  }
  return parts.join(' ');
}

/** A random walk that never revisits a square. */
function randomPath(rng: Rng, w: number, h: number, len: number, runs: boolean): { start: [number, number]; moves: Dir[]; cells: [number, number][] } {
  for (let attempt = 0; attempt < 200; attempt++) {
    const start: [number, number] = [randInt(rng, 0, w - 1), randInt(rng, 0, h - 1)];
    const cells: [number, number][] = [start];
    const moves: Dir[] = [];
    let [x, y] = start;
    let ok = true;
    while (moves.length < len && ok) {
      const d = runs && moves.length && rng() < 0.6 ? moves[moves.length - 1] : pick(rng, DIRS);
      const [dx, dy] = STEP[d];
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || cells.some(([cx, cy]) => cx === nx && cy === ny)) {
        if (moves.length && rng() < 0.3) ok = false;
        continue;
      }
      x = nx; y = ny;
      moves.push(d);
      cells.push([x, y]);
    }
    if (ok && moves.length === len && (x !== start[0] || y !== start[1])) return { start, moves, cells };
  }
  return { start: [0, 0], moves: Array(len).fill('→') as Dir[], cells: Array.from({ length: len + 1 }, (_, i) => [i, 0] as [number, number]) };
}

function addRocks(rng: Rng, w: number, h: number, path: [number, number][], n: number): [number, number][] {
  const free: [number, number][] = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (!path.some(([px, py]) => px === x && py === y)) free.push([x, y]);
  return shuffle(rng, free).slice(0, n);
}

/** Wrong programs: small, believable mistakes that do not reach the battery. */
function wrongPrograms(rng: Rng, p: Puzzle, right: Dir[], loops: boolean): string[] {
  const fmt = (m: Dir[]) => (loops ? compress(m) : m.join(' '));
  const out = new Set<string>();
  const rightText = fmt(right);
  for (let guard = 0; guard < 80 && out.size < 3; guard++) {
    const m = right.slice();
    const kind = randInt(rng, 0, 3);
    if (kind === 0) m[randInt(rng, 0, m.length - 1)] = pick(rng, DIRS);
    else if (kind === 1 && m.length > 1) { const i = randInt(rng, 0, m.length - 2); [m[i], m[i + 1]] = [m[i + 1], m[i]]; }
    else if (kind === 2) m.pop();
    else m.push(m[m.length - 1]);
    const text = fmt(m);
    if (m.length && text !== rightText && !reaches(p, text)) out.add(text);
  }
  // Fallback mistakes that never reach the goal.
  const flip: Record<Dir, Dir> = { '→': '←', '←': '→', '↑': '↓', '↓': '↑' };
  let k = 0;
  while (out.size < 3 && k < 10) {
    const text = fmt(right.map((d, i) => (i <= k ? flip[d] : d)));
    if (text !== rightText && !reaches(p, text)) out.add(text);
    k++;
  }
  return [...out];
}

export function drawGrid(p: Puzzle): string {
  const c = 56;
  const W = p.w * c, H = p.h * c;
  let s = '';
  for (let x = 0; x < p.w; x++) for (let y = 0; y < p.h; y++) s += `<rect x="${x * c + 2}" y="${y * c + 2}" width="${c - 4}" height="${c - 4}" rx="8" fill="${(x + y) % 2 ? '#e3f2fd' : '#bbdefb'}"/>`;
  for (const [x, y] of p.rocks) s += `<path transform="translate(${x * c + c / 2},${y * c + c / 2})" d="M-18 12-14-6-2-16 12-12 18 4 12 14Z" fill="#90a4ae" stroke="#607d8b" stroke-width="3"/>`;
  const [gx, gy] = p.goal;
  s += `<g transform="translate(${gx * c + c / 2},${gy * c + c / 2})"><rect x="-11" y="-18" width="22" height="34" rx="4" fill="#66bb6a" stroke="#2e7d32" stroke-width="3"/><rect x="-5" y="-23" width="10" height="6" rx="2" fill="#2e7d32"/><path d="M2-10-6 2H0L-3 10 6-3H0Z" fill="#fff"/></g>`;
  const [sx, sy] = p.start;
  s += `<g transform="translate(${sx * c + c / 2},${sy * c + c / 2})"><rect x="-18" y="-16" width="36" height="30" rx="8" fill="#ffca28" stroke="#f57f17" stroke-width="3"/><circle cx="-7" cy="-3" r="5" fill="#263238"/><circle cx="7" cy="-3" r="5" fill="#263238"/><rect x="-2" y="-24" width="4" height="8" fill="#f57f17"/><circle cy="-25" r="4" fill="#e53935"/></g>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" aria-hidden="true">${s}</svg>`;
}

const frame = (p: Puzzle) => artFrame(drawGrid(p), '#e8eaf6');

function little(rng: Rng): QuizQuestion {
  const w = 4, h = 3;
  const start: [number, number] = [randInt(rng, 0, w - 1), randInt(rng, 0, h - 1)];
  const options = DIRS.filter((d) => {
    const [dx, dy] = STEP[d];
    const nx = start[0] + dx, ny = start[1] + dy;
    return nx >= 0 && ny >= 0 && nx < w && ny < h;
  });
  const d = pick(rng, options);
  const dist = randInt(rng, 1, 2);
  let goal: [number, number] = [start[0] + STEP[d][0] * dist, start[1] + STEP[d][1] * dist];
  if (goal[0] < 0 || goal[1] < 0 || goal[0] >= w || goal[1] >= h) goal = [start[0] + STEP[d][0], start[1] + STEP[d][1]];
  const p: Puzzle = { w, h, start, goal, rocks: [] };
  return { kind: 'direction', prompt: t('rb.way'), hint: t('rb.wayHint'), art: frame(p), choices: [...DIRS], answer: d };
}

function junior(rng: Rng, i: number): QuizQuestion {
  const w = 5, h = 4;
  const path = randomPath(rng, w, h, randInt(rng, 2, 4), false);
  const p: Puzzle = { w, h, start: path.start, goal: path.cells[path.cells.length - 1], rocks: [] };
  p.rocks = addRocks(rng, w, h, path.cells, 3);
  if (i % 3 === 2) {
    const n = shortest(p);
    return { kind: 'steps', prompt: t('rb.steps'), hint: t('rb.stepsHint'), art: frame(p), choices: numberChoices(rng, n, 3, 1, 2), answer: String(n) };
  }
  const right = path.moves.join(' ');
  return { kind: 'sequence', prompt: t('rb.code'), hint: t('rb.codeHint'), art: frame(p), choices: shuffle(rng, [right, ...wrongPrograms(rng, p, path.moves, false)]), answer: right };
}

function senior(rng: Rng): QuizQuestion {
  const w = 6, h = 5;
  const path = randomPath(rng, w, h, randInt(rng, 5, 7), true);
  const p: Puzzle = { w, h, start: path.start, goal: path.cells[path.cells.length - 1], rocks: [] };
  p.rocks = addRocks(rng, w, h, path.cells, 5);
  const right = compress(path.moves);
  return { kind: 'loop', prompt: t('rb.loop'), hint: t('rb.loopHint'), art: frame(p), choices: shuffle(rng, [right, ...wrongPrograms(rng, p, path.moves, true)]), answer: right };
}

export function makeRobotPaths(tier: Tier, rng: Rng, count = 5): QuizQuestion[] {
  return Array.from({ length: count }, (_, i) => (tier === 'little' ? little(rng) : tier === 'junior' ? junior(rng, i) : senior(rng)));
}

/** For tests: rebuild the puzzle a question was drawn from is not possible, so generators also expose this. */
export function makePuzzleForTest(rng: Rng, tier: 'junior' | 'senior'): { puzzle: Puzzle; right: string; wrong: string[] } {
  const w = tier === 'junior' ? 5 : 6, h = tier === 'junior' ? 4 : 5;
  const path = randomPath(rng, w, h, tier === 'junior' ? 3 : 6, tier === 'senior');
  const puzzle: Puzzle = { w, h, start: path.start, goal: path.cells[path.cells.length - 1], rocks: addRocks(rng, w, h, path.cells, 4) };
  const loops = tier === 'senior';
  return { puzzle, right: loops ? compress(path.moves) : path.moves.join(' '), wrong: wrongPrograms(rng, puzzle, path.moves, loops) };
}
