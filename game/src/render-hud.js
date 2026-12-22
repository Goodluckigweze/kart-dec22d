// render-hud.js — everything the driver reads at a glance: position and
// lap, the live standings, the minimap with all eight karts, the morph
// meter with its next transformation, the held item, coins and speed,
// plus the title, countdown and finish screens.

import { TRACK, SHORTCUT } from './track-layout.js';
import { MORPH_STAGES, kartSpeed } from './kart-physics.js';
import { ITEMS } from './items-and-hazards.js';

const INK = '#14213d';

function panel(ctx, x, y, w, h, fill = 'rgba(18, 38, 24, 0.86)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.6)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill(); ctx.stroke();
}

function text(ctx, value, x, y, size, colour = '#ffffff', align = 'left', weight = 'bold') {
  ctx.font = `${weight} ${size}px Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

// drawPositionAndLap: the two numbers a kart racer is judged by, huge.
function drawPositionAndLap(ctx, race) {
  const player = race.player;
  panel(ctx, 18, 16, 252, 104);
  text(ctx, `POS ${player.position}/8`, 38, 52, 46, '#ffd23f');
  text(ctx, `LAP ${Math.min(3, player.lap)}/3`, 38, 96, 30, '#ffffff');
  text(ctx, formatTime(race.raceTime), 254, 96, 22, '#caf0f8', 'right');
}

// drawStandings: all eight racers in order, colour dot, morph pips and
// a chequered flag once they are home.
function drawStandings(ctx, race) {
  panel(ctx, 18, 132, 196, 8 * 31 + 16);
  race.standings.forEach((kart, i) => {
    const y = 132 + 24 + i * 31;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255, 210, 63, 0.28)';
      ctx.beginPath(); ctx.roundRect(26, y - 14, 180, 28, 9); ctx.fill();
    }
    text(ctx, `${i + 1}`, 42, y, 19, '#ffd23f', 'center');
    ctx.fillStyle = kart.colour;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(68, y, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, kart.isPlayer ? 'YOU' : kart.name, 86, y, 18, '#ffffff');
    if (kart.finished) {
      text(ctx, 'FIN', 202, y, 14, '#80ffdb', 'right');
    } else {
      for (let pip = 0; pip < 3; pip++) {
        ctx.fillStyle = kart.morphStage > pip ? '#80ffdb' : 'rgba(255,255,255,0.3)';
        ctx.beginPath(); ctx.arc(152 + pip * 17, y, 5.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  });
}

// drawMinimap: the whole circuit, the dirt shortcut dashed in, and every
// kart as a dot — the player ringed in gold.
function drawMinimap(ctx, race, width) {
  const w = 268, h = 196, x = width - w - 18, y = 16;
  panel(ctx, x, y, w, h);
  const mapX = (wx) => x + 18 + ((wx + 1280) / 2560) * (w - 36);
  const mapY = (wy) => y + 16 + ((wy + 980) / 1860) * (h - 32);
  ctx.strokeStyle = '#c9a15f';
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(mapX(SHORTCUT.from.x), mapY(SHORTCUT.from.y));
  ctx.lineTo(mapX(SHORTCUT.to.x), mapY(SHORTCUT.to.y));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = '#f8f9fa';
  ctx.lineWidth = 13;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  TRACK.forEach((s, i) => {
    if (i % 4) return;
    if (i === 0) ctx.moveTo(mapX(s.x), mapY(s.y)); else ctx.lineTo(mapX(s.x), mapY(s.y));
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3d4451';
  ctx.lineWidth = 9;
  ctx.stroke();
  // Start line tick.
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(mapX(TRACK[0].x) - 3, mapY(TRACK[0].y) - 9, 6, 18);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.colour;
    ctx.strokeStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.lineWidth = kart.isPlayer ? 3.5 : 2;
    ctx.beginPath();
    ctx.arc(mapX(kart.x), mapY(kart.y), kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, 'WINGMORPH DRIFT', x + w / 2, y + h - 4, 1, 'rgba(0,0,0,0)', 'center');
}

// drawMorphMeter: the transformation charge in three segments, the
// current form named, and what the next drift unlocks.
function drawMorphMeter(ctx, race, height) {
  const player = race.player;
  const x = 18, y = height - 118, w = 404, h = 76;
  panel(ctx, x, y, w, h);
  const stageName = MORPH_STAGES[player.morphStage].name;
  text(ctx, `MORPH: ${stageName}`, x + 18, y + 22, 20, '#80ffdb');
  const next = ['next: grip wheels', 'next: wings', 'next: FULL', 'glide it!'][player.morphStage];
  text(ctx, next, x + w - 16, y + 22, 15, '#caf0f8', 'right', 'normal');
  const barX = x + 18, barY = y + 42, barW = w - 36;
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, 20, 10); ctx.fill();
  const gradient = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  gradient.addColorStop(0, '#2a9d8f');
  gradient.addColorStop(0.55, '#4361ee');
  gradient.addColorStop(1, '#9d4edd');
  ctx.fillStyle = gradient;
  if (player.morphMeter > 1) {
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * player.morphMeter / 100, 20, 10);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  for (const mark of [25, 55, 85]) {
    ctx.fillRect(barX + barW * mark / 100 - 1.5, barY - 4, 3, 28);
  }
}

// drawItemIcon: each item as a simple bold shape a driver reads at speed.
function drawItemIcon(ctx, icon, x, y, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  if (icon === 'flame') {
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.quadraticCurveTo(20, -2, 12, 16);
    ctx.quadraticCurveTo(6, 26, 0, 26); ctx.quadraticCurveTo(-14, 24, -13, 6);
    ctx.quadraticCurveTo(-12, -8, 0, -24);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, 12, 8, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'ring') {
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-8, -10, 5, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'drop') {
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.quadraticCurveTo(18, 4, 15, 14);
    ctx.quadraticCurveTo(10, 26, 0, 26); ctx.quadraticCurveTo(-16, 24, -15, 8);
    ctx.quadraticCurveTo(-13, -6, 0, -24);
    ctx.fill();
  } else if (icon === 'acorn') {
    ctx.beginPath(); ctx.ellipse(0, 8, 16, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#606c38';
    ctx.beginPath(); ctx.ellipse(0, -11, 18, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#283618'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(7, -27); ctx.stroke();
  } else if (icon === 'magnet') {
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(0, -2, 16, Math.PI, 0); ctx.stroke();
    ctx.fillRect(-22, -4, 12, 26); ctx.fillRect(10, -4, 12, 26);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-22, 14, 12, 8); ctx.fillRect(10, 14, 12, 8);
  } else if (icon === 'wings') {
    for (const side of [-1, 1]) {
      ctx.save(); ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(2, 14); ctx.lineTo(30, -20); ctx.lineTo(34, 2); ctx.lineTo(10, 18);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, 8, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// drawItemSlotAndSpeed: held item big at bottom right, coins and speed.
function drawItemSlotAndSpeed(ctx, race, width, height) {
  const player = race.player;
  const x = width - 190, y = height - 150;
  panel(ctx, x, y, 172, 108);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath(); ctx.roundRect(x + 14, y + 12, 62, 62, 14); ctx.fill();
    drawItemIcon(ctx, item.icon, x + 45, y + 43, item.colour);
    text(ctx, item.label.split(' ')[0], x + 124, y + 32, 19, '#ffd23f', 'center');
    text(ctx, item.label.split(' ')[1] || '', x + 124, y + 56, 19, '#ffd23f', 'center');
    text(ctx, 'E / CLICK', x + 86, y + 92, 15, '#caf0f8', 'center');
  } else {
    text(ctx, 'NO ITEM', x + 86, y + 38, 22, 'rgba(255,255,255,0.65)', 'center');
    text(ctx, 'hit a ? box', x + 86, y + 68, 16, '#caf0f8', 'center', 'normal');
  }
  const kmh = Math.round(kartSpeed(player) * 0.42);
  panel(ctx, x - 196, y + 34, 182, 74);
  text(ctx, `${kmh}`, x - 76, y + 64, 42, '#ffffff', 'right');
  text(ctx, 'km/h', x - 68, y + 74, 18, '#caf0f8');
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(x - 168, y + 94, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  text(ctx, `x ${player.coins}`, x - 150, y + 94, 19, '#ffd23f');
}

// drawHud: the full racing overlay, plus any live banner.
export function drawHud(ctx, race, width, height) {
  drawPositionAndLap(ctx, race);
  drawStandings(ctx, race);
  drawMinimap(ctx, race, width);
  drawMorphMeter(ctx, race, height);
  drawItemSlotAndSpeed(ctx, race, width, height);
  if (race.banner && race.time < race.banner.until) {
    const pop = 1 + Math.max(0, 0.25 - (race.banner.until - race.time)) * 0.4;
    ctx.save();
    ctx.translate(width / 2, 92);
    ctx.scale(pop, pop);
    ctx.font = 'bold 44px Verdana, sans-serif';
    const w = ctx.measureText(race.banner.text).width + 64;
    panel(ctx, -w / 2, -36, w, 72, 'rgba(123, 45, 139, 0.92)');
    text(ctx, race.banner.text, 0, 2, 44, '#ffffff', 'center');
    ctx.restore();
  }
  if (race.muted) text(ctx, 'MUTED (M)', width / 2, height - 58, 16, '#ffd23f', 'center');
}

// drawTitleScreen: the grid waits behind the panel — eight karts, the
// morph explained in one line, one key to start.
export function drawTitleScreen(ctx, race, width, height) {
  ctx.fillStyle = 'rgba(10, 26, 16, 0.45)';
  ctx.fillRect(0, 0, width, height);
  const w = 760, h = 430, x = (width - w) / 2, y = (height - h) / 2 - 30;
  panel(ctx, x, y, w, h, 'rgba(18, 38, 24, 0.94)');
  text(ctx, 'WINGMORPH DRIFT', width / 2, y + 66, 64, '#ffd23f', 'center');
  text(ctx, '8 karts · 3 laps · 6 items · 1 morphing kart', width / 2, y + 116, 25, '#80ffdb', 'center');
  const lines = [
    'Drift corners to charge your morph: fat grip wheels,',
    'then unfolding wings, then FULL WINGMORPH.',
    'Winged karts glide the dirt shortcut and over oil.',
    'Grab ? boxes, dodge acorns, cross the finish first.',
  ];
  lines.forEach((line, i) => text(ctx, line, width / 2, y + 168 + i * 36, 23, '#ffffff', 'center', 'normal'));
  const pulse = 0.75 + Math.sin(race.time * 5) * 0.25;
  ctx.globalAlpha = pulse;
  text(ctx, 'PRESS ENTER OR CLICK TO RACE', width / 2, y + h - 52, 30, '#ffd23f', 'center');
  ctx.globalAlpha = 1;
}

// drawCountdown: three, two, one, GO — big enough to read at a glance.
export function drawCountdown(ctx, race, width, height) {
  const label = race.countdown > 0.35 ? String(Math.ceil(race.countdown - 0.35)) : 'GO!';
  ctx.save();
  ctx.translate(width / 2, height / 2 - 60);
  ctx.font = 'bold 150px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 18;
  ctx.strokeStyle = INK;
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = label === 'GO!' ? '#80ffdb' : '#ffd23f';
  ctx.fillText(label, 0, 0);
  ctx.restore();
  text(ctx, 'HOLD W — DRIFT CORNERS TO MORPH', width / 2, height / 2 + 52, 26, '#ffffff', 'center');
}

// drawFinishScreen: final standings with times, your place celebrated,
// and the one key that runs it back.
export function drawFinishScreen(ctx, race, width, height) {
  ctx.fillStyle = 'rgba(10, 26, 16, 0.5)';
  ctx.fillRect(0, 0, width, height);
  const w = 620, h = 560, x = (width - w) / 2, y = (height - h) / 2 - 16;
  panel(ctx, x, y, w, h, 'rgba(18, 38, 24, 0.95)');
  const place = race.player.position;
  const headline = place === 1 ? 'YOU WIN THE GRAND PRIX!' : `FINISHED ${place}${['st', 'nd', 'rd'][place - 1] || 'th'} OF 8`;
  text(ctx, headline, width / 2, y + 54, 40, '#ffd23f', 'center');
  text(ctx, `your time ${formatTime(race.player.finishTime || race.raceTime)} · coins ${race.player.coins}`, width / 2, y + 98, 21, '#caf0f8', 'center', 'normal');
  race.standings.forEach((kart, i) => {
    const rowY = y + 148 + i * 44;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255, 210, 63, 0.3)';
      ctx.beginPath(); ctx.roundRect(x + 34, rowY - 19, w - 68, 38, 10); ctx.fill();
    }
    text(ctx, `${i + 1}.`, x + 70, rowY, 24, '#ffd23f', 'center');
    ctx.fillStyle = kart.colour;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 112, rowY, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    text(ctx, kart.isPlayer ? 'YOU' : kart.name, x + 138, rowY, 24, '#ffffff');
    text(ctx, MORPH_STAGES[kart.morphStage].name, x + 300, rowY, 17, '#80ffdb');
    text(ctx, kart.finished ? formatTime(kart.finishTime) : 'racing…', x + w - 52, rowY, 21, '#caf0f8', 'right');
  });
  text(ctx, 'PRESS R OR ENTER TO RACE AGAIN', width / 2, y + h - 38, 24, '#ffd23f', 'center');
}

export function drawPaused(ctx, width, height) {
  ctx.fillStyle = 'rgba(10, 26, 16, 0.55)';
  ctx.fillRect(0, 0, width, height);
  text(ctx, 'PAUSED', width / 2, height / 2 - 20, 64, '#ffd23f', 'center');
  text(ctx, 'P to resume · R to restart', width / 2, height / 2 + 36, 24, '#ffffff', 'center');
}
