// render.js — everything the player sees on the table. One job: draw the
// brass-and-starlight observatory — starfield, gear rings, the orrery,
// bumpers, lanes, ramps, drop targets, flippers, balls and popups — from
// the live game state, never from a staged pose.
import { BUMPERS, ORRERY, STAR_LANES, DROP_TARGETS, RAMPS, LANE, TABLE_W, TABLE_H } from './table.js';
import { CONSTELLATIONS } from './orrery.js';

const BRASS = '#c9a227';
const BRASS_DIM = '#6b5518';
const GOLD = '#ffd76a';
const EMBER = '#4a2f14';

// Deterministic starfield: fixed stars so the sky never shimmers between shots.
const STARS = [];
for (let i = 0; i < 130; i++) {
  const s = Math.sin(i * 127.1) * 43758.5453;
  const t = Math.sin(i * 311.7) * 12543.1234;
  STARS.push({
    x: ((s - Math.floor(s)) * TABLE_W) | 0,
    y: ((t - Math.floor(t)) * TABLE_H) | 0,
    r: 0.6 + ((s * 7 - Math.floor(s * 7)) * 1.4),
    a: 0.25 + ((t * 5 - Math.floor(t * 5)) * 0.55),
  });
}

export function drawTable(ctx, G) {
  // Near-black starfield.
  ctx.fillStyle = '#07080f';
  ctx.fillRect(0, 0, TABLE_W, TABLE_H);
  for (const s of STARS) {
    ctx.globalAlpha = s.a;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  drawGearRings(ctx, G);
  drawOrrery(ctx, G);
  drawRamps(ctx, G);
  drawStarLanes(ctx, G);
  drawDropTargets(ctx, G);
  drawBumpers(ctx, G);
  drawSlingshots(ctx, G);
  drawWalls(ctx, G);
  drawPlunger(ctx, G);
  drawFlippers(ctx, G);
  drawBalls(ctx, G);
  drawPopups(ctx, G);
}

// Brass gear rings in the table's empty corners: no bare ground anywhere.
function drawGearRings(ctx, G) {
  const gears = [
    { x: 105, y: 210, r: 58, teeth: 14, a: G.frame * 0.002 },
    { x: 795, y: 210, r: 46, teeth: 12, a: -G.frame * 0.003 },
    { x: 105, y: 880, r: 40, teeth: 10, a: G.frame * 0.004 },
    { x: 795, y: 880, r: 40, teeth: 10, a: -G.frame * 0.004 },
  ];
  for (const g of gears) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.a);
    ctx.strokeStyle = 'rgba(201,162,39,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < g.teeth; i++) {
      const a0 = (i / g.teeth) * Math.PI * 2;
      const a1 = ((i + 0.5) / g.teeth) * Math.PI * 2;
      ctx.moveTo(Math.cos(a0) * (g.r - 6), Math.sin(a0) * (g.r - 6));
      ctx.lineTo(Math.cos(a0) * (g.r + 6), Math.sin(a0) * (g.r + 6));
      ctx.lineTo(Math.cos(a1) * (g.r + 6), Math.sin(a1) * (g.r + 6));
      ctx.lineTo(Math.cos(a1) * (g.r - 6), Math.sin(a1) * (g.r - 6));
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, g.r - 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// The orrery: concentric orbit rings, three planet arms, a brass hub.
function drawOrrery(ctx, G) {
  const o = ORRERY;
  ctx.strokeStyle = 'rgba(201,162,39,0.5)';
  ctx.lineWidth = 2;
  for (const r of [48, 74, 100]) {
    ctx.beginPath();
    ctx.arc(o.x, o.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of G.orrery.planets) {
    const px = o.x + Math.cos(p.angle) * p.orbit;
    const py = o.y + Math.sin(p.angle) * p.orbit;
    ctx.strokeStyle = 'rgba(201,162,39,0.7)';
    ctx.beginPath();
    ctx.moveTo(o.x, o.y);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(px, py, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // Brass hub with a halo when ECLIPSE is live.
  if (G.orrery.eclipse) {
    const glow = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, 90);
    glow.addColorStop(0, 'rgba(255,215,106,0.85)');
    glow.addColorStop(1, 'rgba(255,215,106,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 90, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = BRASS;
  ctx.beginPath();
  ctx.arc(o.x, o.y, o.hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0a0a12';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('☉', o.x, o.y + 1);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('ORRERY', o.x, o.y - 128);
}

function drawRamps(ctx, G) {
  for (const key of ['orbit', 'comet']) {
    const r = RAMPS[key];
    const lit = key === 'orbit' ? G.rampFlash.orbit > 0 : (G.rampFlash.comet > 0 || G.cometLit);
    const jackpot = key === 'comet' && G.orrery.eclipse;
    ctx.save();
    ctx.strokeStyle = lit || jackpot ? GOLD : 'rgba(201,162,39,0.55)';
    ctx.lineWidth = lit || jackpot ? 7 : 4;
    if (lit || jackpot) ctx.shadowColor = GOLD, ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(r.x + 10, r.y + r.h);
    ctx.quadraticCurveTo(r.x + r.w / 2, r.y - 30, r.x + r.w - 10, r.y + 20);
    ctx.stroke();
    ctx.restore();
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = lit || jackpot ? GOLD : BRASS;
    ctx.fillText(r.name + ' RAMP', r.x + r.w / 2, r.y + r.h + 22);
    if (key === 'comet') {
      const on = G.orrery.eclipse || G.rampFlash.comet > 0 || G.cometLit;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillStyle = on ? '#fff3c4' : EMBER;
      ctx.fillText(on ? '★ JACKPOT 250,000 ★' : 'JACKPOT 250,000', r.x + r.w / 2, r.y + r.h + 42);
    }
  }
}

function drawStarLanes(ctx, G) {
  STAR_LANES.forEach((lane, i) => {
    const name = CONSTELLATIONS[i];
    const lit = G.orrery.lit[name];
    if (lit) {
      const glow = ctx.createRadialGradient(lane.x, lane.y, 2, lane.x, lane.y, 34);
      glow.addColorStop(0, 'rgba(255,215,106,0.9)');
      glow.addColorStop(1, 'rgba(255,215,106,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lit ? GOLD : EMBER;
    ctx.beginPath();
    ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lit ? '#fff3c4' : BRASS_DIM;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = lit ? '#241a00' : '#8a6d2f';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', lane.x, lane.y);
    ctx.fillStyle = lit ? GOLD : '#7a6234';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(name, lane.x, lane.y + 30);
  });
}

function drawDropTargets(ctx, G) {
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.fillText('O R B I T', 450, 668);
  DROP_TARGETS.forEach((t) => {
    const down = t.down;
    ctx.save();
    ctx.translate(t.x, t.y + (down ? 10 : 0));
    ctx.fillStyle = down ? '#2a1c08' : BRASS;
    ctx.strokeStyle = down ? BRASS_DIM : GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-t.w / 2, -t.h / 2, t.w, t.h, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = down ? '#5c4517' : '#241a00';
    ctx.font = 'bold 16px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(t.letter, 0, 1);
    ctx.restore();
  });
}

function drawBumpers(ctx, G) {
  for (const b of BUMPERS) {
    const flash = G.bumperFlash[b.id] || 0;
    if (flash > 0) {
      ctx.strokeStyle = `rgba(255,215,106,${flash / 8})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 14 - flash, 0, Math.PI * 2);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(b.x - 10, b.y - 12, 4, b.x, b.y, b.r);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(0.55, BRASS);
    grad.addColorStop(1, '#5c4517');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3a2c0c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#241a00';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('250', b.x, b.y);
  }
}

function drawSlingshots(ctx, G) {
  ctx.fillStyle = 'rgba(201,162,39,0.22)';
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  for (const tri of [
    [[150, 1000], [150, 1120], [300, 1060]],
    [[750, 1000], [750, 1120], [600, 1060]],
  ]) {
    ctx.beginPath();
    ctx.moveTo(tri[0][0], tri[0][1]);
    ctx.lineTo(tri[1][0], tri[1][1]);
    ctx.lineTo(tri[2][0], tri[2][1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SLING', 205, 1095);
  ctx.fillText('SLING', 695, 1095);
}

function drawWalls(ctx, G) {
  ctx.strokeStyle = 'rgba(220,180,80,0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(15, 1240);
  ctx.lineTo(15, 120);
  ctx.quadraticCurveTo(15, 20, 120, 15);
  ctx.lineTo(780, 15);
  ctx.quadraticCurveTo(885, 20, 885, 120);
  ctx.lineTo(885, 1240);
  ctx.stroke();
  // Plunger divider.
  ctx.beginPath();
  ctx.moveTo(815, 150);
  ctx.lineTo(815, 1060);
  ctx.lineTo(800, 1120);
  ctx.stroke();
  // Apron: the brass plate at the bottom, with the game title.
  ctx.fillStyle = '#14100a';
  ctx.fillRect(15, 1245, 870, 55);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.strokeRect(15, 1245, 870, 55);
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('O R R E R Y', 450, 1264);
  ctx.font = '11px sans-serif';
  ctx.fillStyle = '#9a7f3a';
  ctx.fillText('CLOCKWORK OBSERVATORY  ·  Z / ← LEFT FLIPPER   ·   / → RIGHT FLIPPER   ·   ↓ PLUNGE   ·   N NUDGE', 450, 1288);
  // Drain label between the flippers.
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('DRAIN', 450, 1240);
}

function drawPlunger(ctx, G) {
  const p = G.plunger;
  // Skill-shot bands up the lane.
  const bands = [
    { y: 300, pts: '25,000', hot: p.power > 0.55 && p.power < 0.8 },
    { y: 420, pts: '10,000', hot: p.power > 0.3 && p.power < 0.55 },
    { y: 540, pts: '5,000', hot: p.power > 0.05 && p.power < 0.3 },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.hot ? GOLD : EMBER;
    ctx.fillRect(LANE.dividerX + 6, b.y, 64, 10);
    ctx.fillStyle = b.hot ? '#fff3c4' : '#8a6d2f';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(b.pts, LANE.dividerX + 10, b.y - 6);
  }
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SKILL SHOT', 850, 270);
  // Plunger spring, compressed by power.
  const comp = p.power * 46;
  ctx.fillStyle = BRASS;
  ctx.fillRect(838, 1150 - comp, 24, 60 + comp);
  ctx.fillStyle = '#241a00';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('▼', 850, 1145 - comp);
}

function drawFlippers(ctx, G) {
  for (const key of ['left', 'right']) {
    const f = G.flippers[key];
    const tip = f.tip();
    ctx.save();
    ctx.strokeStyle = f.flash > 0 ? '#fff3c4' : BRASS;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    if (f.flash > 0) ctx.shadowColor = GOLD, ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(f.px, f.py);
    ctx.lineTo(tip.x, tip.y);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#241a00';
    ctx.beginPath();
    ctx.arc(f.px, f.py, 10, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBalls(ctx, G) {
  for (const ball of G.balls) {
    if (!ball.active) continue;
    // Curved motion trail.
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const a = (i / ball.trail.length) * 0.45;
      ctx.fillStyle = `rgba(255,215,106,${a})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, ball.r * (0.35 + 0.65 * (i / ball.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
    const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 5, 2, ball.x, ball.y, ball.r);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, '#ffd76a');
    grad.addColorStop(1, '#b8860b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawPopups(ctx, G) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of G.popups) {
    const a = Math.max(0, p.life / 45);
    ctx.globalAlpha = a;
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(p.text, p.x, p.y - (45 - p.life) * 0.7);
  }
  ctx.globalAlpha = 1;
}
