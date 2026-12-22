// items-and-hazards.js — six pickups, weighted so the back of the pack
// draws the comeback tools. Every item reads before it lands: the acorn
// flies visibly, the oil shines, the shield bubbles, the pepper burns.

import { spinKart } from './kart-physics.js';

// Icons are drawn shapes in the HUD (flame, ring, drop, acorn, magnet,
// wings), named here so the renderer and the banner agree.
export const ITEMS = {
  pepper: { label: 'TURBO PEPPER', icon: 'flame', colour: '#e63946' },
  shield: { label: 'BUBBLE SHIELD', icon: 'ring', colour: '#4cc9f0' },
  oil: { label: 'OIL SLICK', icon: 'drop', colour: '#343a40' },
  acorn: { label: 'HOMING ACORN', icon: 'acorn', colour: '#bc6c25' },
  magnet: { label: 'COIN MAGNET', icon: 'magnet', colour: '#ffd23f' },
  surge: { label: 'MORPH SURGE', icon: 'wings', colour: '#9d4edd' },
};

// rollItem: leaders draw defence, trailers draw comebacks.
export function rollItem(position) {
  const table = position <= 2
    ? ['shield', 'oil', 'pepper', 'magnet', 'oil', 'shield']
    : position <= 5
      ? ['pepper', 'acorn', 'shield', 'surge', 'magnet', 'oil']
      : ['surge', 'acorn', 'pepper', 'pepper', 'surge', 'acorn'];
  return table[Math.floor(Math.random() * table.length)];
}

// useItem: fire the held item; returns a short banner line for the HUD.
export function useItem(kart, race) {
  const item = kart.item;
  if (!item) return null;
  kart.item = null;
  kart.itemTimer = 4 + Math.random() * 5;
  if (item === 'pepper') {
    kart.boostTime = Math.max(kart.boostTime, 1.7);
    kart.events.push('item-boost');
  } else if (item === 'shield') {
    kart.shieldTime = 9;
    kart.events.push('item-shield');
  } else if (item === 'oil') {
    race.oils.push({
      x: kart.x - Math.cos(kart.angle) * 46,
      y: kart.y - Math.sin(kart.angle) * 46,
      age: 0, owner: kart,
    });
    kart.events.push('item-oil');
  } else if (item === 'acorn') {
    const ahead = race.karts
      .filter((other) => other !== kart && !other.finished && other.totalProgress > kart.totalProgress)
      .sort((a, b) => a.totalProgress - b.totalProgress)[0];
    race.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 40,
      y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle, speed: 620, target: ahead || null, owner: kart, age: 0,
    });
    kart.events.push('item-acorn');
  } else if (item === 'magnet') {
    let pulled = 0;
    for (const coin of race.coins) {
      if (!coin.taken && Math.hypot(coin.x - kart.x, coin.y - kart.y) < 520) {
        coin.taken = true;
        pulled++;
      }
    }
    kart.coins = Math.min(14, kart.coins + Math.max(3, pulled));
    kart.events.push('item-magnet');
  } else if (item === 'surge') {
    kart.morphMeter = Math.min(100, kart.morphMeter + 48);
    kart.events.push('item-surge');
  }
  return ITEMS[item].label;
}

// updateHazards: oil ages out, acorns home in, and either one spins a
// kart exactly once through spinKart (a shield pops instead).
export function updateHazards(race, dt) {
  for (const oil of race.oils) {
    oil.age += dt;
    for (const kart of race.karts) {
      if (kart === oil.owner && oil.age < 1.2) continue;
      if (kart.morphStage >= 2) continue; // wings glide clean over oil
      if (Math.hypot(kart.x - oil.x, kart.y - oil.y) < 34) {
        if (spinKart(kart, 'oil')) oil.age = 99;
      }
    }
  }
  race.oils = race.oils.filter((oil) => oil.age < 26);

  for (const shot of race.projectiles) {
    shot.age += dt;
    if (shot.target && !shot.target.finished) {
      const desired = Math.atan2(shot.target.y - shot.y, shot.target.x - shot.x);
      let turn = desired - shot.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      shot.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, turn));
    }
    shot.x += Math.cos(shot.angle) * shot.speed * dt;
    shot.y += Math.sin(shot.angle) * shot.speed * dt;
    for (const kart of race.karts) {
      if (kart === shot.owner || shot.age < 0.25) continue;
      if (Math.hypot(kart.x - shot.x, kart.y - shot.y) < 38) {
        spinKart(kart, 'acorn');
        shot.age = 99;
      }
    }
  }
  race.projectiles = race.projectiles.filter((shot) => shot.age < 6);
}
