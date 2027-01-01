// Plays Genius Kids end to end in a real browser and saves screenshots.
// Usage: node tests/e2e/smoke.mjs [url] [outDir]. With no url, it serves client/dist itself.
// Uses ?mock, an offline stand-in for the server, so accounts and rooms work without the internet.
import { createRequire } from 'node:module';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

let pw;
try { pw = await import('playwright'); } catch {
  pw = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
}
const { chromium, devices } = pw;

let server = null;
let base = process.argv[2];
if (!base) {
  server = spawn('npx', ['vite', 'preview', 'client', '--port', '4174', '--strictPort'], { stdio: 'ignore', detached: true });
  base = 'http://localhost:4174/';
  await new Promise((r) => setTimeout(r, 2500));
}
const url = base + (base.includes('?') ? '&' : '?') + 'mock';
const stopServer = () => { if (server) try { process.kill(-server.pid); } catch { /* already gone */ } };
const out = process.argv[3] ?? 'test-results';
mkdirSync(out, { recursive: true });
const errors = [];
const check = (ok, msg) => { if (!ok) errors.push(msg); };
const wait = (page, ms) => page.waitForTimeout(ms);
const game = (page, fn, arg) => page.evaluate(fn, arg);

function watch(page, label) {
  page.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(`${label}: ${m.text()}`));
  page.on('dialog', (d) => d.accept());
}

/** Click through the speech bubble until it closes. */
async function talkThrough(page) {
  for (let i = 0; i < 8; i++) {
    const next = await page.$('.bubble:not(.hidden):not(.say) .bubble-next');
    if (!next) return;
    await next.click();
    await wait(page, 250);
  }
}

/** Answer every question: try choices until the right one lights up. */
async function answerQuiz(page, label, shot) {
  await page.waitForSelector('.quiz-card');
  await wait(page, 400);
  if (shot) await page.screenshot({ path: `${out}/${label}-${shot}.png` });
  for (let q = 0; q < 12; q++) {
    if (await page.$('.results .go')) break;
    await page.waitForSelector('.choice:not([disabled]), .results .go');
    if (await page.$('.results .go')) break;
    for (const c of await page.$$('.choice')) {
      if (await c.isDisabled()) continue;
      await c.click();
      await wait(page, 120);
      if (await page.$('.choice.right')) break;
    }
    await wait(page, 1250);
  }
  await page.waitForSelector('.results .go');
  await wait(page, 900);
  await page.click('.results .go');
  await wait(page, 300);
}

async function useNearest(page) {
  await game(page, () => window.__game.use());
  await wait(page, 350);
}

async function guestDay(page, label, phone) {
  watch(page, label);
  await page.goto(url);
  await page.waitForSelector('.start-panel .guest');
  await wait(page, 800);
  await page.screenshot({ path: `${out}/${label}-01-title.png` });
  await page.click('.guest');
  await page.waitForSelector('.start-panel.create');
  await page.click('.tier[data-tier="junior"]');
  await page.click('.swatch[data-part="shirt"]:nth-of-type(3)');
  await page.screenshot({ path: `${out}/${label}-02-create.png` });
  await page.click('.start-panel .play');
  await wait(page, 1500);
  await page.screenshot({ path: `${out}/${label}-03-yard.png` });
  check((await game(page, () => window.__game.stage)) === 'maths', `${label}: day should start with maths`);

  if (!phone) {
    const before = await game(page, () => window.__game.pos);
    await page.keyboard.down('w'); await wait(page, 800); await page.keyboard.up('w');
    const after = await game(page, () => window.__game.pos);
    check(Math.hypot(after.x - before.x, after.z - before.z) > 1, `${label}: player did not move with W`);
  }

  // Maths class with the teacher.
  await game(page, () => window.__game.teleport(8, -15.6));
  await wait(page, 700);
  await page.screenshot({ path: `${out}/${label}-04-classroom.png` });
  await useNearest(page);
  await talkThrough(page);
  await answerQuiz(page, label, '05-pizza');
  await talkThrough(page);
  check((await game(page, () => window.__game.stage)) === 'recess', `${label}: expected recess after maths`);
  const afterMaths = await game(page, () => window.__game.points);
  check(afterMaths >= 30, `${label}: points too low after maths (${afterMaths})`);

  // A star at recess.
  const star = await game(page, () => window.__game.starSpot(0));
  await game(page, (s) => window.__game.teleport(s.x, s.z), star);
  await wait(page, 1200);
  check((await game(page, () => window.__game.points)) > afterMaths, `${label}: star gave no points`);
  await page.screenshot({ path: `${out}/${label}-06-recess.png` });

  // Subject of the day, then Star Challenge straight after.
  await game(page, () => window.__game.teleport(8, -15.6));
  await wait(page, 500);
  await useNearest(page);
  await talkThrough(page);
  await answerQuiz(page, label, '07-subject');
  await talkThrough(page);
  await answerQuiz(page, label, '08-challenge');
  await talkThrough(page);
  check((await game(page, () => window.__game.stage)) === 'home', `${label}: expected go-home step, got ${await game(page, () => window.__game.stage)}`);

  // Shop: buy and wear a cap.
  await game(page, () => window.__game.teleport(-16, -3));
  await wait(page, 500);
  await useNearest(page);
  await talkThrough(page);
  await page.waitForSelector('.shop');
  await page.screenshot({ path: `${out}/${label}-09-shop.png` });
  const pointsBefore = await game(page, () => window.__game.points);
  await page.click('.shop .buy[data-id="cap-red"]');
  await wait(page, 400);
  await page.click('.shop .wear[data-id="cap-red"]');
  await wait(page, 400);
  check((await game(page, () => window.__game.points)) < pointsBefore, `${label}: buying did not cost points`);
  check((await game(page, () => window.__game.state.outfit.hat)) === 'cap-red', `${label}: cap not worn`);
  await page.click('.shop .close');
  await wait(page, 300);

  // Walk out the gate to go home; decorate.
  await game(page, () => window.__game.teleport(0, 37.5));
  await wait(page, 1200);
  check((await game(page, () => window.__game.world)) === 'home', `${label}: gate did not lead home`);
  await page.screenshot({ path: `${out}/${label}-10-home.png` });
  await game(page, () => window.__game.goto('campus'));
  await wait(page, 500);
  check((await game(page, () => window.__game.stage)) === 'free', `${label}: day should be done`);

  // Other worlds.
  for (const w of ['space', 'ocean', 'sports']) {
    await game(page, (id) => window.__game.goto(id), w);
    await wait(page, 1000);
    await page.screenshot({ path: `${out}/${label}-11-${w}.png` });
  }
  await game(page, () => window.__game.goto('space'));
  await game(page, () => window.__game.teleport(6, 3));
  await wait(page, 400);
  await useNearest(page);
  await talkThrough(page);
  await answerQuiz(page, label, '12-rocket');
  await wait(page, 1500);
  await page.screenshot({ path: `${out}/${label}-13-launch.png` });

  // Sports race: start, then jump to the finish.
  await game(page, () => window.__game.goto('sports'));
  await game(page, () => window.__game.teleport(4, 31));
  await wait(page, 300);
  await useNearest(page);
  await talkThrough(page);
  await wait(page, 3400);
  await game(page, () => window.__game.teleport(0, -31));
  await wait(page, 800);
  check(await game(page, () => window.__game.state.inventory.includes('sports-medal')), `${label}: no medal after the race`);
  const board = await page.$('.panel .close');
  if (board) await board.click();

  // Maker Lab: place blocks and save.
  await game(page, () => window.__game.goto('maker'));
  await wait(page, 800);
  const box = page.viewportSize();
  for (const [dx, dy] of [[0, 60], [40, 60], [80, 60]]) { await page.mouse.click(box.width / 2 + dx, box.height / 2 + dy); await wait(page, 150); }
  check((await game(page, () => window.__game.blocks)) > 0, `${label}: no blocks placed`);
  await page.screenshot({ path: `${out}/${label}-14-maker.png` });
  await page.click('.build-bar .save');
  await wait(page, 400);
  await page.click('.build-bar .exit');
  await wait(page, 500);

  // Menu: house cup, postcard.
  await page.click('.menu-btn');
  await wait(page, 300);
  await page.screenshot({ path: `${out}/${label}-15-menu.png` });
  await page.click('.menu-item:nth-child(6)');
  await wait(page, 900);
  await page.screenshot({ path: `${out}/${label}-16-postcard.png` });
  const close = await page.$('.panel .close');
  if (close) await close.click();
}

/** Grown-ups: a teacher makes a class; a class device logs a child in with pictures. */
async function accounts(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  watch(page, 'accounts');
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.goto(url);
  await page.click('.start-panel .grown');
  await page.waitForSelector('.auth-form');
  await page.click('.switch');
  await page.fill('.email', 'teacher@example.test');
  await page.fill('.pw', 'password123');
  await page.fill('.code', 'WRONG');
  await page.click('input[value="teacher"]');
  await page.click('.auth-form button[type=submit]');
  await wait(page, 500);
  check(/not valid/.test(await page.textContent('.auth-form .msg')), 'accounts: wrong invite code was accepted');
  await page.fill('.code', 'TEACHER1');
  await page.click('input[value="teacher"]');
  await page.click('.auth-form button[type=submit]');
  await page.waitForSelector('.dash');
  await page.fill('.class-name', 'Class 2B');
  await page.click('.create-class');
  await page.waitForSelector('.klass');
  await page.click('.klass .add');
  await page.waitForSelector('.klass .cardpics svg');
  await page.screenshot({ path: `${out}/accounts-1-teacher.png` });
  const code = await page.getAttribute('.klass', 'data-code');
  const nick = await page.textContent('.roster b');
  const pics = await page.evaluate(() => [...document.querySelectorAll('.cardpics svg')].map((s) => s.getAttribute('data-pic')));
  await page.click('.open-login');
  await page.waitForSelector('.class-login');
  await page.fill('.class-login .code', code);
  await page.click('.class-login button[type=submit]');
  await page.waitForSelector('.name-tile');
  await page.click(`.name-tile:has-text("${nick}")`);
  // A wrong try first, then the right pictures.
  for (const p of ['cat', 'cat', 'cat']) await page.click(`.pic[data-p="${p}"]`);
  await wait(page, 700);
  if (pics.every((p) => p === 'cat')) errors.push('accounts: (rare) random password was cat-cat-cat');
  else check(/right/.test(await page.textContent('.class-login .msg')), 'accounts: wrong pictures not refused');
  for (const p of pics) { await page.click(`.pic[data-p="${p}"]`); await wait(page, 120); }
  await page.waitForSelector('.hud:not(.hidden)', { timeout: 5000 });
  await wait(page, 1200);
  check((await game(page, () => window.__game.state.nickname)) === nick, 'accounts: wrong child logged in');
  check((await game(page, () => window.__game.room)) === `C${code}`, 'accounts: class device did not join the class room');
  await page.screenshot({ path: `${out}/accounts-2-child.png` });
  await ctx.close();
}

/** Two tabs in one room see each other. */
async function together(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  const a = await ctx.newPage();
  watch(a, 'together');
  await a.goto(url);
  await a.evaluate(() => localStorage.clear());
  await a.goto(url);
  await a.click('.start-panel .grown');
  await a.click('.switch');
  await a.fill('.email', 'parent@example.test');
  await a.fill('.pw', 'password123');
  await a.fill('.code', 'PARENT1');
  await a.click('.auth-form button[type=submit]');
  await a.waitForSelector('.add-child');
  await a.click('.add-child .create');
  await a.waitForSelector('.card.child');
  await a.click('.add-child .create');
  await a.waitForFunction(() => document.querySelectorAll('.card.child').length === 2);
  await a.screenshot({ path: `${out}/together-1-parent.png` });
  const b = await ctx.newPage();
  watch(b, 'together-b');
  await b.goto(url);
  await b.waitForSelector('.card.child');
  await a.click('.card.child:nth-of-type(1) .play');
  await b.click('.card.child:nth-of-type(2) .play');
  await a.waitForSelector('.hud:not(.hidden)');
  await b.waitForSelector('.hud:not(.hidden)');
  await wait(a, 800);
  await a.click('.menu-btn');
  await a.click('.menu-item:nth-child(3)');
  await a.click('.panel .create');
  await a.waitForSelector('.room-code');
  const room = (await a.textContent('.room-code')).trim();
  await a.click('.panel .close');
  await b.click('.menu-btn');
  await b.click('.menu-item:nth-child(3)');
  await b.fill('.code-input', room);
  await b.click('.panel .join');
  await wait(b, 3500);
  check((await game(a, () => window.__game.players)) === 2, `together: A sees ${await game(a, () => window.__game.players)} players`);
  check((await game(b, () => window.__game.players)) === 2, 'together: B does not see A');
  await game(b, () => window.__game.teleport(2, 30));
  await game(a, () => window.__game.teleport(0, 32));
  await wait(a, 1500);
  await a.screenshot({ path: `${out}/together-2-room.png` });
  await ctx.close();
}

const browser = await chromium.launch();
try {
  const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await guestDay(await desktop.newPage(), 'desktop', false);
  await desktop.close();
  const phone = await browser.newContext({ ...devices['iPhone 13'] });
  await guestDay(await phone.newPage(), 'phone', true);
  await phone.close();
  await accounts(browser);
  await together(browser);
} catch (e) {
  errors.push(`crashed: ${e.message.split('\n').slice(0, 4).join(' | ')}`);
} finally {
  await browser.close();
  stopServer();
}
if (errors.length) {
  console.error('SMOKE FAILED:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('SMOKE PASSED');
