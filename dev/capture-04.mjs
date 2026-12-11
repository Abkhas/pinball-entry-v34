// capture-04.mjs — re-shoot ONLY 04-eclipse.jpg (first session's 04 caught a
// fresh ball sitting in the plunger lane at score 0). Same live-play-only
// method: one fresh Playwright session, keyboard via window.__orrery reads.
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
let bestScore = -1;
for (let i = 0; i < 500 && !done; i++) {
  const s = await st();
  if (!s) throw new Error('no state');
  if (s.mode === 'attract') { await page.keyboard.press('Space'); await sleep(400); continue; }
  if (s.mode === 'report') { await page.keyboard.press('Space'); await sleep(500); continue; }
  if (s.mode === 'gameover') { await page.keyboard.press('Space'); await sleep(600); continue; }
  const staged = s.balls.some((b) => b.inLane);
  if (staged) {
    await page.keyboard.down('Space'); await sleep(650); await page.keyboard.up('Space');
    await sleep(300); continue;
  }
  if (s.eclipse && s.balls.length >= 2) {
    await sleep(400);
    await page.screenshot({ path: `${OUT}/04-eclipse.jpg`, type: 'jpeg', quality: 85 });
    const fin = await st();
    console.log('SHOT 04-eclipse (ECLIPSE LIVE) at ' + elapsed() + ':', JSON.stringify(fin));
    const shots = JSON.parse(readFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", 'utf8'));
    shots['04-eclipse'] = { ...fin, at: elapsed(), file: '04-eclipse.jpg', eclipseTriggered: true, session: 2 };
    shots._meta.session2Note = '04-eclipse.jpg re-shot in a second live-play session (first session caught score 0 in the plunger lane); 01-03 are from session 1.';
    writeFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", JSON.stringify(shots, null, 2) + '\n');
    done = true;
    break;
  }
  if (s.score > bestScore) bestScore = s.score;
  const live = s.balls.find((b) => !b.inLane && !b.riding && b.y > 250 && b.y < 1000);
  if (s.score >= 20000 && s.unbanked >= 100 && live && Math.abs(live.vy) > 2) {
    await page.screenshot({ path: `${OUT}/04-eclipse.jpg`, type: 'jpeg', quality: 85 });
    const fin = await st();
    console.log('SHOT 04-eclipse (best live moment, eclipse did not trigger) at ' + elapsed() + ':', JSON.stringify(fin));
    const shots = JSON.parse(readFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", 'utf8'));
    shots['04-eclipse'] = { ...fin, at: elapsed(), file: '04-eclipse.jpg', eclipseTriggered: false, session: 2,
      note: 'ECLIPSE multiball did not trigger in either session; shot is the best real live-play moment (score ' + fin.score + ', unbanked ' + fin.unbanked + ', ' + fin.constellations + '/6 constellations).' };
    shots._meta.session2Note = '04-eclipse.jpg re-shot in a second live-play session (first session caught score 0 in the plunger lane); 01-03 are from session 1.';
    writeFileSync("/home/hatch/workspace/pinball-entry-v34/dev/shots.json", JSON.stringify(shots, null, 2) + '\n');
    done = true;
    break;
  }
  const key = i % 2 === 0 ? 'KeyZ' : 'Slash';
  await page.keyboard.down(key);
  await sleep(120);
  await page.keyboard.up(key);
  await sleep(280);
  if (i % 40 === 39) console.log(`04 hunt ${i} at ${elapsed()}:`, JSON.stringify(await st()));
}
await browser.close();
if (!done) { console.error('04 re-shoot: no good moment found'); process.exit(1); }
if (errors.length) { console.error('PAGE ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('capture-04: OK');
