// physics.js — fixed-timestep ball physics for ORRERY.
// One job: move the ball, resolve it against walls and round bumpers.
// Gravity pulls the ball down the table; substeps keep fast balls from
// tunnelling through thin walls; restitution sets how lively bounces feel.
export const GRAVITY = 0.32;
export const RESTITUTION = 0.42;
export const SUBSTEPS = 4;
export const BALL_RADIUS = 11;
export const MAX_SPEED = 24;

// Advance one ball one frame: SUBSTEPS small moves, gravity each substep.
export function stepPhysics(ball, colliders, dt = 1) {
  const h = dt / SUBSTEPS;
  for (let s = 0; s < SUBSTEPS; s++) {
    ball.vy += GRAVITY * h;
    ball.x += ball.vx * h;
    ball.y += ball.vy * h;
    collideSegments(ball, colliders.segments);
    collideCircles(ball, colliders.circles);
    const sp = Math.hypot(ball.vx, ball.vy);
    if (sp > MAX_SPEED) {
      ball.vx = (ball.vx / sp) * MAX_SPEED;
      ball.vy = (ball.vy / sp) * MAX_SPEED;
    }
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 26) ball.trail.shift();
}

// Circle vs line segment: push the ball out and reflect velocity.
export function collideSegments(ball, segments) {
  for (const seg of segments) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len2 = dx * dx + dy * dy || 1;
    let t = ((ball.x - seg.x1) * dx + (ball.y - seg.y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = seg.x1 + dx * t;
    const cy = seg.y1 + dy * t;
    const ox = ball.x - cx;
    const oy = ball.y - cy;
    const d = Math.hypot(ox, oy);
    if (d < ball.r && d > 0.0001) {
      const nx = ox / d;
      const ny = oy / d;
      ball.x = cx + nx * ball.r;
      ball.y = cy + ny * ball.r;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const rest = seg.rest ?? RESTITUTION;
        ball.vx -= (1 + rest) * vn * nx;
        ball.vy -= (1 + rest) * vn * ny;
      }
    }
  }
}

// Circle vs circle (pop bumpers, orrery hub): bouncy, with a kick.
export function collideCircles(ball, circles) {
  for (const c of circles) {
    const ox = ball.x - c.x;
    const oy = ball.y - c.y;
    const d = Math.hypot(ox, oy);
    const min = ball.r + c.r;
    if (d < min && d > 0.0001) {
      const nx = ox / d;
      const ny = oy / d;
      ball.x = c.x + nx * min;
      ball.y = c.y + ny * min;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const rest = c.rest ?? 1.15;
        ball.vx -= (1 + rest) * vn * nx;
        ball.vy -= (1 + rest) * vn * ny;
        if (c.kick) {
          ball.vx += nx * c.kick;
          ball.vy += ny * c.kick;
        }
        if (c.onHit) c.onHit(ball);
      }
    }
  }
}

// Keep a value inside a range.
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
