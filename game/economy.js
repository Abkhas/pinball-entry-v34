// economy.js — starlight, multiplier and the score ledger. One job: every
// point in the game flows through addScore(), so the ledger on the report
// screen always sums exactly to GAME SCORE. Starlight is score fuel with
// real loss: unbanked starlight is LOST on drain, banked starlight stays.
export const MULTIPLIER_MAX = 5;

export function makeEconomy() {
  return {
    score: 0,
    multiplier: 1,
    banked: 0, // starlight safely banked (never lost)
    unbanked: 0, // starlight at risk (lost on drain)
    lastLost: 0, // starlight lost on the most recent drain
    ledger: {
      BUMPERS: 0,
      RAMPS: 0,
      LANES: 0,
      TARGETS: 0,
      'SKILL SHOT': 0,
      CONSTELLATIONS: 0,
      'ECLIPSE JACKPOT': 0,
      'BANKED STARLIGHT': 0,
    },
  };
}

// Every point in the game enters here. pts are already multiplied by the
// caller where the multiplier applies; category must be a ledger key.
export function addScore(economy, category, pts) {
  economy.score += pts;
  economy.ledger[category] = (economy.ledger[category] ?? 0) + pts;
  return pts;
}

// The ledger's lines sum exactly to GAME SCORE — the report screen proves it.
export function ledgerTotal(economy) {
  return Object.values(economy.ledger).reduce((a, b) => a + b, 0);
}

// Starlight earned by a shot: it sits unbanked until the ORBIT ramp banks it.
export function earnStarlight(economy, amount) {
  economy.unbanked += amount;
}

// Bank all unbanked starlight at its face value, times the multiplier.
export function bankStarlight(economy) {
  const value = economy.unbanked * economy.multiplier;
  if (value <= 0) return 0;
  economy.banked += economy.unbanked;
  economy.unbanked = 0;
  addScore(economy, 'BANKED STARLIGHT', value);
  return value;
}

// Drain: the fragile streak breaks. Multiplier resets, unbanked starlight
// is lost, and the loss is reported so the HUD can show it.
export function onDrain(economy) {
  economy.lastLost = economy.unbanked;
  economy.unbanked = 0;
  economy.multiplier = 1;
  return economy.lastLost;
}

// The ORBIT ramp raises the multiplier one step, to a ceiling of x5.
export function raiseMultiplier(economy) {
  if (economy.multiplier < MULTIPLIER_MAX) economy.multiplier += 1;
  return economy.multiplier;
}

// The game's built-in high-score table: five distinct names spanning a 10x
// range. A good run lands near 150,000-270,000, chasing 3rd (LYRA, 210,000).
export const HIGH_SCORES = [
  { name: 'NOVA', score: 850000 },
  { name: 'VEGA', score: 520000 },
  { name: 'LYRA', score: 210000 },
  { name: 'ORION', score: 140000 },
  { name: 'DRACO', score: 82000 },
];

export function rankOf(score) {
  let rank = HIGH_SCORES.length + 1;
  for (let i = 0; i < HIGH_SCORES.length; i++) {
    if (score > HIGH_SCORES[i].score) {
      rank = i + 1;
      break;
    }
  }
  return rank;
}
