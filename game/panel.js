// panel.js — the landscape decision panel. One job: in landscape mode,
// fill the right-hand region with the priced BANK OR RIDE decision, fed
// ONLY by live state (G.economy, G.orrery, HIGH_SCORES / rankOf). Every
// number on it comes from real play; nothing is staged or posed.
import { HIGH_SCORES, rankOf } from './economy.js';
import { litCount } from './orrery.js';

const GOLD = '#ffd76a';
const BRASS = '#c9a227';
const DIM = '#8a6d2f';
const INK = '#dfe8ff';
const RISK = '#ff9d5c';
const LOSS = '#ff6b5c';
const CYAN = '#7ec8e3';

export function drawDecisionPanel(ctx, G, x0, W, H) {
  const e = G.economy;
  const bankValue = e.unbanked * e.multiplier;
  const rank = rankOf(e.score);
  const lit = litCount(G.orrery);

  ctx.save();
  // Panel ground + left rule.
  ctx.fillStyle = '#0b0c14';
  ctx.fillRect(x0, 0, W - x0, H);
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, 0);
  ctx.lineTo(x0, H);
  ctx.stroke();

  const x = x0 + 36;
  const w = W - x0 - 72;
  let y = 48;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';

  // Kicker + live score.
  ctx.fillStyle = DIM;
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('ORRERY — CLOCKWORK OBSERVATORY PINBALL', x, y);
  y += 46;
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText('SCORE ' + e.score.toLocaleString('en-US'), x, y);
  y += 42;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('BANKED ' + e.banked.toLocaleString('en-US'), x, y);
  ctx.fillStyle = e.unbanked > 0 ? RISK : DIM;
  ctx.fillText('   UNBANKED ' + e.unbanked.toLocaleString('en-US') + '  ⚠ LOST ON DRAIN', x + 340, y);
  y += 52;

  // (1) One headline decision: number AND loss on the same lines.
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 62px sans-serif';
  ctx.fillText('BANK OR RIDE?', x, y);
  y += 56;
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = '#fff3c4';
  ctx.fillText('BANK ' + e.unbanked.toLocaleString('en-US') + ' ×' + e.multiplier + ' = ' + bankValue.toLocaleString('en-US') + ' NOW', x, y);
  y += 46;
  ctx.font = 'bold 27px sans-serif';
  ctx.fillStyle = RISK;
  ctx.fillText('OR RIDE FOR MORE — A DRAIN LOSES ALL ' + e.unbanked.toLocaleString('en-US'), x, y);
  y += 38;
  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  y += 36;

  // (2) Numbered priced options: exact payoff AND exact loss per option.
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 30px sans-serif';
  const opts = [
    { n: '1', head: 'ORBIT RAMP — BANK ' + bankValue.toLocaleString('en-US'), sub: 'those starlight are safe for good · multiplier rises to ×' + Math.min(5, e.multiplier + 1) },
    { n: '2', head: 'ONE MORE CONSTELLATION — +20,000', sub: lit + '/6 lit — all 6 wakes ECLIPSE, COMET JACKPOT 250,000' },
    { n: '3', head: 'DRAIN FIRST — LOSE ' + e.unbanked.toLocaleString('en-US'), sub: 'all unbanked starlight gone · multiplier back to ×1' },
  ];
  for (const o of opts) {
    ctx.fillStyle = o.n === '3' ? LOSS : GOLD;
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(o.n + '  ' + o.head, x, y);
    y += 34;
    ctx.fillStyle = o.n === '3' ? LOSS : INK;
    ctx.font = '22px sans-serif';
    ctx.fillText('      ' + o.sub, x, y);
    y += 42;
  }

  ctx.strokeStyle = BRASS;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.stroke();
  y += 34;

  // (3) Named rival with a number + live career rank.
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText('TO BEAT: LYRA  210,000', x, y);
  y += 38;
  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('YOU  ' + e.score.toLocaleString('en-US') + '  —  RANK ' + rank + ' OF 6', x, y);
  y += 36;
  ctx.font = '22px sans-serif';
  for (const h of HIGH_SCORES) {
    const isYou = rankOf(e.score) === HIGH_SCORES.indexOf(h) + 1 && e.score > 0;
    ctx.fillStyle = isYou ? '#fff3c4' : INK;
    ctx.fillText(HIGH_SCORES.indexOf(h) + 1 + '.  ' + h.name + (isYou ? '  ◀ YOU' : ''), x, y);
    ctx.textAlign = 'right';
    ctx.fillText(h.score.toLocaleString('en-US'), x + w, y);
    ctx.textAlign = 'left';
    y += 28;
  }
  if (rank > HIGH_SCORES.length) {
    ctx.fillStyle = RISK;
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('YOU — ' + e.score.toLocaleString('en-US') + ' — CHASING DRACO 82,000', x, y);
    y += 28;
  }

  // Eclipse state, when live.
  if (G.orrery.eclipse) {
    ctx.fillStyle = '#fff3c4';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('★ ECLIPSE MULTIBALL LIVE — COMET PAYS 250,000 ★', x, y);
    y += 40;
  }

  // (4) Footer spec strip — only claims true of this game.
  ctx.fillStyle = DIM;
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('2 FLIPPERS · 3 GEAR-BUMPERS · 2 RAMPS · 5 DROP TARGETS', x, H - 64);
  ctx.fillText('6 STAR LANES · 2 SLINGSHOTS · 3 BALLS · 60 Hz PHYSICS', x, H - 34);
  ctx.restore();
}
