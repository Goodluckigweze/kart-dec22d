// kart-physics.js — driving, drifting and the Wingmorph itself.
// Holding drift through a corner charges the morph meter and the kart
// physically transforms in three stages: fat grip wheels, then unfolding
// wings, then a full wing-and-rocket form. Each stage is drawn on the
// kart and each one changes how it drives, so the mechanic is the kart.

import { surfaceAt } from './track-layout.js';

// MORPH_STAGES: what each transformation does to the kart. Wing stages
// glide over dirt and grass instead of bogging down, which opens the
// hairpin shortcut, but the wide wing turns slower at full stretch.
export const MORPH_STAGES = [
  { name: 'STOCK', grip: 7.5, topSpeed: 395, accel: 300, turn: 2.55, wheel: 1.0, wing: 0.0 },
  { name: 'GRIP WHEELS', grip: 11.0, topSpeed: 415, accel: 340, turn: 2.95, wheel: 1.45, wing: 0.15 },
  { name: 'WINGS OUT', grip: 8.5, topSpeed: 455, accel: 360, turn: 2.7, wheel: 1.25, wing: 0.65 },
  { name: 'FULL WINGMORPH', grip: 7.0, topSpeed: 500, accel: 400, turn: 2.45, wheel: 1.1, wing: 1.0 },
];

export function morphStageOf(meter) {
  if (meter >= 85) return 3;
  if (meter >= 55) return 2;
  if (meter >= 25) return 1;
  return 0;
}

// createKart: one racer on the grid, player or rival.
export function createKart(name, colour, accent, slot, isPlayer) {
  return {
    name, colour, accent, slot, isPlayer,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0,
    morphMeter: 0, morphStage: 0, morphVisual: 0,
    drifting: false, driftCharge: 0, boostTime: 0, spinTime: 0,
    shieldTime: 0, item: null, coins: 0, lap: 1, progress: 0,
    totalProgress: -slot * 0.001, position: slot + 1, finished: false,
    finishTime: 0, surface: 'asphalt', offTrackTime: 0, events: [],
    aiOffset: 0, aiSkill: 1, itemTimer: 3 + slot, stuckTime: 0,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

// spinKart: a hit spins the kart exactly once — one full turn, speed
// scrubbed, control back as the nose comes round. A shield eats the hit.
export function spinKart(kart, cause) {
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.events.push('shield-pop');
    return false;
  }
  if (kart.spinTime > 0) return false;
  kart.spinTime = 0.85;
  kart.morphMeter = Math.max(0, kart.morphMeter - 30);
  kart.events.push('spin:' + cause);
  return true;
}

// updateKart: one physics step. `input` is { throttle, brake, steer,
// drift } with steer in -1..1; the player and every rival share this code.
export function updateKart(kart, input, dt) {
  const surface = surfaceAt(kart.x, kart.y);
  kart.surface = surface.kind;
  kart.nearIndex = surface.near.index;
  const stage = MORPH_STAGES[kart.morphStage];
  const speed = kartSpeed(kart);
  const forwardX = Math.cos(kart.angle), forwardY = Math.sin(kart.angle);
  let forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += (Math.PI * 2 / 0.85) * dt;
    kart.vx *= Math.max(0, 1 - 3.2 * dt);
    kart.vy *= Math.max(0, 1 - 3.2 * dt);
    kart.drifting = false;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    settleMorph(kart, dt);
    return;
  }

  // Steering bites harder as speed builds, and drifting swings the nose.
  const wantDrift = input.drift && Math.abs(input.steer) > 0.15 && forwardSpeed > 150;
  if (wantDrift && !kart.drifting) kart.driftCharge = 0;
  if (!wantDrift && kart.drifting && kart.driftCharge > 0.45) {
    // Releasing a held drift fires the stored charge as a boost.
    kart.boostTime = Math.max(kart.boostTime, Math.min(1.5, kart.driftCharge * 0.55));
    kart.events.push('drift-boost');
  }
  kart.drifting = wantDrift;
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 190);
  const turnRate = stage.turn * (kart.drifting ? 1.45 : 1) * speedFactor;
  kart.angle += input.steer * turnRate * dt * (forwardSpeed < -5 ? -1 : 1);

  // The morph meter: drifting charges it, cruising lets it cool slowly.
  if (kart.drifting) {
    kart.driftCharge += dt;
    kart.morphMeter = Math.min(100, kart.morphMeter + 19 * dt);
    if (Math.random() < 0.75) kart.events.push('drift-smoke');
  } else {
    kart.morphMeter = Math.max(0, kart.morphMeter - 3.4 * dt);
  }

  // Top speed by surface: wings glide where wheels bog down.
  const gliding = kart.morphStage >= 2;
  let topSpeed = stage.topSpeed + Math.min(42, kart.coins * 3);
  if (surface.kind === 'grass' && !gliding) topSpeed = Math.min(topSpeed, 165);
  if (surface.kind === 'dirt' && !gliding) topSpeed = Math.min(topSpeed, 215);
  if (surface.kind !== 'asphalt') kart.offTrackTime += dt; else kart.offTrackTime = 0;
  if (kart.boostTime > 0) {
    kart.boostTime -= dt;
    topSpeed += 165;
    kart.events.push('boost-flame');
  }

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  forwardSpeed = kart.vx * fx + kart.vy * fy;
  let lateralSpeed = -kart.vx * fy + kart.vy * fx;

  if (input.throttle > 0) {
    const push = stage.accel * input.throttle * (forwardSpeed < topSpeed ? 1 : 0.12);
    kart.vx += fx * push * dt;
    kart.vy += fy * push * dt;
  }
  if (input.brake > 0) {
    const brakePower = forwardSpeed > 30 ? 520 : 190;
    kart.vx -= fx * brakePower * input.brake * dt;
    kart.vy -= fy * brakePower * input.brake * dt;
  }
  // Rolling drag, stronger off the asphalt unless the wings are carrying.
  const drag = surface.kind === 'asphalt' || gliding ? 0.32 : 0.95;
  kart.vx *= Math.max(0, 1 - drag * dt * (speed > topSpeed ? 2.6 : 1));
  kart.vy *= Math.max(0, 1 - drag * dt * (speed > topSpeed ? 2.6 : 1));

  // Grip kills sideways slide; drifting deliberately keeps some of it.
  forwardSpeed = kart.vx * fx + kart.vy * fy;
  lateralSpeed = -kart.vx * fy + kart.vy * fx;
  const grip = kart.drifting ? 2.1 : stage.grip;
  lateralSpeed *= Math.exp(-grip * dt);
  kart.vx = fx * forwardSpeed - fy * lateralSpeed;
  kart.vy = fy * forwardSpeed + fx * lateralSpeed;

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;
  settleMorph(kart, dt);
}

// settleMorph: stage changes are events (the HUD and audio announce them)
// and morphVisual eases toward the stage so wings unfold, not snap.
function settleMorph(kart, dt) {
  const stage = morphStageOf(kart.morphMeter);
  if (stage !== kart.morphStage) {
    kart.morphStage = stage;
    kart.events.push('morph:' + stage);
  }
  const target = MORPH_STAGES[stage].wing;
  kart.morphVisual += (target - kart.morphVisual) * Math.min(1, 5 * dt);
}
