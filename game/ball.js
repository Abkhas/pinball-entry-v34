// ball.js — the comet ball. One job: hold the ball's state and spawn it
// in the plunger lane, in play, or as an extra multiball ball.
import { BALL_RADIUS } from './physics.js';

export function makeBall() {
  return {
    x: 850,
    y: 1150,
    vx: 0,
    vy: 0,
    r: BALL_RADIUS,
    active: false,
    inLane: true, // sitting in the plunger lane, waiting for launch
    trail: [],
    airTime: 0, // frames since it last touched a flipper (for "mid-air" reads)
  };
}

// Put a ball in the plunger lane, ready for a skill shot.
export function spawnBall(ball) {
  ball.x = 850;
  ball.y = 1180;
  ball.vx = 0;
  ball.vy = 0;
  ball.active = true;
  ball.inLane = true;
  ball.trail = [];
  ball.airTime = 0;
  return ball;
}

// Drop an extra ball onto the table for ECLIPSE multiball.
export function spawnMultiballBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = (Math.random() - 0.5) * 4;
  ball.vy = -6;
  ball.active = true;
  ball.inLane = false;
  ball.trail = [];
  ball.airTime = 0;
  return ball;
}

// Is the ball below the flippers, in the drain?
export function isDrained(ball) {
  return ball.y > 1300;
}
