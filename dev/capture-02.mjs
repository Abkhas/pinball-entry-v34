// capture-02.mjs — re-shoot ONLY 02-aim.jpg (the full-session 02 was taken
// 0.1s after the cover and looks near-identical). Same live-play-only
// method; this time the ball must be high on the table and moving UP
// (a shot in flight toward the lanes/ramps), score>0.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = process.env.GAME_URL || 'http://localhost:8123/game/index.html';
const CHROME = `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`;
const OUT = '/home/hatch/workspace/pinball-entry-v34/screenshots';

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
    eclipse: g.eclipse, jackpotPaid: g.jackpotPaid, ledgerTotal: g.ledgerTotal, balls: g.balls,
  };
});
const sleep = (ms) => page.waitForTimeout(ms);
const t0 = Date.now();
const elapsed = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';

await page.goto(BASE, { waitUntil: 'load' });
await sleep(800);
await page.keyboard.press('Space');
await sleep(500);

let done = false;
for (let i = 0; i < 600 && !done; i++) {
  const s = await st();
  if (!s) throw new Error('no state');
  if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
  if (s.mode === 'report' || s.mode === 'gameover') { await page.keyboard.press('Space'); await sleep(600); continue; }
  const staged = s.balls.some((b) => b.inLane);
  if (staged) {
    await page.keyboard.down('Space'); await sleep(650); await page.keyboard.up('Space');
    await sleep(300); continue;
  }
  // Aim: ball high/mid-table and moving UP (a shot in flight), or riding a ramp.
  const aim = s.balls.find((b) => !b.inLane && ((b.y > 250 && b.y < 750 && b.vy < -2) || b.riding));
  if (s.score > 0 && aim) {
    await page.screenshot({ path: `${OUT}/02-aim.jpg`, type: 'jpeg', quality: 85 });
    const fin = await st();
    console.log('SHOT 02-aim at ' + elapsed() + ':', JSON.stringify(fin));
    const shots = JSON.parse(readFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", 'utf8'));
    shots['02-aim'] = { ...fin, at: elapsed(), file: '02-aim.jpg', session: 3,
      note: 'Re-shot in a third live-play session: ball high on the table moving up (a shot in flight). First-session 02 was taken 0.1s after the cover and looked near-identical.' };
    shots._meta.session3Note = '02-aim.jpg re-shot in a third live-play session for a distinct aim moment; 01/03/04 are from session 1 (full re-shoot).';
    writeFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", JSON.stringify(shots, null, 2) + '\n');
    done = true;
    break;
  }
  const key = i % 2 === 0 ? 'KeyZ' : 'Slash';
  await page.keyboard.down(key);
  await sleep(120);
  await page.keyboard.up(key);
  await sleep(250);
  if (i % 40 === 39) console.log(`02 hunt ${i} at ${elapsed()}:`, JSON.stringify(await st()));
}
await browser.close();
if (!done) { console.error('02 re-shoot: no aim moment found'); process.exit(1); }
if (errors.length) { console.error('PAGE ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('capture-02: OK');
