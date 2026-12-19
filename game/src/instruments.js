// instruments.js — everything the pilot reads: big altitude, speed and heading
// numbers, a compass strip, lit round gauges, fuel and damage bars, the mission
// banner, warnings, and the title, pause and debrief boards.

import { clamp, headingDegrees } from './camera.js';
import { STALL_SPEED, windAt } from './flight-model.js';
import { currentMission } from './missions.js';
import { terrainHeight } from './terrain.js';

function panel(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(14,12,34,0.66)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,110,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function bigReadout(ctx, x, y, label, value, unit, colour, alignRight) {
  panel(ctx, x, y, 196, 92, 14);
  ctx.textAlign = alignRight ? 'right' : 'left';
  const tx = alignRight ? x + 182 : x + 14;
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffc98a';
  ctx.fillText(label, tx, y + 27);
  ctx.font = '800 47px "Trebuchet MS", sans-serif';
  ctx.fillStyle = colour;
  const valueWidth = ctx.measureText(value).width;
  if (alignRight) {
    ctx.textAlign = 'right';
    ctx.fillText(value, x + 140, y + 72);
    ctx.textAlign = 'left';
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255,233,196,0.9)';
    ctx.fillText(unit, x + 148, y + 72);
  } else {
    ctx.textAlign = 'left';
    ctx.fillText(value, x + 14, y + 72);
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    ctx.fillStyle = 'rgba(255,233,196,0.9)';
    ctx.fillText(unit, x + 22 + valueWidth, y + 72);
  }
}

// A lit round gauge: brass bezel, cream face, needle, red arc where it matters.
export function drawRoundGauge(ctx, cx, cy, radius, label, fraction, text, dangerFrom) {
  const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.35, radius * 0.15, cx, cy, radius);
  grad.addColorStop(0, '#fff8e2');
  grad.addColorStop(0.78, '#f0dfba');
  grad.addColorStop(1, '#cbb489');
  ctx.beginPath(); ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#6e5226'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,30,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  if (dangerFrom !== null && dangerFrom !== undefined) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.8, start + sweep * dangerFrom, start + sweep);
    ctx.strokeStyle = '#c0392b';
    ctx.lineWidth = radius * 0.13;
    ctx.stroke();
  }
  ctx.strokeStyle = '#4a3a22';
  for (let tick = 0; tick <= 10; tick++) {
    const a = start + (tick / 10) * sweep;
    const inner = tick % 5 === 0 ? radius * 0.68 : radius * 0.76;
    ctx.lineWidth = tick % 5 === 0 ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    ctx.lineTo(cx + Math.cos(a) * radius * 0.88, cy + Math.sin(a) * radius * 0.88);
    ctx.stroke();
  }
  const needleAngle = start + clamp(fraction, 0, 1) * sweep;
  ctx.strokeStyle = '#b03a2e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(needleAngle) * radius * 0.18, cy - Math.sin(needleAngle) * radius * 0.18);
  ctx.lineTo(cx + Math.cos(needleAngle) * radius * 0.8, cy + Math.sin(needleAngle) * radius * 0.8);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, radius * 0.13, 0, Math.PI * 2);
  ctx.fillStyle = '#3a2c1a'; ctx.fill();
  ctx.textAlign = 'center';
  ctx.font = '700 ' + Math.round(radius * 0.27) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#5a4226';
  ctx.fillText(label, cx, cy + radius * 0.6);
  ctx.font = '800 ' + Math.round(radius * 0.36) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#2c2012';
  ctx.fillText(text, cx, cy + radius * 0.86);
}

function drawCompassStrip(ctx, camera, plane) {
  const w = Math.min(560, camera.width * 0.46);
  const x = camera.width / 2 - w / 2;
  const y = 16;
  panel(ctx, x, y, w, 54, 12);
  const heading = headingDegrees(plane);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 8, y + 4, w - 16, 46);
  ctx.clip();
  ctx.textAlign = 'center';
  const firstTick = Math.ceil((heading - 75) / 5) * 5;
  for (let tickDeg = firstTick; tickDeg <= heading + 75; tickDeg += 5) {
    const deg = ((tickDeg % 360) + 360) % 360;
    const offset = tickDeg - heading;
    const px = camera.width / 2 + offset * (w / 150);
    if (deg % 45 === 0) {
      const names = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
      ctx.font = '800 24px "Trebuchet MS", sans-serif';
      ctx.fillStyle = deg === 0 ? '#ffd166' : '#ffe9c4';
      ctx.fillText(names[deg], px, y + 34);
    } else if (deg % 15 === 0) {
      ctx.font = '700 15px "Trebuchet MS", sans-serif';
      ctx.fillStyle = 'rgba(255,233,196,0.75)';
      ctx.fillText(String(Math.floor(deg / 10)).padStart(2, '0'), px, y + 32);
    } else {
      ctx.fillStyle = 'rgba(255,233,196,0.5)';
      ctx.fillRect(px - 1, y + 12, 2, 12);
    }
  }
  ctx.restore();
  // Fixed lubber line and the numeric heading beneath it.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(camera.width / 2 - 9, y + 2);
  ctx.lineTo(camera.width / 2 + 9, y + 2);
  ctx.lineTo(camera.width / 2, y + 16);
  ctx.closePath();
  ctx.fill();
  ctx.font = '800 21px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8ef2ff';
  ctx.fillText('HDG ' + String(heading).padStart(3, '0') + '°', camera.width / 2, y + 50);
}

function drawBar(ctx, x, y, w, label, fraction, colour, text) {
  ctx.textAlign = 'left';
  ctx.font = '700 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffc98a';
  ctx.fillText(label, x, y - 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(text, x + w, y - 6);
  panel(ctx, x, y, w, 17, 8);
  const fillW = clamp(fraction, 0, 1) * (w - 6);
  if (fillW > 2) {
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, fillW, 11, 5);
    ctx.fillStyle = colour;
    ctx.fill();
  }
}

export function drawFlightInstruments(ctx, camera, plane, sortie, time, cockpit) {
  const { width, height } = camera;
  const altitude = Math.max(0, Math.round(plane.y));
  const aboveGround = Math.max(0, Math.round(plane.y - Math.max(terrainHeight(plane.x, plane.z), 0)));
  const speedKnots = Math.round(plane.speed * 1.944);
  const verticalFpm = Math.round(plane.verticalSpeed * 196.85);

  drawCompassStrip(ctx, camera, plane);
  bigReadout(ctx, 18, 86, 'ALTITUDE', String(altitude), 'm', '#8ef2ff', false);
  bigReadout(ctx, width - 214, 86, 'AIRSPEED', String(speedKnots), 'kt', plane.stalled ? '#ff6b5e' : '#a7ffb8', true);

  // Small print under the big numbers: height over ground and climb rate.
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,233,196,0.92)';
  ctx.fillText('AGL ' + aboveGround + ' m   V/S ' + (verticalFpm >= 0 ? '+' : '') + verticalFpm + ' fpm', 22, 204);
  ctx.textAlign = 'right';
  const wind = windAt(time);
  ctx.fillText('WIND ' + Math.round(wind.speed * 1.944) + ' kt gusting', width - 22, 204);

  // Mission banner across the top, below the compass.
  const mission = currentMission(sortie);
  const bannerW = Math.min(680, width * 0.62);
  panel(ctx, width / 2 - bannerW / 2, 80, bannerW, 66, 14);
  ctx.textAlign = 'center';
  ctx.font = '800 23px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(mission.title, width / 2, 110);
  ctx.font = '600 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText(mission.goal, width / 2, 136);

  // Score and round, top corners under the readouts.
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('SCORE ' + sortie.score, 22, 236);
  ctx.textAlign = 'right';
  ctx.fillText('ROUND ' + sortie.round, width - 22, 236);

  if (cockpit) {
    drawCockpitPanel(ctx, camera, plane);
  } else {
    // Chase view: gauges bottom-left, bars bottom-right, throttle by the speed.
    drawRoundGauge(ctx, 84, height - 92, 58, 'ALT m', altitude / 900, String(altitude), null);
    drawRoundGauge(ctx, 222, height - 92, 58, 'SPEED kt', speedKnots / 190, String(speedKnots), 0.86);
    drawRoundGauge(ctx, 360, height - 92, 58, 'RPM x100', 0.18 + plane.throttle * 0.78, String(Math.round(6 + plane.throttle * 19)), 0.88);
    drawBar(ctx, width - 330, height - 138, 300, 'FUEL', plane.fuel / 100,
      plane.fuel < 22 ? '#ff6b5e' : '#ffb35c', Math.round(plane.fuel) + '%');
    drawBar(ctx, width - 330, height - 92, 300, 'AIRFRAME', 1 - plane.damage / 100,
      plane.damage > 55 ? '#ff6b5e' : '#7ee2a8', Math.round(100 - plane.damage) + '% sound');
    drawBar(ctx, width - 330, height - 46, 300, 'THROTTLE', plane.throttle, '#8ef2ff',
      Math.round(plane.throttle * 100) + '%');
  }

  // Warnings that cannot be missed.
  const warnings = [];
  if (plane.stalled) warnings.push({ text: '⚠ STALL — PUSH THE NOSE DOWN', colour: '#ff6b5e' });
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push({ text: '⚠ FUEL LOW — LAND AND TAXI TO THE APRON', colour: '#ffb35c' });
  if (plane.fuel <= 0 && plane.airborne) warnings.push({ text: '⚠ ENGINE SILENT — GLIDE FOR THE STRIP', colour: '#ff6b5e' });
  if (plane.damage > 60 && !plane.crashed) warnings.push({ text: '⚠ AIRFRAME CRITICAL — LAND GENTLY', colour: '#ff6b5e' });
  if (plane.airborne && aboveGround < 46 && plane.verticalSpeed < -6) {
    warnings.push({ text: '⚠ SINK RATE — FLARE NOW', colour: '#ffb35c' });
  }
  warnings.slice(0, 2).forEach((warning, i) => {
    const w = 560;
    const y = height * 0.24 + i * 52;
    ctx.beginPath();
    ctx.roundRect(width / 2 - w / 2, y, w, 44, 10);
    ctx.fillStyle = 'rgba(60,10,10,0.72)';
    ctx.fill();
    ctx.strokeStyle = warning.colour;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '800 22px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = warning.colour;
    ctx.fillText(warning.text, width / 2, y + 30);
  });

  // The sortie message line, above the gauges.
  if (sortie.message && time < sortie.messageUntil) {
    ctx.font = '700 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const w = Math.min(width - 80, ctx.measureText(sortie.message).width + 44);
    panel(ctx, width / 2 - w / 2, height - 196, w, 42, 12);
    ctx.fillStyle = '#fff3dc';
    ctx.fillText(sortie.message, width / 2, height - 168);
  }

  // Stall-speed tick reminder beside the speed readout.
  ctx.font = '700 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = plane.speed < STALL_SPEED + 6 && plane.airborne ? '#ff6b5e' : 'rgba(255,233,196,0.6)';
  ctx.fillText('stall ' + Math.round(STALL_SPEED * 1.944) + ' kt', width - 22, 262);
}

function drawCockpitPanel(ctx, camera, plane) {
  const { width, height } = camera;
  const panelY = height * 0.845;
  const grad = ctx.createLinearGradient(0, panelY, 0, height);
  grad.addColorStop(0, '#3d2f33');
  grad.addColorStop(1, '#1d161c');
  ctx.fillStyle = grad;
  ctx.fillRect(width * 0.08, panelY, width * 0.84, height - panelY);
  ctx.strokeStyle = 'rgba(255,190,130,0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(width * 0.08, panelY, width * 0.84, height - panelY);
  const cy = panelY + (height - panelY) * 0.54;
  const radius = Math.min(52, (height - panelY) * 0.42);
  const altitude = Math.max(0, Math.round(plane.y));
  const speedKnots = Math.round(plane.speed * 1.944);
  drawRoundGauge(ctx, width * 0.2, cy, radius, 'ALT m', altitude / 900, String(altitude), null);
  drawRoundGauge(ctx, width * 0.335, cy, radius, 'SPEED kt', speedKnots / 190, String(speedKnots), 0.86);
  drawArtificialHorizon(ctx, width * 0.5, cy, radius + 6, plane);
  drawRoundGauge(ctx, width * 0.665, cy, radius, 'FUEL', plane.fuel / 100, Math.round(plane.fuel) + '%', null);
  drawRoundGauge(ctx, width * 0.8, cy, radius, 'RPM x100', 0.18 + plane.throttle * 0.78,
    String(Math.round(6 + plane.throttle * 19)), 0.88);
}

function drawArtificialHorizon(ctx, cx, cy, radius, plane) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
  ctx.fillStyle = '#6e5226'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch, -0.6, 0.6) * radius * 1.5;
  ctx.fillStyle = '#7ec8e8';
  ctx.fillRect(-radius * 1.4, -radius * 1.4 + pitchPx, radius * 2.8, radius * 1.4);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-radius * 1.4, pitchPx, radius * 2.8, radius * 1.4);
  ctx.fillStyle = '#fff3dc';
  ctx.fillRect(-radius * 1.4, pitchPx - 1.5, radius * 2.8, 3);
  ctx.restore();
  // Fixed aircraft symbol over the moving horizon.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.62, cy);
  ctx.lineTo(cx - radius * 0.2, cy);
  ctx.lineTo(cx, cy + radius * 0.16);
  ctx.lineTo(cx + radius * 0.2, cy);
  ctx.lineTo(cx + radius * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
}

export function drawTitleBoard(ctx, camera, time) {
  const { width, height } = camera;
  ctx.fillStyle = 'rgba(12,9,32,0.34)';
  ctx.fillRect(0, 0, width, height);
  const w = Math.min(760, width * 0.8);
  const x = width / 2 - w / 2;
  const y = height * 0.13;
  panel(ctx, x, y, w, 392, 22);
  ctx.textAlign = 'center';
  ctx.font = '800 58px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('AURORA WING SORTIE', width / 2, y + 78);
  ctx.font = '600 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText('One old prop plane, a sunset coast, and three kinds of work:', width / 2, y + 118);
  ctx.fillText('thread the aurora rings · drop cargo to the meadow · bring her home gentle.', width / 2, y + 148);
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#8ef2ff';
  const lines = [
    'W / S — throttle        ↑ ↓ — climb / descend        A D or ← → — bank',
    'SPACE — drop cargo / wheel brake        C — cockpit view        P — pause',
    'Mouse held down also steers. Watch fuel, damage and the stall.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, width / 2, y + 196 + i * 34));
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2);
  ctx.font = '800 30px "Trebuchet MS", sans-serif';
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.fillText('PRESS ENTER TO FLY', width / 2, y + 348);
}

export function drawDebriefBoard(ctx, camera, sortie) {
  const { width, height } = camera;
  ctx.fillStyle = 'rgba(12,9,32,0.5)';
  ctx.fillRect(0, 0, width, height);
  const w = Math.min(760, width * 0.82);
  const x = width / 2 - w / 2;
  const y = height * 0.24;
  panel(ctx, x, y, w, 300, 22);
  ctx.textAlign = 'center';
  ctx.font = '800 46px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ff8c6b';
  ctx.fillText(sortie.debriefTitle, width / 2, y + 72);
  ctx.font = '600 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9c4';
  sortie.debriefLines.forEach((line, i) => {
    ctx.fillText(line, width / 2, y + 128 + i * 38);
  });
}

export function drawPauseBoard(ctx, camera) {
  const { width, height } = camera;
  ctx.fillStyle = 'rgba(12,9,32,0.45)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.font = '800 52px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('PAUSED', width / 2, height * 0.44);
  ctx.font = '600 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffe9c4';
  ctx.fillText('The evening holds its breath. Press P to keep flying, R to restart the sortie.', width / 2, height * 0.44 + 46);
}
