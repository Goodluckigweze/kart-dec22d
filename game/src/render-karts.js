// render-karts.js — draws each kart and, most importantly, its morph:
// wheels fatten at stage one, wings unfold from the bodywork at stage
// two, and the full Wingmorph spreads a striped wing with a rocket
// spoiler. You can read every rival's stage from across the track.

import { MORPH_STAGES } from './kart-physics.js';

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// drawWing: one unfolding wing. `spread` 0..1 is the eased morphVisual,
// so the wing sweeps out of the bodywork instead of popping in.
function drawWing(ctx, kart, side, spread) {
  if (spread < 0.03) return;
  const span = 22 + spread * 78;
  const sweep = 16 + spread * 58;
  ctx.save();
  ctx.scale(1, side);
  ctx.fillStyle = kart.accent;
  ctx.strokeStyle = 'rgba(20, 24, 31, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(2, 13);
  ctx.quadraticCurveTo(-14 - sweep * 0.3, 14 + span * 0.62, -12 - sweep * 0.42, 14 + span);
  ctx.quadraticCurveTo(-30 - sweep, 12 + span * 0.86, -36, 15);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Feather stripes so the wing reads as a wing, not a fin.
  ctx.strokeStyle = 'rgba(20, 24, 31, 0.5)';
  ctx.lineWidth = 4;
  for (let i = 1; i <= 3; i++) {
    const f = i / 4;
    ctx.beginPath();
    ctx.moveTo(-10 - sweep * 0.3 * f, 16 + span * f);
    ctx.lineTo(-32 - sweep * f, 16 + span * f * 0.94);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(-14 - sweep * 0.35, 16 + span, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWheel(ctx, x, y, radius, steering) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steering * 0.4);
  ctx.fillStyle = '#14181f';
  rounded(ctx, -radius, -radius * 0.62, radius * 2, radius * 1.24, radius * 0.5);
  ctx.fill();
  ctx.fillStyle = '#e9ecef';
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#495057';
  ctx.beginPath(); ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// drawKart: shadow, wings, wheels, body, driver, spoiler, exhaust flame,
// shield bubble and the name plate (counter-rotated so it stays readable
// however the camera is turned).
export function drawKart(ctx, kart, time, cameraAngle) {
  const stage = MORPH_STAGES[kart.morphStage];
  const wheelRadius = 11 * stage.wheel;
  ctx.save();
  ctx.translate(kart.x, kart.y);

  ctx.fillStyle = 'rgba(15, 30, 20, 0.35)';
  ctx.beginPath();
  ctx.ellipse(7, 11, 42 + kart.morphVisual * 40, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  if (kart.isPlayer) {
    ctx.strokeStyle = 'rgba(255, 210, 63, 0.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 9]);
    ctx.lineDashOffset = -time * 60;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.rotate(kart.angle);
  drawWing(ctx, kart, -1, kart.morphVisual);
  drawWing(ctx, kart, 1, kart.morphVisual);

  // Exhaust flame while boosting, longer at full morph.
  if (kart.boostTime > 0) {
    const flame = 34 + Math.sin(time * 42 + kart.slot) * 10 + kart.morphStage * 9;
    const gradient = ctx.createLinearGradient(-34, 0, -34 - flame, 0);
    gradient.addColorStop(0, '#fff3b0');
    gradient.addColorStop(0.45, '#ff8c00');
    gradient.addColorStop(1, 'rgba(230, 57, 70, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-32, -10); ctx.lineTo(-34 - flame, 0); ctx.lineTo(-32, 10);
    ctx.closePath(); ctx.fill();
  }

  drawWheel(ctx, 24, -24, wheelRadius, kart.steerVisual || 0);
  drawWheel(ctx, 24, 24, wheelRadius, kart.steerVisual || 0);
  drawWheel(ctx, -24, -25, wheelRadius * 1.14, 0);
  drawWheel(ctx, -24, 25, wheelRadius * 1.14, 0);

  // Body: nose cone, side pods, seat and the morph spine down the middle.
  ctx.fillStyle = kart.colour;
  ctx.strokeStyle = 'rgba(20, 24, 31, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, 0);
  ctx.quadraticCurveTo(40, -17, 16, -19);
  ctx.lineTo(-28, -21);
  ctx.quadraticCurveTo(-40, -20, -40, -8);
  ctx.lineTo(-40, 8);
  ctx.quadraticCurveTo(-40, 20, -28, 21);
  ctx.lineTo(16, 19);
  ctx.quadraticCurveTo(40, 17, 44, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.accent;
  rounded(ctx, 12, -7, 30, 14, 7); ctx.fill();
  rounded(ctx, -34, -24, 30, 9, 4); ctx.fill();
  rounded(ctx, -34, 15, 30, 9, 4); ctx.fill();
  // Morph spine lights fill as the meter charges.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = kart.morphMeter >= (i + 1) * 25 ? '#80ffdb' : 'rgba(20,24,31,0.45)';
    ctx.beginPath(); ctx.arc(6 - i * 11, 0, 4.2, 0, Math.PI * 2); ctx.fill();
  }
  // Spoiler grows with the morph stage.
  const spoiler = 30 + kart.morphStage * 13;
  ctx.fillStyle = '#212529';
  rounded(ctx, -46, -spoiler / 2, 10, spoiler, 4); ctx.fill();
  ctx.fillStyle = kart.accent;
  rounded(ctx, -46, -spoiler / 2, 10, 8, 3); ctx.fill();
  rounded(ctx, -46, spoiler / 2 - 8, 10, 8, 3); ctx.fill();
  // Driver: suit, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = '#212529';
  ctx.beginPath(); ctx.arc(-8, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = kart.accent;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(8, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-6, 11); ctx.lineTo(8, 8); ctx.stroke();
  ctx.fillStyle = kart.accent;
  ctx.beginPath(); ctx.arc(-9, 0, 12.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.colour;
  ctx.beginPath(); ctx.arc(-9, 0, 12.5, -0.9, 0.9); ctx.fill();
  ctx.fillStyle = '#caf0f8';
  rounded(ctx, -2, -8, 7, 16, 3); ctx.fill();
  ctx.strokeStyle = '#212529';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(10, 0, 8, 0, Math.PI * 2); ctx.stroke();

  if (kart.shieldTime > 0) {
    ctx.fillStyle = 'rgba(76, 201, 240, 0.22)';
    ctx.strokeStyle = 'rgba(160, 230, 255, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 56 + Math.sin(time * 7) * 3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();

  // Name plate and morph pips, upright on screen.
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(-cameraAngle);
  const label = kart.isPlayer ? 'YOU' : kart.name;
  ctx.font = 'bold 17px Verdana, sans-serif';
  const w = ctx.measureText(label).width + 20;
  ctx.fillStyle = kart.isPlayer ? '#ffd23f' : 'rgba(18, 38, 24, 0.85)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -78, w, 25, 12); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#14213d' : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -65);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = kart.morphStage > i ? '#80ffdb' : 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(-16 + i * 16, -44, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// drawParticles: drift smoke, boost sparks, pickup bursts and confetti,
// all simple circles with a life and a drift of their own.
export function drawParticles(ctx, race) {
  for (const p of race.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha * (p.alpha ?? 1);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.grow ? 1.6 - alpha * 0.6 : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
