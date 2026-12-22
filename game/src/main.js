// main.js — Wingmorph Drift race control: the eight-kart grid, countdown,
// three laps, live positions, pickups, bumps, particles, camera and the
// finish. Driving lives in kart-physics, rivals in rival-ai, items in
// items-and-hazards, and every pixel in the render modules.

import { gridSlot, buildItemBoxes, buildBoostPads, buildCoins, buildScenery, SAMPLE_COUNT, TRACK } from './track-layout.js';
import { createKart, updateKart, kartSpeed, MORPH_STAGES } from './kart-physics.js';
import { RIVAL_ROSTER, rivalInput } from './rival-ai.js';
import { rollItem, useItem, updateHazards, ITEMS } from './items-and-hazards.js';
import { drawGrass, drawShortcut, drawAsphalt, drawPickups, drawScenery } from './render-track.js';
import { drawKart, drawParticles } from './render-karts.js';
import { drawHud, drawTitleScreen, drawCountdown, drawFinishScreen, drawPaused } from './render-hud.js';
import { createInput } from './input-controls.js';
import { createAudio } from './audio-synth.js';

const canvas = document.getElementById('race-canvas');
const ctx = canvas.getContext('2d');
const audio = createAudio();
const TOTAL_LAPS = 3;

let race = null;

// buildRace: a fresh grand prix — player last on the grid so the whole
// field is in view at the start and every place is earned.
function buildRace() {
  const karts = [];
  RIVAL_ROSTER.forEach((rival, i) => {
    const kart = createKart(rival.name, rival.colour, rival.accent, i, false);
    kart.aiOffset = [-58, 44, -24, 62, -44, 20, 0][i];
    kart.aiSkill = [1.0, 0.995, 0.99, 0.985, 0.98, 0.975, 0.97][i];
    karts.push(kart);
  });
  const player = createKart('YOU', '#ffd23f', '#e63946', 7, true);
  karts.push(player);
  for (const kart of karts) {
    const slot = gridSlot(kart.slot);
    kart.x = slot.x; kart.y = slot.y; kart.angle = slot.angle;
    kart.nearIndex = Math.floor(((1 - 0.012 - Math.floor(kart.slot / 2) * 0.011) % 1) * SAMPLE_COUNT);
    kart.prevFraction = kart.nearIndex / SAMPLE_COUNT;
    kart.totalProgress = kart.prevFraction - 1;
    kart.padCooldown = 0;
  }
  return {
    state: 'title', time: 0, raceTime: 0, countdown: 3.35, lastCount: 4,
    karts, player, standings: [...karts],
    itemBoxes: buildItemBoxes(), boostPads: buildBoostPads(),
    coins: buildCoins(), scenery: buildScenery(),
    oils: [], projectiles: [], particles: [], banner: null, muted: false,
    camera: { x: player.x, y: player.y, angle: player.angle, zoom: 0.92 },
    finishShownAt: 0,
  };
}

function setBanner(text, seconds = 1.9) {
  race.banner = { text, until: race.time + seconds };
}

function spawnParticles(x, y, count, colour, speed, size, life, grow = false) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const velocity = speed * (0.3 + Math.random() * 0.7);
    race.particles.push({
      x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity,
      size: size * (0.6 + Math.random() * 0.8), life: life * (0.6 + Math.random() * 0.7),
      maxLife: life, colour, grow, alpha: 0.85,
    });
  }
}

// handleKartEvents: physics and items report; here they become smoke,
// sparks, sound and banners. Only the player's events make noise.
function handleKartEvents(kart) {
  for (const event of kart.events) {
    if (event === 'drift-smoke') {
      spawnParticles(kart.x - Math.cos(kart.angle) * 26, kart.y - Math.sin(kart.angle) * 26, 1, '#e9ecef', 26, 13, 0.55, true);
    } else if (event === 'boost-flame' && Math.random() < 0.5) {
      spawnParticles(kart.x - Math.cos(kart.angle) * 44, kart.y - Math.sin(kart.angle) * 44, 1, '#ff8c00', 40, 8, 0.3);
    } else if (event.startsWith('morph:')) {
      const stage = Number(event.split(':')[1]);
      spawnParticles(kart.x, kart.y, 16, '#80ffdb', 150, 7, 0.6);
      if (kart.isPlayer && stage > 0) {
        setBanner(MORPH_STAGES[stage].name + '!');
        audio.morph(stage);
      }
    } else if (event === 'drift-boost' && kart.isPlayer) {
      audio.boost();
    } else if (event.startsWith('spin:')) {
      spawnParticles(kart.x, kart.y, 18, '#ffd23f', 170, 7, 0.65);
      if (kart.isPlayer) { setBanner('SPUN OUT!'); audio.spin(); }
    } else if (event === 'shield-pop') {
      spawnParticles(kart.x, kart.y, 18, '#4cc9f0', 180, 7, 0.55);
      if (kart.isPlayer) { setBanner('SHIELD SAVED YOU!'); audio.shieldPop(); }
    }
  }
  kart.events.length = 0;
}

// updateProgress: unwrap each kart's lap fraction into total race
// progress; laps, positions and the finish all read from this one number.
function updateProgress(kart) {
  const fraction = (kart.nearIndex || 0) / SAMPLE_COUNT;
  let delta = fraction - kart.prevFraction;
  if (delta < -0.5) delta += 1;
  if (delta > 0.5) delta -= 1;
  kart.totalProgress += delta;
  kart.prevFraction = fraction;
  const lapBefore = kart.lap;
  kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.totalProgress) + 1));
  if (kart.isPlayer && kart.lap === TOTAL_LAPS && lapBefore < TOTAL_LAPS && !kart.finished) {
    setBanner('FINAL LAP!', 2.4);
    audio.countdown(true);
  }
  if (!kart.finished && kart.totalProgress >= TOTAL_LAPS) {
    kart.finished = true;
    kart.finishTime = race.raceTime;
    spawnParticles(kart.x, kart.y, 42, kart.colour, 240, 8, 1.1);
    if (kart.isPlayer) {
      race.state = 'finished';
      race.finishShownAt = race.time;
      audio.fanfare();
      for (const colour of ['#e63946', '#ffd23f', '#4361ee', '#80ffdb']) {
        spawnParticles(kart.x, kart.y - 60, 26, colour, 300, 8, 1.5);
      }
    }
  }
}

function updateStandings() {
  race.standings = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  race.standings.forEach((kart, i) => { kart.position = i + 1; });
}

// collectPickups: item boxes, coins and boost pads, for every kart.
function collectPickups(kart, dt) {
  kart.padCooldown = Math.max(0, (kart.padCooldown || 0) - dt);
  for (const box of race.itemBoxes) {
    if (box.taken > 0) continue;
    if (Math.hypot(kart.x - box.x, kart.y - box.y) < 58 && !kart.item) {
      box.taken = 6;
      kart.item = rollItem(kart.position);
      kart.itemTimer = 2.5 + Math.random() * 4;
      spawnParticles(box.x, box.y, 14, '#ff8fab', 140, 7, 0.55);
      if (kart.isPlayer) {
        setBanner(ITEMS[kart.item].label + '!');
        audio.pickup();
      }
    }
  }
  for (const coin of race.coins) {
    if (coin.taken) continue;
    if (Math.hypot(kart.x - coin.x, kart.y - coin.y) < 40) {
      coin.taken = true;
      kart.coins = Math.min(14, kart.coins + 1);
      spawnParticles(coin.x, coin.y, 6, '#ffd23f', 90, 6, 0.4);
      if (kart.isPlayer) audio.coin();
    }
  }
  if (kart.padCooldown <= 0) {
    for (const pad of race.boostPads) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 62) {
        kart.boostTime = Math.max(kart.boostTime, 0.95);
        kart.padCooldown = 2.5;
        spawnParticles(pad.x, pad.y, 12, '#ff8c00', 150, 7, 0.45);
        if (kart.isPlayer) audio.boost();
        break;
      }
    }
  }
}

// bumpKarts: karts are solid. A gentle push apart and a shared scrub of
// speed; nobody spins from a touch, hits are the items' job.
function bumpKarts() {
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 66) {
        const push = (66 - dist) / 2;
        const nx = dx / dist, ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        a.vx -= nx * 26; a.vy -= ny * 26;
        b.vx += nx * 26; b.vy += ny * 26;
      }
    }
  }
}

const input = createInput(canvas, {
  useItem() {
    if (race.state !== 'racing') return;
    const label = useItem(race.player, race);
    if (label) { setBanner(label + '!'); audio.boost(); }
  },
  confirm() {
    audio.unlock();
    if (race.state === 'title') startCountdown();
    else if (race.state === 'finished') restart();
  },
  pointer() {
    audio.unlock();
    if (race.state === 'title') startCountdown();
    else if (race.state === 'racing') {
      const label = useItem(race.player, race);
      if (label) setBanner(label + '!');
    } else if (race.state === 'finished' && race.time - race.finishShownAt > 1) restart();
  },
  pause() {
    if (race.state === 'racing') race.state = 'paused';
    else if (race.state === 'paused') race.state = 'racing';
  },
  mute() { race.muted = audio.toggleMute(); },
  restart() { restart(); },
});

function startCountdown() {
  race.state = 'countdown';
  race.countdown = 3.35;
  race.lastCount = 4;
}

function restart() {
  const muted = race.muted;
  race = buildRace();
  race.muted = muted;
  window.wingmorphRace = race;
  startCountdown();
}

// stepRace: one frame of simulation for the current state.
function stepRace(dt) {
  race.time += dt;
  for (const box of race.itemBoxes) if (box.taken > 0) box.taken -= dt;
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 0.92; p.vy *= 0.92;
  }
  race.particles = race.particles.filter((p) => p.life > 0);

  if (race.state === 'countdown') {
    race.countdown -= dt;
    const count = Math.ceil(race.countdown - 0.35);
    if (count !== race.lastCount && count >= 0) {
      race.lastCount = count;
      audio.countdown(count === 0);
    }
    if (race.countdown <= 0) {
      race.state = 'racing';
      setBanner('GO! DRIFT TO MORPH!', 1.8);
    }
    return;
  }
  if (race.state !== 'racing' && race.state !== 'finished') return;

  race.raceTime += dt;
  const player = race.player;
  const roadAngle = TRACK[player.nearIndex || 0].angle;
  const playerInput = race.state === 'finished'
    ? { throttle: 0.55, brake: 0, steer: 0, drift: false }
    : input.readInput(player.angle, roadAngle);
  player.steerVisual = playerInput.steer;
  updateKart(player, playerInput, dt);

  for (const kart of race.karts) {
    if (kart.isPlayer) continue;
    const drive = kart.finished
      ? { throttle: 0.4, brake: 0, steer: 0, drift: false, useItem: false }
      : rivalInput(kart, player, dt);
    kart.steerVisual = drive.steer;
    if (drive.useItem) useItem(kart, race);
    updateKart(kart, drive, dt);
  }

  bumpKarts();
  updateHazards(race, dt);
  for (const kart of race.karts) {
    collectPickups(kart, dt);
    updateProgress(kart);
    handleKartEvents(kart);
  }
  updateStandings();
  audio.engine(Math.min(1, kartSpeed(player) / 560), player.morphStage, race.state === 'racing');
}

// drawRace: camera follows behind the player, turned so the road ahead
// is up-screen; zoom eases out as speed and wings grow.
function drawRace() {
  const width = canvas.width, height = canvas.height;
  const player = race.player;
  const camera = race.camera;
  const targetZoom = 0.94 - Math.min(0.16, kartSpeed(player) / 4200) - player.morphVisual * 0.05;
  camera.zoom += (targetZoom - camera.zoom) * 0.04;
  camera.x += (player.x - camera.x) * 0.16;
  camera.y += (player.y - camera.y) * 0.16;
  let turn = player.angle - camera.angle;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  camera.angle += turn * 0.09;

  ctx.fillStyle = '#57a047';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height * 0.62);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.rotate(-camera.angle - Math.PI / 2);
  ctx.translate(-camera.x, -camera.y);

  drawGrass(ctx, race, camera);
  drawShortcut(ctx, race);
  drawAsphalt(ctx, race, camera);
  drawPickups(ctx, race, camera);
  drawScenery(ctx, race, camera);
  drawParticles(ctx, race);
  const drawOrder = [...race.karts].sort((a, b) => a.slot - b.slot);
  for (const kart of drawOrder) drawKart(ctx, kart, race.time, -camera.angle - Math.PI / 2);
  ctx.restore();

  drawHud(ctx, race, width, height);
  if (race.state === 'title') drawTitleScreen(ctx, race, width, height);
  if (race.state === 'countdown') drawCountdown(ctx, race, width, height);
  if (race.state === 'finished') drawFinishScreen(ctx, race, width, height);
  if (race.state === 'paused') drawPaused(ctx, width, height);
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.width = 1280;
  canvas.height = 720;
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
  canvas.style.margin = `${Math.floor((window.innerHeight - 720 * scale) / 2)}px auto 0`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

race = buildRace();
window.wingmorphRace = race;
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastFrame) / 1000);
  lastFrame = now;
  if (race.state !== 'paused') stepRace(dt);
  drawRace();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
