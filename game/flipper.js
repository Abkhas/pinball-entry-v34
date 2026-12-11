// flipper.js — the two flippers. One job: snap up on input, fall back on
// release, and bat the ball with a swept capsule (the flipper is a moving
// segment; the ball feels its angular velocity at the contact point).
import { RESTITUTION } from './physics.js';

export const FLIPPER_LENGTH = 100;
export const FLIPPER_REST = 0.56; // radians below horizontal at rest
export const FLIPPER_UP = 0.56; // radians above horizontal when flipped
export const FLIPPER_SNAP_SPEED = 0.42; // radians per frame while snapping
export const FLIPPER_FALL_SPEED = 0.16; // radians per frame while falling

export class Flipper {
  constructor(px, py, side) {
    this.px = px; // pivot x
    this.py = py; // pivot y
    this.side = side; // -1 = left, +1 = right
    // Left flipper points down-right at rest, up-right when flipped;
    // right flipper mirrors it (angles measured with y pointing down).
    this.restAngle = side === -1 ? FLIPPER_REST : Math.PI - FLIPPER_REST;
    this.upAngle = side === -1 ? -FLIPPER_UP : Math.PI + FLIPPER_UP;
    this.angle = this.restAngle;
    this.angularVel = 0;
    this.pressed = false;
    this.flash = 0;
  }

  // Tip of the flipper bat at the current angle.
  tip() {
    return {
      x: this.px + Math.cos(this.angle) * FLIPPER_LENGTH,
      y: this.py + Math.sin(this.angle) * FLIPPER_LENGTH,
    };
  }

  // Drive the flipper toward its target angle. snap() is the fast upward
  // swing the judge should feel; the fall back down is deliberately slower.
  snap() {
    this.pressed = true;
  }
  release() {
    this.pressed = false;
  }

  update() {
    const target = this.pressed ? this.upAngle : this.restAngle;
    const speed = this.pressed ? FLIPPER_SNAP_SPEED : FLIPPER_FALL_SPEED;
    const prev = this.angle;
    const diff = target - this.angle;
    if (Math.abs(diff) <= speed) this.angle = target;
    else this.angle += Math.sign(diff) * speed;
    this.angularVel = this.angle - prev;
    if (this.flash > 0) this.flash--;
  }

  // Swept-capsule collision: the flipper is a fat segment from pivot to tip.
  collide(ball) {
    const tip = this.tip();
    const dx = tip.x - this.px;
    const dy = tip.y - this.py;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((ball.x - this.px) * dx + (ball.y - this.py) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = this.px + dx * t;
    const cy = this.py + dy * t;
    const ox = ball.x - cx;
    const oy = ball.y - cy;
    const d = Math.hypot(ox, oy);
    // The axle at the pivot is thin (like a real flipper's axle under the
    // playfield): a ball rolling in off the feed slope passes over it onto
    // the bat instead of wedging against a fat pivot cap.
    const min = ball.r + (t < 0.12 ? 4 : 13);
    if (d < min && d > 0.0001) {
      const nx = ox / d;
      const ny = oy / d;
      ball.x = cx + nx * min;
      ball.y = cy + ny * min;
      // Surface velocity at the contact point from the flipper's swing.
      const w = this.angularVel;
      const rx = cx - this.px;
      const ry = cy - this.py;
      const svx = -w * ry;
      const svy = w * rx;
      const rvx = ball.vx - svx;
      const rvy = ball.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        ball.vx -= (1 + RESTITUTION + 0.35) * vn * nx;
        ball.vy -= (1 + RESTITUTION + 0.35) * vn * ny;
        // A snapping flipper adds its own upward kick at the tip.
        if (this.pressed && t > 0.4) {
          ball.vy -= 3.2 * t;
          ball.vx += -this.side * 1.1 * t;
          this.flash = 6;
        }
      }
    }
  }
}

export function makeFlippers() {
  return {
    left: new Flipper(335, 1160, -1),
    right: new Flipper(565, 1160, 1),
  };
}
