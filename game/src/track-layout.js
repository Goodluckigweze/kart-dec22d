// track-layout.js — the Wingmorph Drift circuit: one closed spline, its
// item rows, boost pads, coin arcs, dirt shortcut and scenery placement.
// Everything is placed from the centreline so the minimap, the physics and
// the renderer always agree about where the track is.

export const TRACK_HALF_WIDTH = 118;
export const SAMPLE_COUNT = 480;

// Control points of the closed circuit, driven counter-clockwise from the
// start straight along the bottom. The right side folds into a hairpin,
// the top runs through an S, and the left side drops down a long sweeper.
const CONTROL_POINTS = [
  [-820, 640], [-260, 710], [340, 690], [820, 560], [1040, 260],
  [880, -40], [1060, -420], [780, -720], [280, -610], [-40, -840],
  [-540, -730], [-680, -380], [-1040, -260], [-1140, 140], [-1020, 470],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return {
    x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  };
}

// buildTrackSamples: SAMPLE_COUNT evenly spaced centreline points, each
// with its driving tangent, its left normal and the distance raced so far.
export function buildTrackSamples() {
  const raw = [];
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i + n - 1) % n], p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n], p3 = CONTROL_POINTS[(i + 2) % n];
    for (let s = 0; s < 64; s++) raw.push(catmullRom(p0, p1, p2, p3, s / 64));
  }
  // Resample by arc length so progress fractions mean distance, not points.
  const lengths = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1], b = raw[i % raw.length];
    lengths.push(lengths[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const total = lengths[raw.length];
  const samples = [];
  let cursor = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const want = (i / SAMPLE_COUNT) * total;
    while (cursor < raw.length - 1 && lengths[cursor + 1] < want) cursor++;
    const a = raw[cursor % raw.length], b = raw[(cursor + 1) % raw.length];
    const span = Math.max(1, lengths[cursor + 1] - lengths[cursor]);
    const f = Math.min(1, Math.max(0, (want - lengths[cursor]) / span));
    samples.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, dist: want });
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = samples[(i + SAMPLE_COUNT - 1) % SAMPLE_COUNT];
    const next = samples[(i + 1) % SAMPLE_COUNT];
    const dx = next.x - prev.x, dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / len; samples[i].ty = dy / len;
    samples[i].nx = -samples[i].ty; samples[i].ny = samples[i].tx;
    samples[i].angle = Math.atan2(samples[i].ty, samples[i].tx);
  }
  samples.totalLength = total;
  return samples;
}

export const TRACK = buildTrackSamples();

// trackPointAt: centreline point at a lap fraction, shifted sideways by
// offset (positive = left of the driving direction).
export function trackPointAt(fraction, offset = 0) {
  const wrapped = ((fraction % 1) + 1) % 1;
  const s = TRACK[Math.floor(wrapped * SAMPLE_COUNT) % SAMPLE_COUNT];
  return { x: s.x + s.nx * offset, y: s.y + s.ny * offset, angle: s.angle, sample: s };
}

// nearestSampleIndex: brute force over 480 points is cheap and exact, and
// it never loses a kart that was spun or knocked across the infield.
export function nearestSampleIndex(x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const dx = TRACK[i].x - x, dy = TRACK[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

// The dirt shortcut cuts the right-hand hairpin. On dirt a normal kart
// bogs down; a wing-morphed kart glides over it at full speed, which is
// the whole point of morphing before the hairpin.
export const SHORTCUT = {
  from: trackPointAt(0.205, 0),
  to: trackPointAt(0.335, 0),
  halfWidth: 92,
};

function distanceToSegment(px, py, a, b) {
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = Math.min(1, Math.max(0, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
}

// surfaceAt: 'asphalt' | 'dirt' | 'grass' — the physics reads grip and
// top speed from this, the renderer never has to guess.
export function surfaceAt(x, y) {
  const near = nearestSampleIndex(x, y);
  if (near.distance <= TRACK_HALF_WIDTH) return { kind: 'asphalt', near };
  if (distanceToSegment(x, y, SHORTCUT.from, SHORTCUT.to) <= SHORTCUT.halfWidth) {
    return { kind: 'dirt', near };
  }
  return { kind: 'grass', near };
}

// buildItemBoxes: rows of three glowing boxes across the track, eleven
// rows a lap, so there is always a pickup in sight of the pack.
export function buildItemBoxes() {
  const boxes = [];
  for (let row = 0; row < 11; row++) {
    const fraction = 0.045 + row * 0.09;
    for (const offset of [-62, 0, 62]) {
      const p = trackPointAt(fraction, offset);
      boxes.push({ x: p.x, y: p.y, taken: 0, spin: row * 1.3 + offset });
    }
  }
  return boxes;
}

// buildBoostPads: chevron pads on the exits of the slow corners.
export function buildBoostPads() {
  return [0.13, 0.27, 0.42, 0.56, 0.71, 0.86].map((fraction) => {
    const p = trackPointAt(fraction, 0);
    return { x: p.x, y: p.y, angle: p.angle };
  });
}

// buildCoins: arcs of gold coins on the racing line; each coin is a small
// top-speed bonus, so the line worth learning pays twice.
export function buildCoins() {
  const coins = [];
  for (const start of [0.08, 0.31, 0.5, 0.66, 0.93]) {
    for (let i = 0; i < 6; i++) {
      const p = trackPointAt(start + i * 0.008, Math.sin(i * 1.1) * 55);
      coins.push({ x: p.x, y: p.y, taken: false });
    }
  }
  return coins;
}

// Seeded scatter so every visit to the circuit looks the same.
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// buildScenery: trees, tents and flower beds kept clear of the asphalt,
// plus the grandstand and banner poles beside the start straight.
export function buildScenery() {
  const rand = seededRandom(20261222);
  const trees = [], flowers = [], tents = [];
  let guard = 0;
  while (trees.length < 150 && guard++ < 4000) {
    const x = -1500 + rand() * 3000, y = -1150 + rand() * 2300;
    if (nearestSampleIndex(x, y).distance < TRACK_HALF_WIDTH + 85) continue;
    if (distanceToSegment(x, y, SHORTCUT.from, SHORTCUT.to) < 130) continue;
    trees.push({ x, y, size: 26 + rand() * 30, hue: rand() });
  }
  guard = 0;
  while (flowers.length < 90 && guard++ < 3000) {
    const x = -1450 + rand() * 2900, y = -1100 + rand() * 2200;
    if (nearestSampleIndex(x, y).distance < TRACK_HALF_WIDTH + 26) continue;
    flowers.push({ x, y, colour: ['#ff5d8f', '#ffd23f', '#ffffff', '#c77dff'][flowers.length % 4] });
  }
  for (const fraction of [0.02, 0.36, 0.62, 0.9]) {
    const p = trackPointAt(fraction, TRACK_HALF_WIDTH + 150);
    tents.push({ x: p.x, y: p.y, angle: p.angle, colour: ['#e63946', '#4361ee', '#f77f00', '#2a9d8f'][tents.length] });
  }
  const stand = trackPointAt(0.985, -(TRACK_HALF_WIDTH + 170));
  return { trees, flowers, tents, grandstand: { x: stand.x, y: stand.y, angle: stand.angle } };
}

// gridSlot: where kart number `slot` (0 = pole) waits on the start grid,
// two karts a row, staggered behind the start line at fraction 0.
export function gridSlot(slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -52 : 52;
  const p = trackPointAt(1 - 0.012 - row * 0.011, side);
  return { x: p.x, y: p.y, angle: p.angle };
}
