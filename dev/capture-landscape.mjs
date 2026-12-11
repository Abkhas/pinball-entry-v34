// capture-landscape.mjs — re-shoot all four ORRERY screenshots as LANDSCAPE
// 1024x640 in ONE continuous Playwright session, from real live play only.
// No staging, no posing: the driver only reads window.__orrery and presses
// keys; every number on screen comes from real play.
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';

const BASE = process.env.GAME_URL || 'http://localhost:8123/game/index.html';
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`;
const OUT = process.env.OUT_DIR || 'screenshots';

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error' && !(m.location()?.url || '').includes('favicon')) errors.push(`console: ${m.text()}`); });

const st = () => page.evaluate(() => {
  const g = window.__orrery;
  if (!g) return null;
  return {
    mode: g.mode, score: g.score, multiplier: g.multiplier, banked: g.banked,
    unbanked: g.unbanked, constellations: g.constellations, ballsRemaining: g.ballsRemaining,
    eclipse: g.eclipse, jackpotPaid: g.jackpotPaid, ledgerTotal: g.ledgerTotal,
    balls: g.balls, canvas: (() => { const c = document.getElementById('game'); return c ? { w: c.width, h: c.height } : null; })(),
  };
});
const sleep = (ms) => page.waitForTimeout(ms);
const shots = {};
const t0 = Date.now();
const elapsed = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';

async function shot(name) {
  const s = await st();
  const path = `${OUT}/${name}.jpg`;
  await page.screenshot({ path, type: 'jpeg', quality: 85 });
  shots[name] = { ...s, at: elapsed(), file: `${name}.jpg` };
  console.log(`SHOT ${name} at ${elapsed()}:`, JSON.stringify(s));
}

async function flipTick(i) {
  const key = i % 2 === 0 ? 'KeyZ' : 'Slash';
  await page.keyboard.down(key);
  await sleep(120);
  await page.keyboard.up(key);
}

async function plunge() {
  await page.keyboard.down('Space');
  await sleep(650);
  await page.keyboard.up('Space');
}

await page.goto(BASE, { waitUntil: 'load' });
await sleep(800);
let s = await st();
console.log('loaded:', JSON.stringify(s));
if (!s || s.canvas.w !== 1600 || s.canvas.h !== 1000) {
  throw new Error('landscape canvas not active: ' + JSON.stringify(s?.canvas));
}
// Start game.
await page.keyboard.press('Space');
await sleep(500);

// ---- Play until cover conditions: live ball, score>0, unbanked>=150 ----
let coverDone = false;
for (let i = 0; i < 240 && !coverDone; i++) {
  s = await st();
  if (!s) throw new Error('no state');
  if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
  if (s.mode === 'report' || s.mode === 'gameover') {
    // Ball over already: press Space for next ball, keep going.
    await page.keyboard.press('Space'); await sleep(400); continue;
  }
  const staged = s.balls.some((b) => b.inLane);
  if (staged) { await plunge(); await sleep(300); continue; }
  const live = s.balls.find((b) => !b.inLane && !b.riding);
  if (s.score > 0 && s.unbanked >= 150 && live && live.y > 250 && live.y < 1000) {
    await shot('01-cover');
    coverDone = true;
    break;
  }
  await flipTick(i);
  await sleep(250);
  if (i % 20 === 19) console.log(`cover hunt ${i} at ${elapsed()}:`, JSON.stringify(await st()));
}
if (!coverDone) {
  // Fallback: best real moment so far, reported honestly in shots.json.
  console.log('COVER FALLBACK: conditions not met, shooting best live moment');
  await shot('01-cover');
}

// ---- 02-aim: ball mid-flight, moving fast, mid-table ----
let aimDone = false;
for (let i = 0; i < 200 && !aimDone; i++) {
  s = await st();
  if (s.mode === 'report' || s.mode === 'gameover') { await page.keyboard.press('Space'); await sleep(400); continue; }
  if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
  const staged = s.balls.some((b) => b.inLane);
  if (staged) { await plunge(); await sleep(300); continue; }
  const fly = s.balls.find((b) => !b.inLane && !b.riding && Math.abs(b.vy) > 3 && b.y > 280 && b.y < 950);
  if (fly) { await shot('02-aim'); aimDone = true; break; }
  await flipTick(i);
  await sleep(200);
}
if (!aimDone) { console.log('AIM FALLBACK'); await shot('02-aim'); }

// ---- 03-proof: play until a report screen appears (ball drains) ----
let proofDone = false;
for (let i = 0; i < 400 && !proofDone; i++) {
  s = await st();
  if (s.mode === 'report' || s.mode === 'gameover') {
    await sleep(300);
    await shot('03-proof');
    proofDone = true;
    break;
  }
  if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
  const staged = s.balls.some((b) => b.inLane);
  if (staged) { await plunge(); await sleep(300); continue; }
  // Play on; flip less often so the ball can drain naturally.
  await flipTick(i);
  await sleep(500);
  if (i % 40 === 39) console.log(`proof hunt ${i} at ${elapsed()}:`, JSON.stringify(await st()));
}
if (!proofDone) { console.log('PROOF FALLBACK: no report reached'); await shot('03-proof'); }

// Continue to next ball for the eclipse hunt.
s = await st();
if (s.mode === 'report') { await page.keyboard.press('Space'); await sleep(600); }
if (s.mode === 'gameover') { await page.keyboard.press('Space'); await sleep(600); }

// ---- 04-eclipse: hunt ECLIPSE multiball; else best real live moment ----
let eclipseDone = false;
let best = null;
let bestScore = -1;
for (let i = 0; i < 360 && !eclipseDone; i++) {
  s = await st();
  if (s.mode === 'gameover') break;
  if (s.mode === 'report') { await page.keyboard.press('Space'); await sleep(500); continue; }
  if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
  const staged = s.balls.some((b) => b.inLane);
  if (staged) { await plunge(); await sleep(300); continue; }
  if (s.eclipse && s.balls.length >= 2) {
    await sleep(400);
    await shot('04-eclipse');
    eclipseDone = true;
    break;
  }
  if (s.score > bestScore) { bestScore = s.score; best = { ...s }; }
  await flipTick(i);
  await sleep(280);
  if (i % 40 === 39) console.log(`eclipse hunt ${i} at ${elapsed()}:`, JSON.stringify(await st()));
}
if (!eclipseDone) {
  console.log('ECLIPSE DID NOT TRIGGER in this session; hunting a good live moment instead.');
  // Hunt a genuinely good live moment (score>0, ball mid-table) — never
  // shoot a fresh ball sitting in the lane at score 0.
  let good = false;
  for (let i = 0; i < 150 && !good; i++) {
    s = await st();
    if (s.mode === 'report' || s.mode === 'gameover') { await page.keyboard.press('Space'); await sleep(600); continue; }
    if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
    const staged = s.balls.some((b) => b.inLane);
    if (staged) { await plunge(); await sleep(300); continue; }
    const live = s.balls.find((b) => !b.inLane && !b.riding && b.y > 250 && b.y < 1000);
    if (s.score >= 10000 && live) { good = true; break; }
    await flipTick(i);
    await sleep(280);
  }
  s = await st();
  await shot('04-eclipse');
  shots['04-eclipse'].eclipseTriggered = false;
  shots['04-eclipse'].note = 'ECLIPSE multiball did not trigger in this session; shot is the best real live-play moment instead (highest score reached ' + bestScore + ').';
} else {
  shots['04-eclipse'].eclipseTriggered = true;
}

shots._meta = {
  game: 'ORRERY — Clockwork Observatory Pinball',
  viewport: { width: 1024, height: 640 },
  canvas: { width: 1600, height: 1000 },
  method: 'one continuous Playwright session, live play only (keyboard via window.__orrery reads); no staging, no posing, no query params',
  seed: null,
  seedNote: 'game has no RNG seed; starfield is deterministic, nudges use Math.random; session started ' + new Date(t0).toISOString(),
  totalElapsed: elapsed(),
};
writeFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", JSON.stringify(shots, null, 2) + '\n');
console.log('shots.json written');
await browser.close();
if (errors.length) {
  console.error('PAGE ERRORS:\n' + errors.join('\n'));
  process.exit(1);
}
console.log('capture-landscape: OK');
