// orrery.js — the clockwork orrery and the constellations. One job: track
// which of the six constellations are lit, spin the planet arms, and fire
// ECLIPSE multiball when the sky is complete.
import { STAR_LANES } from './table.js';

export const CONSTELLATIONS = ['LYRA', 'ORION', 'CYGNUS', 'PERSEUS', 'AQUILA', 'DRACO'];

// The orrery's three planet arms, each turning at its own rate around the hub.
export const PLANETS = [
  { orbit: 48, angle: 0.4, speed: 0.011, size: 9, color: '#e8b64c' },
  { orbit: 74, angle: 2.4, speed: -0.007, size: 12, color: '#7ec8e3' },
  { orbit: 100, angle: 4.4, speed: 0.004, size: 8, color: '#e37e7e' },
];

export function makeOrrery() {
  return {
    lit: Object.fromEntries(CONSTELLATIONS.map((c) => [c, false])),
    planets: PLANETS.map((p) => ({ ...p })),
    eclipse: false, // ECLIPSE wizard mode is live
    eclipseBalls: 0, // multiball balls already spawned this eclipse
    locks: 0, // LOCK lamps lit toward the next eclipse
    flash: 0, // frame counter for the completion flash
  };
}

export function litCount(orrery) {
  return CONSTELLATIONS.filter((c) => orrery.lit[c]).length;
}

export function allLit(orrery) {
  return litCount(orrery) === CONSTELLATIONS.length;
}

// Light the constellation whose star lane the ball just crossed.
// Returns the constellation name, or null when it was already lit.
export function lightConstellation(orrery, laneIndex) {
  const name = STAR_LANES[laneIndex].name;
  if (orrery.lit[name]) return null;
  orrery.lit[name] = true;
  orrery.flash = 30;
  return name;
}

// Spin the planet arms one frame.
export function spinOrrery(orrery) {
  for (const p of orrery.planets) p.angle += p.speed;
  if (orrery.flash > 0) orrery.flash--;
}

// Light the next unlit constellation in order (the ORBIT ramp charges the
// orrery one star at a time). Returns the name lit, or null when all lit.
export function lightNextConstellation(orrery) {
  for (const c of CONSTELLATIONS) {
    if (!orrery.lit[c]) {
      orrery.lit[c] = true;
      orrery.flash = 30;
      return c;
    }
  }
  return null;
}

// Start ECLIPSE: 3-ball multiball, jackpot lane blazing. Called once when
// the sixth constellation lights. Returns true when it fired.
export function startEclipse(orrery) {
  if (orrery.eclipse || !allLit(orrery)) return false;
  orrery.eclipse = true;
  orrery.eclipseBalls = 1; // the ball in play counts as the first
  orrery.locks = 3;
  orrery.flash = 90;
  return true;
}

// End ECLIPSE when the last multiball ball drains: the sky resets so the
// player can chase it again on the next ball.
export function endEclipse(orrery) {
  orrery.eclipse = false;
  orrery.eclipseBalls = 0;
  orrery.locks = 0;
  for (const c of CONSTELLATIONS) orrery.lit[c] = false;
}
