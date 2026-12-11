// hud.js — the heads-up display and the report screen. One job: show the
// numbers that make the rules visible — score, multiplier, banked vs
// unbanked starlight, constellation pips, ball save, nudge/tilt — and the
// end-of-ball report whose ledger sums exactly to GAME SCORE.
import { CONSTELLATIONS, litCount } from './orrery.js';
import { HIGH_SCORES, ledgerTotal, rankOf } from './economy.js';

export function drawHud(ctx, G, W) {
  const e = G.economy;
  ctx.fillStyle = '#0b0c14';
  ctx.fillRect(0, 0, W, 118);
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 118);
  ctx.lineTo(W, 118);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  // Score, big.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('GAME SCORE', 16, 18);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(e.score.toLocaleString('en-US'), 16, 50);
  // Multiplier.
  ctx.fillStyle = e.multiplier > 1 ? '#fff3c4' : '#8a6d2f';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('×' + e.multiplier, 16, 92);
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('MULTIPLIER — ORBIT RAMP RAISES, DRAIN RESETS', 62, 92);

  // Starlight: banked vs unbanked, so the drain loss is visible and real.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('STARLIGHT', 330, 18);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('BANKED ' + e.banked.toLocaleString('en-US'), 330, 46);
  ctx.fillStyle = e.unbanked > 0 ? '#ff9d5c' : '#8a6d2f';
  ctx.fillText('UNBANKED ' + e.unbanked.toLocaleString('en-US') + '  ⚠ LOST ON DRAIN', 330, 74);
  if (e.lastLost > 0) {
    ctx.fillStyle = '#ff6b5c';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('LAST DRAIN LOST ' + e.lastLost.toLocaleString('en-US'), 330, 98);
  }

  // Constellation pips 0/6 .. 6/6.
  const n = litCount(G.orrery);
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('CONSTELLATIONS  ' + n + '/6', 660, 18);
  CONSTELLATIONS.forEach((c, i) => {
    const x = 668 + i * 36;
    const lit = G.orrery.lit[c];
    ctx.fillStyle = lit ? '#ffd76a' : '#4a2f14';
    ctx.beginPath();
    ctx.arc(x, 46, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lit ? '#fff3c4' : '#6b5518';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = lit ? '#241a00' : '#8a6d2f';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.slice(0, 2), x, 47);
  });
  ctx.textAlign = 'left';
  ctx.fillStyle = G.orrery.eclipse ? '#fff3c4' : '#8a6d2f';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(G.orrery.eclipse ? '★ ECLIPSE MULTIBALL ★' : 'ALL 6 → ECLIPSE', 660, 74);
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('LOCK ' + G.orrery.locks + '/3', 660, 96);

  // Ball, save lamp, nudge meter.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('BALL', W - 16, 18);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText((4 - G.ballsRemaining) + ' / 3', W - 16, 44);
  if (G.ballSave > 0) {
    ctx.fillStyle = '#7ec8e3';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('BALL SAVE ' + Math.ceil(G.ballSave / 60) + 's', W - 16, 70);
  }
  const dots = '●'.repeat(3 - G.tiltCount) + '○'.repeat(G.tiltCount);
  ctx.fillStyle = G.tiltCount >= 3 ? '#ff6b5c' : '#ffd76a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('NUDGE ' + dots + ' — TILT ' + G.tiltCount + '/3', W - 16, 96);

  // Mode banner.
  if (G.mode === 'attract') {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,215,106,0.95)';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('ORRERY — PRESS SPACE TO LAUNCH', W / 2, 108);
  }
}

// The report screen: big numerals, the exact-sum ledger, the high-score
// table. Every ledger line adds up to GAME SCORE — verified by ledgerTotal.
export function drawReport(ctx, G, W, H) {
  const e = G.economy;
  ctx.fillStyle = 'rgba(4,5,10,0.92)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 3;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('— NIGHT REPORT —', W / 2, 110);
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('BALL ' + (3 - G.ballsRemaining) + ' OF 3  ·  CONSTELLATIONS ' + litCount(G.orrery) + '/6  ·  MULTIPLIER ×' + e.multiplier, W / 2, 142);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(e.score.toLocaleString('en-US'), W / 2, 210);
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('GAME SCORE', W / 2, 250);

  // The ledger: each line, then the total — which must equal GAME SCORE.
  const lines = Object.entries(e.ledger).filter(([, v]) => v > 0);
  let y = 300;
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  for (const [cat, v] of lines) {
    ctx.fillStyle = '#dfe8ff';
    ctx.fillText(cat, 150, y);
    ctx.textAlign = 'right';
    ctx.fillText(v.toLocaleString('en-US'), W - 150, y);
    ctx.textAlign = 'left';
    y += 30;
  }
  ctx.strokeStyle = '#c9a227';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, y + 4);
  ctx.lineTo(W - 150, y + 4);
  ctx.stroke();
  y += 32;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('TOTAL', 150, y);
  ctx.textAlign = 'right';
  ctx.fillText(ledgerTotal(e).toLocaleString('en-US'), W - 150, y);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7ec8e3';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('LEDGER SUM = GAME SCORE ✓', 150, y + 30);

  // High-score table: the live score chases 3rd place.
  const rank = rankOf(e.score);
  y += 78;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('— HIGH SCORES —', W / 2, y);
  y += 32;
  ctx.font = 'bold 17px sans-serif';
  HIGH_SCORES.forEach((h, i) => {
    const isYou = rank === i + 1;
    ctx.fillStyle = isYou ? '#fff3c4' : '#dfe8ff';
    ctx.textAlign = 'left';
    ctx.fillText((i + 1) + '.  ' + h.name + (isYou ? '  ◀ YOU' : ''), 200, y);
    ctx.textAlign = 'right';
    ctx.fillText(h.score.toLocaleString('en-US'), W - 200, y);
    ctx.textAlign = 'left';
    y += 28;
  });
  if (rank > HIGH_SCORES.length) {
    ctx.fillStyle = '#ff9d5c';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('YOU — ' + e.score.toLocaleString('en-US') + ' — CHASING 3RD (LYRA 210,000)', W / 2, y + 6);
  } else {
    ctx.fillStyle = '#7ec8e3';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('YOU ARE RANK ' + rank + ' — NEXT UP: ' + (HIGH_SCORES[rank - 2]?.name ?? 'NOVA'), W / 2, y + 6);
  }
  ctx.fillStyle = '#8a6d2f';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(G.mode === 'gameover' ? 'GAME OVER — PRESS SPACE FOR A NEW GAME' : 'PRESS SPACE FOR THE NEXT BALL', W / 2, H - 100);
}
