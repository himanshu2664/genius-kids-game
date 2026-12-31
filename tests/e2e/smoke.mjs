// Plays the vertical slice end to end in a real browser and saves screenshots.
// Usage: node tests/e2e/smoke.mjs [url] [outDir]. With no url, it serves client/dist itself.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';

// Use the project's Playwright if installed, otherwise the machine's global one.
let pw;
try { pw = await import('playwright'); } catch {
  pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
}
const { chromium, devices } = pw;

import { spawn } from 'node:child_process';

let server = null;
let url = process.argv[2];
if (!url) {
  server = spawn('npx', ['vite', 'preview', 'client', '--port', '4174', '--strictPort'], { stdio: 'ignore', detached: true });
  url = 'http://localhost:4174/';
  await new Promise((r) => setTimeout(r, 2500));
}
const stopServer = () => { if (server) try { process.kill(-server.pid); } catch { /* already gone */ } };
const out = process.argv[3] ?? 'test-results';
const errors = [];

async function playThrough(page, label, scale) {
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${label}: ${m.text()}`));
  await page.goto(url);
  await page.waitForSelector('.start-panel');
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${label}-1-title.png` });
  await page.click('.play');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${label}-2-yard.png` });

  // Walk forward a bit with the keyboard (desktop) to check movement.
  const before = await page.evaluate(() => window.__game.pos);
  if (!scale) { await page.keyboard.down('w'); await page.waitForTimeout(800); await page.keyboard.up('w'); }
  const after = await page.evaluate(() => window.__game.pos);
  if (!scale && Math.abs(after.z - before.z) < 1) errors.push(`${label}: player did not move with W`);

  // Hallway view, then into class.
  await page.evaluate(() => window.__game.teleport(0, -3));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${label}-3-hallway.png` });
  await page.evaluate(() => window.__game.teleport(8, -15.3));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${label}-4-classroom.png` });
  await page.click('.talk-btn', { force: true });
  for (let i = 0; i < 3; i++) { await page.waitForTimeout(300); await page.click('.bubble-next'); }
  await page.waitForSelector('.cafe-card');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${label}-5-cafe.png` });

  // Answer every customer: try choices until the right one lights up.
  for (let q = 0; q < 5; q++) {
    await page.waitForSelector('.choice:not([disabled])');
    const choices = await page.$$('.choice');
    for (const c of choices) {
      if (await c.isDisabled()) continue;
      await c.click();
      await page.waitForTimeout(150);
      if (await page.$('.choice.right')) break;
    }
    await page.waitForTimeout(1300);
  }
  await page.waitForSelector('.results');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${label}-6-results.png` });
  await page.click('.results .go');
  for (let i = 0; i < 2; i++) { await page.waitForTimeout(300); await page.click('.bubble-next'); }
  await page.waitForTimeout(500);
  const state = await page.evaluate(() => ({ stage: window.__game.stage, points: window.__game.points }));
  if (state.stage !== 'recess') errors.push(`${label}: expected recess, got ${state.stage}`);
  if (state.points < 30) errors.push(`${label}: points too low (${state.points})`);

  // Find a star.
  await page.evaluate(() => window.__game.teleport(-13.5, 5.2));
  await page.waitForTimeout(1200);
  await page.evaluate(() => window.__game.teleport(-10, 16));
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/${label}-7-recess.png` });
  const end = await page.evaluate(() => window.__game.points);
  if (end <= state.points) errors.push(`${label}: star was not collected`);

  // Frame rate check.
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 2000 ? requestAnimationFrame(f) : r(n / 2); }; requestAnimationFrame(f); }));
  console.log(`${label}: points ${end}, ~${Math.round(fps)} fps (software rendering)`);
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await playThrough(await desktop.newPage(), 'desktop', false);
  const phone = await browser.newContext({ ...devices['Pixel 7'] });
  await playThrough(await phone.newPage(), 'phone', true);
} finally {
  await browser.close();
  stopServer();
}

if (errors.length) { console.error('FAILED:\n' + errors.join('\n')); process.exit(1); }
console.log('Smoke test passed');
