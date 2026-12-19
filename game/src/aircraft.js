// aircraft.js — the Aurora Wing herself, drawn as a built machine: riveted
// fuselage, fabric wings with struts, a spinning prop, glass canopy, tail
// feathers, nav lights and exhaust haze. Plus the cockpit frame for pilot view.

import { clamp } from './camera.js';

function roundedPanel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// Chase view: the aircraft large in frame, banking and pitching with the model.
// scale is pixels per metre at the aircraft; the wingspan is about 13 metres.
export function drawAircraftChase(ctx, camera, plane, time) {
  const cx = camera.width / 2;
  const cy = camera.height * 0.575 - plane.pitch * camera.height * 0.1;
  const shakeX = plane.shake > 0 ? Math.sin(time * 47) * plane.shake * 5 : 0;
  const shakeY = plane.shake > 0 ? Math.cos(time * 53) * plane.shake * 4 : 0;
  const unit = Math.min(camera.width, camera.height) / 17.6; // one metre, roughly
  ctx.save();
  ctx.translate(cx + shakeX, cy + shakeY);
  ctx.rotate(plane.roll * 0.66);
  ctx.scale(unit, unit);
  const pitchSquash = 1 - Math.abs(plane.pitch) * 0.24;
  ctx.scale(1, pitchSquash);

  // Exhaust haze trailing from the cowling.
  for (let i = 0; i < 6; i++) {
    const puff = ((time * 2.4 + i / 6) % 1);
    ctx.beginPath();
    ctx.ellipse((i % 2 === 0 ? -0.55 : 0.55) * (1 + puff), 0.72 + puff * 0.7, 0.34 + puff * 0.85, 0.2 + puff * 0.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(220,214,230,${0.16 * (1 - puff) * (0.3 + plane.throttle)})`;
    ctx.fill();
  }

  // Main wing, behind the fuselage, with dihedral and sunset-lit top skin.
  const wingGrad = ctx.createLinearGradient(-6.6, 0, 6.6, 0);
  wingGrad.addColorStop(0, '#b8433a');
  wingGrad.addColorStop(0.24, '#e8703f');
  wingGrad.addColorStop(0.5, '#f4a259');
  wingGrad.addColorStop(0.76, '#e8703f');
  wingGrad.addColorStop(1, '#a83a34');
  ctx.beginPath();
  ctx.moveTo(-6.6, -0.62);
  ctx.lineTo(-1.1, -0.18);
  ctx.lineTo(1.1, -0.18);
  ctx.lineTo(6.6, -0.62);
  ctx.lineTo(6.45, 0.34);
  ctx.lineTo(1.15, 0.78);
  ctx.lineTo(-1.15, 0.78);
  ctx.lineTo(-6.45, 0.34);
  ctx.closePath();
  ctx.fillStyle = wingGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,26,22,0.75)';
  ctx.lineWidth = 0.07;
  ctx.stroke();
  // Wing ribs and aileron hinge lines.
  ctx.strokeStyle = 'rgba(120,44,30,0.4)';
  ctx.lineWidth = 0.045;
  for (let rib = -6; rib <= 6; rib++) {
    if (rib === 0) continue;
    ctx.beginPath();
    ctx.moveTo(rib * 1.02, -0.6 + Math.abs(rib) * 0.012);
    ctx.lineTo(rib * 1.0, 0.42 + (6 - Math.abs(rib)) * 0.05);
    ctx.stroke();
  }
  // Cream wing stripes near the tips.
  ctx.fillStyle = '#fff3dc';
  ctx.fillRect(-6.05, -0.58, 0.62, 0.94);
  ctx.fillRect(5.43, -0.58, 0.62, 0.94);
  // Roundels: teal disc, cream ring, ember centre — the Aurora Coast mark.
  for (const side of [-1, 1]) {
    const rx = side * 4.35;
    ctx.beginPath(); ctx.arc(rx, 0.02, 0.62, 0, Math.PI * 2);
    ctx.fillStyle = '#1f6f6b'; ctx.fill();
    ctx.beginPath(); ctx.arc(rx, 0.02, 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3dc'; ctx.fill();
    ctx.beginPath(); ctx.arc(rx, 0.02, 0.24, 0, Math.PI * 2);
    ctx.fillStyle = '#e8703f'; ctx.fill();
  }
  // Struts from fuselage to wing.
  ctx.strokeStyle = '#5a3a2e';
  ctx.lineWidth = 0.1;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 0.55, 0.95); ctx.lineTo(side * 2.7, 0.18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 0.55, 0.95); ctx.lineTo(side * 3.6, 0.1); ctx.stroke();
  }

  // Fixed undercarriage with spats and wheels, always down on this old bird.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#4a3428';
    ctx.lineWidth = 0.13;
    ctx.beginPath(); ctx.moveTo(side * 0.7, 0.75); ctx.lineTo(side * 1.55, 1.72); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(side * 0.2, 0.9); ctx.lineTo(side * 1.55, 1.72); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 1.62, 1.86, 0.42, 0.55, side * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#2e2a33';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * 1.62, 1.86, 0.2, 0.3, side * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#c9b294';
    ctx.fill();
  }
  ctx.strokeStyle = '#4a3428';
  ctx.lineWidth = 0.11;
  ctx.beginPath(); ctx.moveTo(-1.55, 1.72); ctx.lineTo(1.55, 1.72); ctx.stroke();

  // Tail feathers, closest to the camera and largest.
  const tailGrad = ctx.createLinearGradient(-2.9, 0, 2.9, 0);
  tailGrad.addColorStop(0, '#a83a34');
  tailGrad.addColorStop(0.5, '#e8703f');
  tailGrad.addColorStop(1, '#a83a34');
  ctx.beginPath();
  ctx.moveTo(-2.95, 1.32);
  ctx.lineTo(-0.5, 1.06);
  ctx.lineTo(0.5, 1.06);
  ctx.lineTo(2.95, 1.32);
  ctx.lineTo(2.8, 1.86);
  ctx.lineTo(0.45, 1.62);
  ctx.lineTo(-0.45, 1.62);
  ctx.lineTo(-2.8, 1.86);
  ctx.closePath();
  ctx.fillStyle = tailGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,26,22,0.7)';
  ctx.lineWidth = 0.06;
  ctx.stroke();
  ctx.fillStyle = '#fff3dc';
  ctx.fillRect(-2.62, 1.3, 0.4, 0.52);
  ctx.fillRect(2.22, 1.3, 0.4, 0.52);
  // Fin and rudder rising behind the canopy.
  ctx.beginPath();
  ctx.moveTo(-0.16, 1.5);
  ctx.quadraticCurveTo(-0.2, 0.2, 0.05, -0.28);
  ctx.quadraticCurveTo(0.34, 0.24, 0.3, 1.5);
  ctx.closePath();
  ctx.fillStyle = '#c24a3a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,26,22,0.6)';
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0.06, 0.62, 0.17, 0, Math.PI * 2); ctx.fill();

  // Fuselage: a tapered, riveted tube with a cream cheatline.
  const bodyGrad = ctx.createLinearGradient(-1.05, 0, 1.05, 0);
  bodyGrad.addColorStop(0, '#8c3a34');
  bodyGrad.addColorStop(0.3, '#d95f43');
  bodyGrad.addColorStop(0.52, '#f0824f');
  bodyGrad.addColorStop(0.74, '#d95f43');
  bodyGrad.addColorStop(1, '#7e332e');
  ctx.beginPath();
  ctx.moveTo(0, -1.72);
  ctx.bezierCurveTo(0.92, -1.6, 1.06, -0.7, 0.94, 0.25);
  ctx.bezierCurveTo(0.82, 1.05, 0.42, 1.72, 0, 1.86);
  ctx.bezierCurveTo(-0.42, 1.72, -0.82, 1.05, -0.94, 0.25);
  ctx.bezierCurveTo(-1.06, -0.7, -0.92, -1.6, 0, -1.72);
  ctx.closePath();
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,26,22,0.65)';
  ctx.lineWidth = 0.055;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,243,220,0.85)';
  ctx.lineWidth = 0.14;
  ctx.beginPath();
  ctx.moveTo(-0.9, 0.62);
  ctx.quadraticCurveTo(0, 0.94, 0.9, 0.62);
  ctx.stroke();
  // Rivet lines down the spine.
  ctx.fillStyle = 'rgba(90,36,28,0.55)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(-0.62 + (i % 2) * 1.24, -0.9 + i * 0.3, 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  // Registration letters on the rear fuselage.
  ctx.fillStyle = '#fff3dc';
  ctx.font = '700 0.42px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AW-7', 0, 1.34);

  // Glass canopy with the pilot's helmet inside and sunset glinting off it.
  const canopyGrad = ctx.createLinearGradient(-0.62, -1.3, 0.62, -0.1);
  canopyGrad.addColorStop(0, 'rgba(190,240,255,0.95)');
  canopyGrad.addColorStop(0.45, 'rgba(90,160,205,0.9)');
  canopyGrad.addColorStop(1, 'rgba(40,80,130,0.92)');
  ctx.beginPath();
  ctx.ellipse(0, -0.62, 0.6, 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = canopyGrad;
  ctx.fill();
  ctx.strokeStyle = '#5a2e26';
  ctx.lineWidth = 0.08;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -0.44, 0.3, 0.36, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7a4a2e'; // leather helmet
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-0.2, -0.98, 0.2, 0.42, -0.4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,240,205,0.75)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,60,90,0.8)';
  ctx.lineWidth = 0.05;
  ctx.beginPath(); ctx.moveTo(-0.6, -0.62); ctx.lineTo(0.6, -0.62); ctx.stroke();

  // Engine cowling and the spinning prop disc at the nose.
  ctx.beginPath();
  ctx.ellipse(0, -1.66, 0.78, 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#6e2f2a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,18,16,0.8)';
  ctx.lineWidth = 0.05;
  ctx.stroke();
  const propBlur = clamp(plane.throttle * 1.4 + plane.speed / 130, 0.12, 1);
  ctx.beginPath();
  ctx.ellipse(0, -1.78, 2.35, 0.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(46,36,44,${0.22 * propBlur})`;
  ctx.fill();
  ctx.strokeStyle = `rgba(255,220,170,${0.4 * propBlur})`;
  ctx.lineWidth = 0.07;
  ctx.beginPath();
  ctx.ellipse(0, -1.78, 2.35, 0.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Two blades caught mid-spin, plus the spinner.
  ctx.save();
  ctx.translate(0, -1.78);
  ctx.rotate(Math.sin(plane.propAngle) * 0.16);
  const bladeReach = 2.3 * Math.abs(Math.cos(plane.propAngle * 0.5)) + 0.5;
  ctx.fillStyle = `rgba(58,38,30,${0.55 + propBlur * 0.4})`;
  ctx.beginPath();
  ctx.ellipse(-bladeReach / 2, 0, bladeReach / 2, 0.13, 0.06, 0, Math.PI * 2);
  ctx.ellipse(bladeReach / 2, 0, bladeReach / 2, 0.13, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.ellipse(-bladeReach + 0.14, 0.03, 0.16, 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(bladeReach - 0.14, -0.03, 0.16, 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, -1.78, 0.3, 0, Math.PI * 2);
  ctx.fillStyle = '#e8b34b';
  ctx.fill();
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = 0.05;
  ctx.stroke();

  // Navigation lights: red port, green starboard, white strobe on the tail.
  const blink = Math.sin(time * 6.4) > 0.55;
  drawNavLight(ctx, -6.55, -0.14, '#ff4a4a', 0.17);
  drawNavLight(ctx, 6.55, -0.14, '#3aff7a', 0.17);
  if (blink) drawNavLight(ctx, 0, 1.88, '#ffffff', 0.2);
  // Damage smoke when the airframe is hurt.
  if (plane.damage > 45) {
    for (let i = 0; i < 5; i++) {
      const puff = ((time * 1.7 + i / 5) % 1);
      ctx.beginPath();
      ctx.ellipse(Math.sin(i * 2.4) * 0.4, -1.2 + puff * 2.6, 0.3 + puff * 0.9, 0.24 + puff * 0.6, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(40,36,44,${0.4 * (1 - puff)})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawNavLight(ctx, x, y, colour, radius) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * 4.4);
  glow.addColorStop(0, colour);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, radius * 4.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x, y, radius * 0.55, 0, Math.PI * 2); ctx.fill();
}

// Cockpit view: pillars, coaming, gunsight ring and the top of the nose,
// leaving the instruments module to fill the panel with lit gauges.
export function drawCockpitFrame(ctx, camera, plane, time) {
  const { width, height } = camera;
  const shakeX = plane.shake > 0 ? Math.sin(time * 47) * plane.shake * 4 : 0;
  ctx.save();
  ctx.translate(shakeX, 0);
  // Nose and prop arc low in the frame.
  const noseGrad = ctx.createLinearGradient(0, height * 0.62, 0, height * 0.86);
  noseGrad.addColorStop(0, '#d95f43');
  noseGrad.addColorStop(1, '#8c3a34');
  ctx.beginPath();
  ctx.moveTo(width * 0.36, height * 0.86);
  ctx.quadraticCurveTo(width * 0.44, height * 0.66, width * 0.5, height * 0.645);
  ctx.quadraticCurveTo(width * 0.56, height * 0.66, width * 0.64, height * 0.86);
  ctx.closePath();
  ctx.fillStyle = noseGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,26,22,0.7)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(width * 0.5, height * 0.65, width * 0.125, height * 0.04, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46,36,44,0.24)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,220,170,0.45)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Wing roots sweeping out of the lower corners.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const innerX = width * (0.5 + side * 0.13);
    const outerX = width * (0.5 + side * 0.52);
    ctx.moveTo(innerX, height * 0.84);
    ctx.lineTo(outerX, height * 0.74);
    ctx.lineTo(outerX, height * 0.82);
    ctx.lineTo(innerX, height * 0.94);
    ctx.closePath();
    ctx.fillStyle = side < 0 ? '#c24a3a' : '#d95f43';
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,26,22,0.6)';
    ctx.stroke();
  }
  // Canopy pillars and header rail.
  ctx.fillStyle = '#3a2c30';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(width * 0.045, 0); ctx.lineTo(width * 0.105, height * 0.78); ctx.lineTo(0, height * 0.86);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(width, 0); ctx.lineTo(width * 0.955, 0); ctx.lineTo(width * 0.895, height * 0.78); ctx.lineTo(width, height * 0.86);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, width, height * 0.045);
  ctx.strokeStyle = 'rgba(255,190,130,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(width * 0.045, 0); ctx.lineTo(width * 0.105, height * 0.78); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(width * 0.955, 0); ctx.lineTo(width * 0.895, height * 0.78); ctx.stroke();
  // Reflector sight: a glowing ring the pilot threads rings with.
  const sightX = width * 0.5;
  const sightY = height * 0.42;
  ctx.strokeStyle = 'rgba(140,255,190,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(sightX, sightY, 34, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sightX - 48, sightY); ctx.lineTo(sightX - 14, sightY);
  ctx.moveTo(sightX + 14, sightY); ctx.lineTo(sightX + 48, sightY);
  ctx.moveTo(sightX, sightY - 48); ctx.lineTo(sightX, sightY - 14);
  ctx.stroke();
  ctx.fillStyle = 'rgba(140,255,190,0.95)';
  ctx.beginPath(); ctx.arc(sightX, sightY, 3.4, 0, Math.PI * 2); ctx.fill();
  // Coaming lip above the instrument panel.
  ctx.beginPath();
  ctx.moveTo(width * 0.1, height * 0.8);
  ctx.quadraticCurveTo(width * 0.5, height * 0.735, width * 0.9, height * 0.8);
  ctx.lineTo(width * 0.9, height * 0.845);
  ctx.quadraticCurveTo(width * 0.5, height * 0.785, width * 0.1, height * 0.845);
  ctx.closePath();
  ctx.fillStyle = '#2c2226';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,130,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export { roundedPanel };
