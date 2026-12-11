// table.js — the observatory table's geometry. One job: define every wall,
// bumper, lane, ramp mouth and drop target, and the sensors that notice
// when the ball crosses one. Playfield is 900 wide, 1300 tall; the HUD
// strip sits above it in main.js, so all y values here are playfield-local.
export const TABLE_W = 900;
export const TABLE_H = 1300;

export const BUMPERS = [
  { x: 320, y: 430, r: 36, rest: 1.05, kick: 2.0, id: 'gear-a' },
  { x: 450, y: 350, r: 36, rest: 1.05, kick: 2.0, id: 'gear-b' },
  { x: 580, y: 430, r: 36, rest: 1.05, kick: 2.0, id: 'gear-c' },
];

export const ORRERY = { x: 450, y: 185, ringR: 105, hubR: 26 };

// Six star lanes (rollovers) across the mid-table; each lights one
// constellation. x positions spread the table so every lane is a real shot.
export const STAR_LANES = [
  { x: 185, y: 560, r: 24, name: 'LYRA' },
  { x: 295, y: 560, r: 24, name: 'ORION' },
  { x: 405, y: 560, r: 24, name: 'CYGNUS' },
  { x: 495, y: 560, r: 24, name: 'PERSEUS' },
  { x: 605, y: 560, r: 24, name: 'AQUILA' },
  { x: 715, y: 560, r: 24, name: 'DRACO' },
];

// Drop-target bank spelling O-R-B-I-T.
export const DROP_TARGETS = ['O', 'R', 'B', 'I', 'T'].map((letter, i) => ({
  letter,
  x: 255 + i * 80,
  y: 700,
  w: 56,
  h: 26,
  down: false,
}));

// Ramp mouths: a ball entering fast and upward rides the ramp.
export const RAMPS = {
  orbit: { name: 'ORBIT', x: 60, y: 300, w: 90, h: 210, exitX: 700, exitY: 420 },
  comet: { name: 'COMET', x: 750, y: 300, w: 90, h: 210, exitX: 200, exitY: 420 },
};

// Plunger lane divider: ball launches up the right lane, curves over the
// top into play. The lane exit zone is where the curve hands it over.
export const LANE = { dividerX: 815, topY: 150, ballX: 850 };

// Wall segments: [x1, y1, x2, y2, restitution]. The outer shell, the
// plunger divider, the slingshots, the inlane/outlane guides and the
// drop-target shelf. Built once, read by physics every substep.
export function buildWalls() {
  const S = (x1, y1, x2, y2, rest) => ({ x1, y1, x2, y2, rest });
  const walls = [
    // Outer shell (top arc approximated with three chords).
    S(15, 700, 15, 120), S(15, 120, 90, 35), S(90, 35, 300, 15), S(300, 15, 600, 15),
    S(600, 15, 810, 35), S(810, 35, 885, 120), S(885, 120, 885, 1240),
    S(15, 120, 15, 1240),
    // Plunger lane divider (top open: the lane curves over at y < 150).
    S(815, 150, 815, 1060), S(815, 1060, 800, 1120),
    // Plunger lane floor: the ball rests here, under the spring.
    S(812, 1200, 885, 1200),
    // Inlane feed slopes: from the slingshot bottoms they run down and END
    // in mid-air above the flippers, so the ball goes airborne over the
    // flipper axle and lands on the bat — it never wedges against the
    // pivot, and it never parks in a bottom corner (there is no floor
    // down there now; the outlanes, outboard of the slingshot dividers,
    // are open below and drain as they should).
    S(150, 1100, 300, 1130), S(750, 1100, 600, 1130),
    // Left slingshot triangle.
    S(150, 1000, 150, 1100), S(150, 1000, 300, 1060), S(300, 1060, 300, 1130),
    // Right slingshot triangle.
    S(750, 1000, 750, 1100), S(750, 1000, 600, 1060), S(600, 1060, 600, 1130),
    // Outlane guides: outer lanes feed the drain, inner lanes feed flippers.
    S(70, 900, 150, 1000), S(830, 900, 750, 1000),
    S(120, 880, 185, 980), S(780, 880, 715, 980),
    // Drop-target shelf, peaked in the middle so a ball landing on it
    // rolls off to the sides instead of parking (targets hang below it).
    S(230, 702, 450, 672), S(670, 702, 450, 672),
    // Bumper corral: keeps balls bouncing among the gear-bumpers.
    S(210, 300, 210, 520), S(690, 300, 690, 520),
  ];
  return walls;
}

// Sensor checks, run once per frame after physics. Each returns true on a
// fresh crossing so the caller can award it once.
export function inRect(ball, r) {
  return ball.x > r.x && ball.x < r.x + r.w && ball.y > r.y && ball.y < r.y + r.h;
}

export function hitCircle(ball, c) {
  const dx = ball.x - c.x;
  const dy = ball.y - c.y;
  return dx * dx + dy * dy < (ball.r + c.r) * (ball.r + c.r);
}

export function hitDropTarget(ball, t) {
  return (
    ball.x > t.x - t.w / 2 && ball.x < t.x + t.w / 2 &&
    ball.y > t.y - t.h / 2 - 6 && ball.y < t.y + t.h / 2 + 6
  );
}
