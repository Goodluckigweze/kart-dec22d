// render-track.js — draws the circuit and everything lying on it: mown
// grass, kerbs, asphalt, start chequers, dirt shortcut with its ramp,
// item boxes, boost pads, coins, oil, acorns, trees, tents, grandstand
// and the banners that teach the morph while you race.

import { TRACK, TRACK_HALF_WIDTH, SAMPLE_COUNT, SHORTCUT, trackPointAt } from './track-layout.js';

function ribbonQuad(ctx, a, b, halfWidth) {
  ctx.beginPath();
  ctx.moveTo(a.x + a.nx * halfWidth, a.y + a.ny * halfWidth);
  ctx.lineTo(b.x + b.nx * halfWidth, b.y + b.ny * halfWidth);
  ctx.lineTo(b.x - b.nx * halfWidth, b.y - b.ny * halfWidth);
  ctx.lineTo(a.x - a.nx * halfWidth, a.y - a.ny * halfWidth);
  ctx.closePath();
  ctx.fill();
}

function nearCamera(camera, x, y, margin = 1050) {
  return Math.abs(x - camera.x) < margin && Math.abs(y - camera.y) < margin;
}

// drawGrass: alternating mow stripes anchored to the world, flower beds
// and drifting cloud shadows over everything.
export function drawGrass(ctx, race, camera) {
  ctx.fillStyle = '#57a047';
  ctx.fillRect(camera.x - 1700, camera.y - 1700, 3400, 3400);
  ctx.fillStyle = '#4f9643';
  for (let x = -1600; x < 1600; x += 320) ctx.fillRect(x, -1300, 160, 2600);
  for (const flower of race.scenery.flowers) {
    if (!nearCamera(camera, flower.x, flower.y, 900)) continue;
    ctx.fillStyle = flower.colour;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(flower.x + Math.cos(i * 2.4) * 13, flower.y + Math.sin(i * 2.4) * 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(20, 50, 30, 0.13)';
  for (let i = 0; i < 4; i++) {
    const cx = ((race.time * 26 + i * 760) % 3400) - 1700;
    const cy = -900 + i * 520;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 300, 110, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// drawShortcut: the dirt chord through the hairpin, tyre tracks, entry
// ramp and the sign that tells a winged driver to glide it.
export function drawShortcut(ctx, race) {
  const { from, to } = SHORTCUT;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#c9a15f';
  ctx.lineWidth = SHORTCUT.halfWidth * 2;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.strokeStyle = '#b58c4c';
  ctx.lineWidth = SHORTCUT.halfWidth * 2 - 34;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
  ctx.strokeStyle = 'rgba(90, 62, 28, 0.55)';
  ctx.lineWidth = 9;
  ctx.setLineDash([26, 30]);
  for (const side of [-34, 34]) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len * side, ny = dx / len * side;
    ctx.beginPath(); ctx.moveTo(from.x + nx, from.y + ny); ctx.lineTo(to.x + nx, to.y + ny); ctx.stroke();
  }
  ctx.setLineDash([]);
  // Entry ramp: striped wedge where the dirt leaves the asphalt.
  const rampAngle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(rampAngle);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#f4f1de' : '#e63946';
    ctx.fillRect(i * 13, -58, 13, 116);
  }
  ctx.restore();
  drawSign(ctx, from.x - 40, from.y - 150, 'SHORTCUT: GLIDE IT', '#9d4edd');
}

function drawSign(ctx, x, y, text, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5b3a1e';
  ctx.fillRect(-5, 0, 10, 54);
  ctx.fillStyle = colour;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  const w = text.length * 15 + 34;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -46, w, 48, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -21);
  ctx.restore();
}

// drawAsphalt: kerbs first (red and white), then the road, edge lines,
// centre dashes and the chequered start line under its gantry.
export function drawAsphalt(ctx, race, camera) {
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = TRACK[i], b = TRACK[(i + 1) % SAMPLE_COUNT];
    if (!nearCamera(camera, a.x, a.y)) continue;
    ctx.fillStyle = Math.floor(i / 6) % 2 ? '#e63946' : '#f8f9fa';
    ribbonQuad(ctx, a, b, TRACK_HALF_WIDTH + 17);
  }
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const a = TRACK[i], b = TRACK[(i + 1) % SAMPLE_COUNT];
    if (!nearCamera(camera, a.x, a.y)) continue;
    ctx.fillStyle = i % 2 ? '#3d4451' : '#414a59';
    ribbonQuad(ctx, a, b, TRACK_HALF_WIDTH);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= SAMPLE_COUNT; i += 4) {
      const s = TRACK[i % SAMPLE_COUNT];
      const x = s.x + s.nx * side * (TRACK_HALF_WIDTH - 8);
      const y = s.y + s.ny * side * (TRACK_HALF_WIDTH - 8);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 210, 63, 0.9)';
  for (let i = 0; i < SAMPLE_COUNT; i += 10) {
    const s = TRACK[i];
    if (!nearCamera(camera, s.x, s.y)) continue;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillRect(-22, -4, 44, 8);
    ctx.restore();
  }
  // Chequered start line.
  const start = TRACK[0];
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const cell = (TRACK_HALF_WIDTH * 2) / 10;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 10; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#14181f' : '#ffffff';
      ctx.fillRect(row * cell * 0.8 - cell * 0.8, -TRACK_HALF_WIDTH + col * cell, cell * 0.8, cell);
    }
  }
  ctx.restore();
  drawBanner(ctx, 0, 'WINGMORPH DRIFT', '#e63946');
  drawBanner(ctx, 0.47, 'DRIFT = WINGS', '#4361ee');
  drawBanner(ctx, 0.78, 'ITEMS AHEAD', '#2a9d8f');
}

// drawBanner: a sponsor-style banner strung across the track on two poles.
function drawBanner(ctx, fraction, text, colour) {
  const left = trackPointAt(fraction, TRACK_HALF_WIDTH + 26);
  const right = trackPointAt(fraction, -(TRACK_HALF_WIDTH + 26));
  ctx.strokeStyle = '#343a40';
  ctx.lineWidth = 9;
  for (const pole of [left, right]) {
    ctx.beginPath(); ctx.moveTo(pole.x, pole.y); ctx.lineTo(pole.x, pole.y - 8); ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(pole.x, pole.y, 11, 0, Math.PI * 2); ctx.fill();
  }
  const midX = (left.x + right.x) / 2, midY = (left.y + right.y) / 2;
  const angle = Math.atan2(right.y - left.y, right.x - left.x);
  ctx.save();
  ctx.translate(midX, midY);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-152, -21, 304, 42, 10);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 2);
  ctx.restore();
}

// drawPickups: spinning item boxes, chevron boost pads, gold coins, oil
// slicks and flying acorns — everything a driver aims at or dodges.
export function drawPickups(ctx, race, camera) {
  for (const pad of race.boostPads) {
    if (!nearCamera(camera, pad.x, pad.y, 900)) continue;
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255, 140, 0, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-52, -62, 104, 124, 14);
    ctx.fill();
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 7;
    for (const dx of [-30, 0, 30]) {
      ctx.beginPath();
      ctx.moveTo(dx - 16, -34); ctx.lineTo(dx + 18, 0); ctx.lineTo(dx - 16, 34);
      ctx.stroke();
    }
    ctx.restore();
  }
  for (const coin of race.coins) {
    if (coin.taken || !nearCamera(camera, coin.x, coin.y, 900)) continue;
    const squash = Math.abs(Math.cos(race.time * 4 + coin.x * 0.01));
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(coin.x, coin.y, 7 + squash * 9, 16, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b8860b';
    ctx.font = 'bold 15px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (squash > 0.45) ctx.fillText('C', coin.x, coin.y + 1);
  }
  for (const box of race.itemBoxes) {
    if (box.taken > 0 || !nearCamera(camera, box.x, box.y, 900)) continue;
    const bob = Math.sin(race.time * 3.4 + box.spin) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(race.time * 1.7 + box.spin);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    glow.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
    glow.addColorStop(1, 'rgba(255, 210, 63, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-27, -27, 54, 54, 12);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7b2d8b';
    ctx.beginPath();
    ctx.roundRect(-27, -10, 54, 20, 6);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#7b2d8b';
    ctx.lineWidth = 5;
    ctx.font = 'bold 40px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText('?', box.x, box.y + bob + 2);
    ctx.fillText('?', box.x, box.y + bob + 2);
  }
  for (const oil of race.oils) {
    ctx.fillStyle = 'rgba(18, 18, 28, 0.92)';
    ctx.beginPath();
    ctx.ellipse(oil.x, oil.y, 40, 30, oil.x * 0.01, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 200, 255, 0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(oil.x - 8, oil.y - 6, 20, 11, -0.5, Math.PI, Math.PI * 1.8);
    ctx.stroke();
  }
  for (const shot of race.projectiles) {
    ctx.save();
    ctx.translate(shot.x, shot.y);
    ctx.rotate(shot.angle);
    ctx.fillStyle = '#bc6c25';
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#606c38';
    ctx.beginPath(); ctx.ellipse(-9, 0, 11, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#283618';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-17, 0); ctx.lineTo(-30, -8); ctx.stroke();
    ctx.restore();
  }
}

// drawScenery: trees with canopies, striped tents and the grandstand
// full of coloured crowd dots beside the start straight.
export function drawScenery(ctx, race, camera) {
  const stand = race.scenery.grandstand;
  if (nearCamera(camera, stand.x, stand.y, 1200)) {
    ctx.save();
    ctx.translate(stand.x, stand.y);
    ctx.rotate(stand.angle);
    ctx.fillStyle = '#dee2e6';
    ctx.strokeStyle = '#495057';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(-260, -95, 520, 190, 16); ctx.fill(); ctx.stroke();
    const crowd = ['#e63946', '#4361ee', '#ffd23f', '#2a9d8f', '#ef476f', '#ffffff'];
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 30; col++) {
        ctx.fillStyle = crowd[(row * 7 + col * 3) % crowd.length];
        ctx.beginPath();
        ctx.arc(-240 + col * 16.5, -70 + row * 27 + Math.sin(race.time * 6 + col) * 2.5, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.roundRect(-270, -128, 540, 42, 10); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 27px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WINGMORPH GRAND PRIX', 0, -106);
    ctx.restore();
  }
  for (const tent of race.scenery.tents) {
    if (!nearCamera(camera, tent.x, tent.y, 1000)) continue;
    ctx.save();
    ctx.translate(tent.x, tent.y);
    ctx.rotate(tent.angle);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : tent.colour;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 74, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const tree of race.scenery.trees) {
    if (!nearCamera(camera, tree.x, tree.y, 950)) continue;
    ctx.fillStyle = 'rgba(20, 50, 30, 0.25)';
    ctx.beginPath(); ctx.ellipse(tree.x + 14, tree.y + 16, tree.size, tree.size * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6f4518';
    ctx.beginPath(); ctx.arc(tree.x, tree.y, 7, 0, Math.PI * 2); ctx.fill();
    const greens = ['#2d6a4f', '#40916c', '#1b4332', '#52b788'];
    ctx.fillStyle = greens[Math.floor(tree.hue * greens.length) % greens.length];
    for (const [dx, dy, r] of [[0, 0, 1], [-0.55, 0.25, 0.68], [0.55, 0.25, 0.68], [0, -0.5, 0.72]]) {
      ctx.beginPath();
      ctx.arc(tree.x + dx * tree.size, tree.y + dy * tree.size, tree.size * r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(tree.x - tree.size * 0.3, tree.y - tree.size * 0.35, tree.size * 0.42, 0, Math.PI * 2); ctx.fill();
  }
}
