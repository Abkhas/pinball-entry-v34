// main.js — ORRERY game loop. One job: own the game state, run the frame,
// read input, and call the systems (physics, flippers, orrery, economy,
// render, hud) in the right order. No staging, no posed states: every
// number on screen comes from real play.
import { GRAVITY, stepPhysics, BALL_RADIUS } from './physics.js';
import { makeFlippers } from './flipper.js';
import { makeBall, spawnBall, spawnMultiballBall, isDrained } from './ball.js';
import {
  TABLE_W, TABLE_H, BUMPERS, RAMPS, STAR_LANES, DROP_TARGETS, LANE,
  buildWalls, inRect, hitCircle, hitDropTarget,
} from './table.js';
import {
  makeOrrery, litCount, lightConstellation, lightNextConstellation, spinOrrery,
  startEclipse, endEclipse,
} from './orrery.js';
import {
  makeEconomy, addScore, earnStarlight, bankStarlight, onDrain,
  raiseMultiplier, ledgerTotal,
} from './economy.js';
import { drawTable } from './render.js';
import { drawHud, drawReport } from './hud.js';
import { drawDecisionPanel } from './panel.js';

export const VIEW_W = 900;
export const VIEW_H = 1420;
export const HUD_H = 120;
// Landscape canvas: 16:10, table scaled into the left region, the live
// decision panel on the right. Driven by the viewport, never a query param.
export const LAND_W = 1600;
export const LAND_H = 1000;
export const PANEL_X = 650;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function isLandscape() {
  return window.innerWidth > window.innerHeight;
}

function layoutCanvas() {
  const land = isLandscape();
  canvas.width = land ? LAND_W : VIEW_W;
  canvas.height = land ? LAND_H : VIEW_H;
  fitCanvas();
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height);
  canvas.style.width = Math.floor(canvas.width * scale) + 'px';
  canvas.style.height = Math.floor(canvas.height * scale) + 'px';
}
window.addEventListener('resize', layoutCanvas);
layoutCanvas();

// ---- game state ---------------------------------------------------------
const G = {
  mode: 'attract', // attract | play | report | gameover
  frame: 0,
  economy: makeEconomy(),
  orrery: makeOrrery(),
  flippers: makeFlippers(),
  balls: [],
  walls: buildWalls(),
  ballsRemaining: 3,
  ballSave: 0,
  tiltCount: 0,
  tiltTimer: 0,
  plunger: { charging: false, power: 0, plungeFresh: false },
  rampFlash: { orbit: 0, comet: 0 },
  cometLit: false, // COMET lamp latches lit once the ramp is ridden (clears on drain)
  bumperFlash: {},
  popups: [],
  jackpotPaid: false,
  laneCooldown: 0,
  rampCooldown: 0,
  targetCooldown: 0,
  slingCooldown: 0,
  reportShown: false,
};

const BUMPER_POINTS = 250;
const RAMP_POINTS = 5000;
const TARGET_POINTS = 1000;
const CONSTELLATION_POINTS = 20000;
const ORBIT_BANK_BONUS = 20000;
const JACKPOT_POINTS = 250000;
const SKILL_SHOTS = [
  { lo: 0.55, hi: 0.8, pts: 25000 },
  { lo: 0.3, hi: 0.55, pts: 10000 },
  { lo: 0.0, hi: 0.3, pts: 5000 },
];

function popup(x, y, text) {
  G.popups.push({ x, y, text, life: 45 });
  if (G.popups.length > 8) G.popups.shift();
}

// Wire bumper hits to the economy: 250 x multiplier, starlight, flash, popup.
for (const b of BUMPERS) {
  b.onHit = (ball) => {
    if (G.frame - (b.lastHit || -99) < 8) return;
    b.lastHit = G.frame;
    G.bumperFlash[b.id] = 8;
    addScore(G.economy, 'BUMPERS', BUMPER_POINTS * G.economy.multiplier);
    earnStarlight(G.economy, 25);
    popup(ball.x, ball.y - 24, '+' + (BUMPER_POINTS * G.economy.multiplier).toLocaleString('en-US'));
  };
}

function startGame() {
  G.economy = makeEconomy();
  G.orrery = makeOrrery();
  for (const t of DROP_TARGETS) t.down = false;
  G.balls = [spawnBall(makeBall())];
  G.ballsRemaining = 3;
  G.ballSave = 480; // 8 seconds of ball save on the first ball
  G.tiltCount = 0;
  G.tiltTimer = 0;
  G.jackpotPaid = false;
  G.cometLit = false;
  G.mode = 'play';
}

function launchBall() {
  const ball = G.balls.find((b) => b.inLane);
  if (!ball) return;
  const power = G.plunger.power;
  ball.vy = -(18 + power * 14);
  ball.vx = 0;
  // inLane stays true while the ball climbs: the lane branch steers it
  // over the top and clears inLane (paying the skill shot) on exit.
  G.plunger.plungeFresh = true;
  G.plunger.power = 0;
  G.plunger.charging = false;
}

// The ball left the plunger lane into play: pay the skill shot by band.
function paySkillShot(ball) {
  if (!G.plunger.plungeFresh) return;
  G.plunger.plungeFresh = false;
  const power = G.plunger.powerAtLaunch ?? 0.5;
  const band = SKILL_SHOTS.find((s) => power >= s.lo && power < s.hi) ?? SKILL_SHOTS[2];
  addScore(G.economy, 'SKILL SHOT', band.pts);
  popup(700, 300, 'SKILL SHOT +' + band.pts.toLocaleString('en-US'));
}

// A ball drained. During ball save or multiball it costs nothing; otherwise
// the ball is over: starlight is lost, the multiplier resets, and the
// report screen shows the exact-sum ledger.
function handleDrain(ball) {
  const idx = G.balls.indexOf(ball);
  if (idx >= 0) G.balls.splice(idx, 1);
  if (G.ballSave > 0) {
    G.balls.push(spawnBall(makeBall()));
    popup(450, 900, 'BALL SAVED');
    return;
  }
  if (G.balls.length > 0) {
    if (G.orrery.eclipse && G.balls.length === 1) endEclipse(G.orrery);
    return; // multiball continues on the remaining balls
  }
  const lost = onDrain(G.economy);
  G.cometLit = false;
  if (lost > 0) popup(450, 900, 'LOST ' + lost.toLocaleString('en-US') + ' STARLIGHT');
  G.ballsRemaining -= 1;
  if (G.ballsRemaining > 0) {
    G.mode = 'report';
  } else {
    endGame();
  }
}

// The run is over: freeze the report screen with the final ledger.
export function endGame() {
  G.mode = 'gameover';
  G.reportShown = true;
}

function nextBall() {
  G.balls = [spawnBall(makeBall())];
  G.ballSave = 480;
  G.tiltCount = 0;
  G.mode = 'play';
}

// ---- sensors: ramps, lanes, targets --------------------------------------
function checkSensors(ball) {
  // Ramp mouths: fast and upward means a real ramp shot, not a roll-by.
  if (G.rampCooldown <= 0 && ball.vy < -5 && Math.hypot(ball.vx, ball.vy) > 5) {
    if (inRect(ball, RAMPS.orbit)) rideRamp(ball, 'orbit');
    else if (inRect(ball, RAMPS.comet)) rideRamp(ball, 'comet');
  }
  // Star lanes: light constellations.
  if (G.laneCooldown <= 0) {
    for (let i = 0; i < STAR_LANES.length; i++) {
      if (hitCircle(ball, STAR_LANES[i])) {
        G.laneCooldown = 15;
        const name = lightConstellation(G.orrery, i);
        if (name) {
          addScore(G.economy, 'CONSTELLATIONS', CONSTELLATION_POINTS);
          earnStarlight(G.economy, 100);
          popup(ball.x, ball.y - 24, name + ' +' + CONSTELLATION_POINTS.toLocaleString('en-US'));
          if (litCount(G.orrery) === 6 && startEclipse(G.orrery)) {
            G.jackpotPaid = false;
            popup(450, 500, '★ ECLIPSE MULTIBALL ★');
            G.balls.push(spawnMultiballBall(makeBall(), 340, 320));
            G.balls.push(spawnMultiballBall(makeBall(), 560, 320));
          }
        } else {
          addScore(G.economy, 'LANES', 500);
          earnStarlight(G.economy, 100);
          popup(ball.x, ball.y - 24, '+500');
        }
        break;
      }
    }
  }
  // Drop targets O-R-B-I-T.
  if (G.targetCooldown <= 0) {
    for (const t of DROP_TARGETS) {
      if (!t.down && hitDropTarget(ball, t)) {
        G.targetCooldown = 12;
        t.down = true;
        addScore(G.economy, 'TARGETS', TARGET_POINTS * G.economy.multiplier);
        earnStarlight(G.economy, 50);
        popup(t.x, t.y - 30, t.letter + ' +' + (TARGET_POINTS * G.economy.multiplier).toLocaleString('en-US'));
        if (DROP_TARGETS.every((d) => d.down)) {
          addScore(G.economy, 'TARGETS', ORBIT_BANK_BONUS);
          popup(450, 620, 'ORBIT COMPLETE +' + ORBIT_BANK_BONUS.toLocaleString('en-US'));
          for (const d of DROP_TARGETS) d.down = false;
          // Completing the ORBIT bank charges the orrery one more star.
          const charged = lightNextConstellation(G.orrery);
          if (charged) {
            addScore(G.economy, 'CONSTELLATIONS', CONSTELLATION_POINTS);
            popup(450, 660, charged + ' CHARGED +' + CONSTELLATION_POINTS.toLocaleString('en-US'));
            if (litCount(G.orrery) === 6 && startEclipse(G.orrery)) {
              G.jackpotPaid = false;
              popup(450, 500, '★ ECLIPSE MULTIBALL ★');
              G.balls.push(spawnMultiballBall(makeBall(), 340, 320));
              G.balls.push(spawnMultiballBall(makeBall(), 560, 320));
            }
          }
        }
        break;
      }
    }
  }
  // Slingshots: a kick, no points — they exist to keep the ball lively.
  if (G.slingCooldown <= 0) {
    const inLeft = ball.x > 150 && ball.x < 300 && ball.y > 1000 && ball.y < 1140;
    const inRight = ball.x > 600 && ball.x < 750 && ball.y > 1000 && ball.y < 1140;
    if (inLeft || inRight) {
      G.slingCooldown = 15;
      ball.vy -= 6;
      ball.vx += inLeft ? 3 : -3;
    }
  }
}

// Ride a ramp: the ball follows the brass arc over the top and exits with
// speed. The ORBIT ramp banks starlight and raises the multiplier; the
// COMET ramp pays the jackpot while ECLIPSE is live.
function rideRamp(ball, which) {
  const r = RAMPS[which];
  G.rampCooldown = 90;
  G.rampFlash[which] = 40;
  const from = { x: ball.x, y: ball.y };
  const ctrl = { x: 450, y: 110 };
  const to = { x: r.exitX, y: r.exitY };
  ball.riding = { from, ctrl, to, t: 0 };
  if (which === 'orbit') {
    const banked = bankStarlight(G.economy);
    raiseMultiplier(G.economy);
    addScore(G.economy, 'RAMPS', RAMP_POINTS * G.economy.multiplier);
    popup(450, 300, 'ORBIT ×' + G.economy.multiplier + (banked > 0 ? ' BANKED ' + banked.toLocaleString('en-US') : ''));
    // The ORBIT ramp charges the orrery: one more constellation lights.
    const charged = lightNextConstellation(G.orrery);
    if (charged) {
      addScore(G.economy, 'CONSTELLATIONS', CONSTELLATION_POINTS);
      popup(450, 340, charged + ' CHARGED +' + CONSTELLATION_POINTS.toLocaleString('en-US'));
      if (litCount(G.orrery) === 6 && startEclipse(G.orrery)) {
        G.jackpotPaid = false;
        popup(450, 500, '★ ECLIPSE MULTIBALL ★');
        G.balls.push(spawnMultiballBall(makeBall(), 340, 320));
        G.balls.push(spawnMultiballBall(makeBall(), 560, 320));
      }
    }
  } else {
    G.cometLit = true;
    if (G.orrery.eclipse && !G.jackpotPaid) {
      G.jackpotPaid = true;
      addScore(G.economy, 'ECLIPSE JACKPOT', JACKPOT_POINTS);
      popup(450, 300, '★ JACKPOT ' + JACKPOT_POINTS.toLocaleString('en-US') + ' ★');
    } else {
      addScore(G.economy, 'RAMPS', RAMP_POINTS * G.economy.multiplier);
      popup(450, 300, 'COMET +' + (RAMP_POINTS * G.economy.multiplier).toLocaleString('en-US'));
    }
  }
}

// ---- per-frame update ------------------------------------------------------
function update() {
  G.frame++;
  spinOrrery(G.orrery);
  if (G.rampFlash.orbit > 0) G.rampFlash.orbit--;
  if (G.rampFlash.comet > 0) G.rampFlash.comet--;
  for (const k of Object.keys(G.bumperFlash)) if (G.bumperFlash[k] > 0) G.bumperFlash[k]--;
  for (const p of G.popups) p.life--;
  G.popups = G.popups.filter((p) => p.life > 0);
  if (G.laneCooldown > 0) G.laneCooldown--;
  if (G.rampCooldown > 0) G.rampCooldown--;
  if (G.targetCooldown > 0) G.targetCooldown--;
  if (G.slingCooldown > 0) G.slingCooldown--;
  if (G.tiltTimer > 0) G.tiltTimer--;
  if (G.ballSave > 0 && G.mode === 'play') G.ballSave--;
  if (G.plunger.charging) {
    G.plunger.power = Math.min(1, G.plunger.power + 0.02);
  }

  G.flippers.left.update();
  G.flippers.right.update();

  if (G.mode !== 'play') return;

  const colliders = { segments: G.walls, circles: BUMPERS };
  for (const ball of [...G.balls]) {
    if (!ball.active) continue;
    if (ball.riding) {
      // Follow the ramp arc; physics resumes at the exit.
      const r = ball.riding;
      r.t += 1 / 42;
      const u = 1 - r.t;
      ball.x = u * u * r.from.x + 2 * u * r.t * r.ctrl.x + r.t * r.t * r.to.x;
      ball.y = u * u * r.from.y + 2 * u * r.t * r.ctrl.y + r.t * r.t * r.to.y;
      ball.vx = 0;
      ball.vy = 0;
      if (r.t >= 1) {
        ball.riding = null;
        ball.vx = r.to.x > 450 ? -4 : 4;
        ball.vy = 5;
      }
      continue;
    }
    if (ball.inLane) {
      // Plunger lane: gravity only, held between divider and outer wall.
      ball.vy += GRAVITY;
      ball.y += ball.vy;
      ball.x += ball.vx;
      if (ball.y < 30) { ball.y = 30; ball.vy = Math.abs(ball.vy) * 0.45; }
      if (ball.y > 1189) { ball.y = 1189; ball.vy = 0; }
      if (ball.y > 260) {
        if (ball.x < 826) ball.x = 826;
        if (ball.x > 874) ball.x = 874;
      }
      // The lane curves over the top: steer the ball left once it is high.
      if (ball.y < 260) {
        ball.vx -= 0.35;
        if (ball.vx < -4) ball.vx = -4;
        if (ball.x <= 816) {
          ball.inLane = false;
          paySkillShot(ball);
        }
      }
      continue;
    }
    stepPhysics(ball, colliders);
    G.flippers.left.collide(ball);
    G.flippers.right.collide(ball);
    ball.airTime++;
    // A ball that fell back into the plunger pocket rests on the spring
    // again: it is back in the lane, ready to re-plunge, never stuck.
    if (!ball.inLane && ball.x > 820 && ball.y > 1170 && Math.abs(ball.vy) < 1 && Math.abs(ball.vx) < 1) {
      ball.inLane = true;
      ball.x = 850;
      ball.y = 1180;
      ball.vx = 0;
      ball.vy = 0;
    }
    checkSensors(ball);
    if (isDrained(ball)) handleDrain(ball);
  }
}

// ---- drawing ---------------------------------------------------------------
// Portrait: exactly as before (900x1420 canvas, same play). Landscape:
// the whole portrait scene scaled into the left region, the live decision
// panel drawn by the game's own code on the right. Physics stays in table
// space; only the render transform + panel change.
function draw() {
  if (!isLandscape()) {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    drawHud(ctx, G, VIEW_W);
    ctx.save();
    ctx.translate(0, HUD_H);
    drawTable(ctx, G);
    ctx.restore();
    if (G.mode === 'report' || G.mode === 'gameover') {
      drawReport(ctx, G, VIEW_W, VIEW_H);
    }
    drawAttractOverlay();
    return;
  }
  ctx.clearRect(0, 0, LAND_W, LAND_H);
  const s = LAND_H / VIEW_H;
  ctx.save();
  ctx.scale(s, s);
  drawHud(ctx, G, VIEW_W);
  ctx.save();
  ctx.translate(0, HUD_H);
  drawTable(ctx, G);
  ctx.restore();
  drawAttractOverlay();
  ctx.restore();
  // The report screen is full-canvas: skip the panel under it so its text
  // cannot ghost through the report's translucent overlay.
  if (G.mode !== 'report' && G.mode !== 'gameover') {
    drawDecisionPanel(ctx, G, PANEL_X, LAND_W, LAND_H);
  }
  if (G.mode === 'report' || G.mode === 'gameover') {
    drawReport(ctx, G, LAND_W, LAND_H);
  }
}

function drawAttractOverlay() {
  if (G.mode !== 'attract') return;
  ctx.fillStyle = 'rgba(4,5,10,0.55)';
  ctx.fillRect(0, HUD_H, VIEW_W, VIEW_H - HUD_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('ORRERY', VIEW_W / 2, 480);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('CLOCKWORK OBSERVATORY PINBALL', VIEW_W / 2, 524);
  ctx.font = '16px sans-serif';
  ctx.fillText('Light all 6 constellations to wake the ECLIPSE.', VIEW_W / 2, 570);
  ctx.fillText('Bank your starlight on the ORBIT ramp —', VIEW_W / 2, 596);
  ctx.fillText('unbanked starlight is LOST on drain.', VIEW_W / 2, 620);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('PRESS SPACE TO LAUNCH', VIEW_W / 2, 690);
}

// ---- input -----------------------------------------------------------------
const keys = {};
window.addEventListener('keydown', (ev) => {
  if (ev.repeat) return;
  keys[ev.code] = true;
  if (ev.code === 'ArrowLeft' || ev.code === 'KeyZ') G.flippers.left.snap();
  if (ev.code === 'ArrowRight' || ev.code === 'Slash') G.flippers.right.snap();
  if (ev.code === 'ArrowDown' || ev.code === 'Space') {
    if (G.mode === 'attract') startGame();
    else if (G.mode === 'report') nextBall();
    else if (G.mode === 'gameover') startGame();
    else if (G.balls.some((b) => b.inLane)) {
      G.plunger.charging = true;
      G.plunger.power = 0;
    } else {
      // The spring can be pumped any time in play (it only launches a
      // ball that is actually sitting in the lane).
      G.plunger.charging = true;
      G.plunger.power = 0;
    }
  }
  if (ev.code === 'KeyN') nudge();
  if (ev.code === 'KeyR') startGame();
  if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space', 'Slash'].includes(ev.code)) ev.preventDefault();
});
window.addEventListener('keyup', (ev) => {
  keys[ev.code] = false;
  if (ev.code === 'ArrowLeft' || ev.code === 'KeyZ') G.flippers.left.release();
  if (ev.code === 'ArrowRight' || ev.code === 'Slash') G.flippers.right.release();
  if (ev.code === 'ArrowDown' || ev.code === 'Space') {
    if (G.plunger.charging) {
      G.plunger.powerAtLaunch = G.plunger.power;
      launchBall();
    }
  }
});

// Nudge: shove every ball sideways. Three nudges in a ball is a TILT —
// the flippers go dead for five seconds.
function nudge() {
  if (G.mode !== 'play' || G.tiltTimer > 0) return;
  G.tiltCount++;
  for (const ball of G.balls) ball.vx += (Math.random() - 0.5) * 8;
  if (G.tiltCount >= 3) {
    G.tiltTimer = 300;
    G.tiltCount = 0;
    popup(450, 700, 'TILT!');
  }
}

// Read-only live state for the maker's own capture driver (no posing: it
// only reads what real play produced, so the driver knows when to shoot).
window.__orrery = {
  get mode() { return G.mode; },
  get score() { return G.economy.score; },
  get multiplier() { return G.economy.multiplier; },
  get banked() { return G.economy.banked; },
  get unbanked() { return G.economy.unbanked; },
  get constellations() { return litCount(G.orrery); },
  get orbitDown() { return DROP_TARGETS.filter((t) => t.down).length; },
  get ballsRemaining() { return G.ballsRemaining; },
  get eclipse() { return G.orrery.eclipse; },
  get cometLit() { return G.rampFlash.comet > 0 || G.orrery.eclipse || G.cometLit; },
  get orbitLit() { return G.rampFlash.orbit > 0; },
  get jackpotPaid() { return G.jackpotPaid; },
  get ballSave() { return G.ballSave; },
  get plungerPower() { return G.plunger.power; },
  get ledgerTotal() { return ledgerTotal(G.economy); },
  get balls() {
    return G.balls.map((b) => ({
      x: Math.round(b.x), y: Math.round(b.y),
      vx: +b.vx.toFixed(2), vy: +b.vy.toFixed(2),
      inLane: b.inLane, riding: !!b.riding, airTime: b.airTime,
    }));
  },
};

// ---- loop -------------------------------------------------------------------
let last = 0;
let acc = 0;
function loop(t) {
  requestAnimationFrame(loop);
  if (!last) last = t;
  acc += Math.min(100, t - last);
  last = t;
  while (acc >= 1000 / 60) {
    update();
    acc -= 1000 / 60;
  }
  draw();
}
requestAnimationFrame(loop);
