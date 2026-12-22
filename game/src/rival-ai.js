// rival-ai.js — the seven rival drivers. Each aims at a point on the
// centreline ahead of itself with its own line offset, drifts the sharp
// corners to charge its own morph, uses items, and rubber-bands gently
// so the pack stays a pack and comebacks stay possible.

import { trackPointAt, SAMPLE_COUNT, TRACK } from './track-layout.js';
import { kartSpeed } from './kart-physics.js';

export const RIVAL_ROSTER = [
  { name: 'VEX', colour: '#e63946', accent: '#ffd23f' },
  { name: 'MIRA', colour: '#4361ee', accent: '#ffffff' },
  { name: 'SOLO', colour: '#f77f00', accent: '#14213d' },
  { name: 'PIP', colour: '#2a9d8f', accent: '#ffe8d6' },
  { name: 'JUNO', colour: '#9d4edd', accent: '#80ffdb' },
  { name: 'BRAM', colour: '#06d6a0', accent: '#073b4c' },
  { name: 'TESS', colour: '#ef476f', accent: '#fff3b0' },
];

function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

// rivalInput: the same input shape the player's keyboard produces, so
// rivals obey exactly the physics the player does.
export function rivalInput(kart, player, dt) {
  const speed = kartSpeed(kart);
  const lookAhead = 0.014 + Math.min(0.02, speed / 26000);
  const here = (kart.nearIndex || 0) / SAMPLE_COUNT;

  // A winged rival takes the dirt shortcut through the hairpin.
  let target;
  if (kart.morphStage >= 2 && here > 0.185 && here < 0.24) {
    target = trackPointAt(0.335, kart.aiOffset * 0.4);
  } else {
    target = trackPointAt(here + lookAhead, kart.aiOffset);
  }
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const error = angleWrap(desired - kart.angle);
  const steer = Math.max(-1, Math.min(1, error * 2.4));

  // Corner sharpness ahead decides drifting and lifting off.
  const aheadSample = TRACK[(kart.nearIndex + 26) % SAMPLE_COUNT];
  const bend = Math.abs(angleWrap(aheadSample.angle - kart.angle));
  const drifting = bend > 0.55 && speed > 230 && Math.abs(error) > 0.18;

  // Gentle rubber-banding around the player's progress.
  const gap = kart.totalProgress - player.totalProgress;
  let throttle = 0.97 * kart.aiSkill;
  if (gap > 0.09) throttle *= 0.93;
  if (gap < -0.09) throttle *= 1.05;
  if (bend > 1.05 && speed > 340) throttle *= 0.72;

  // A rival facing the wrong way after a spin reverses out of trouble.
  const facingWrong = Math.abs(error) > 2.4 && speed < 60;
  kart.itemTimer -= dt;

  return {
    throttle: facingWrong ? 0 : throttle,
    brake: facingWrong ? 1 : 0,
    steer: facingWrong ? -steer : steer,
    drift: drifting,
    useItem: kart.item !== null && kart.itemTimer <= 0,
  };
}
