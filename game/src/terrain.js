// terrain.js — the Aurora Coast: sea and beach to the west, patchwork fields and a
// winding river in the middle, a small town, forested hills and snow-topped peaks
// to the east, and the home runway the sorties begin and end on.

import { clamp, projectPoint } from './camera.js';

export const RUNWAY = { x: 0, zMin: -430, zMax: 430, halfWidth: 34 };
export const TOWN = { x: 760, z: 980, radius: 340 };

// Deterministic hash so the coast looks the same on every visit.
export function fieldHash(ix, iz) {
  let n = (ix * 374761393 + iz * 668265263) | 0;
  n = (n ^ (n >> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function coastLineX(z) {
  return -920 + Math.sin(z * 0.0011) * 260 + Math.sin(z * 0.00037 + 1.7) * 180;
}

export function riverCenterX(z) {
  return 640 + Math.sin(z * 0.0016) * 230 + Math.sin(z * 0.00051) * 120;
}

function smoothStep(edge0, edge1, value) {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Ground height in metres. Flat at the runway and the town, rolling farmland in
// between, real mountains in the east and north, sea floor below the water.
export function terrainHeight(x, z) {
  const coast = coastLineX(z);
  if (x < coast - 60) return -6;
  let h = 6 + Math.sin(x * 0.0016 + z * 0.0009) * 7 + Math.cos(z * 0.0013 - x * 0.0007) * 6;
  const east = smoothStep(1550, 3400, x);
  h += east * east * 540 + east * Math.sin(z * 0.0011 + x * 0.0006) * 110;
  const north = smoothStep(2750, 4600, z);
  h += north * north * 420;
  const south = smoothStep(-2400, -4200, z);
  h += south * south * 300;
  // Flatten the airfield bowl and the town shelf so landings read fairly.
  const fieldDist = Math.hypot(x - RUNWAY.x, z * 0.55);
  h *= smoothStep(260, 900, fieldDist);
  const townDist = Math.hypot(x - TOWN.x, z - TOWN.z);
  h = h * smoothStep(180, 520, townDist) + 9 * (1 - smoothStep(180, 520, townDist));
  const beach = smoothStep(coast - 60, coast + 260, x);
  return h * beach + 1.5 * (1 - beach);
}

const FIELD_COLOURS = [
  '#5d8f3e', '#6fa34a', '#87b356', '#c9b458', '#a8a04c', '#4c7d46',
  '#7ba24f', '#b5a254', '#5f9448', '#93ad5a', '#d0bd6a', '#54824a',
];
const FOREST_COLOURS = ['#33573a', '#2c4f36', '#3a6240', '#2f5a3c'];

function groundColour(x, z) {
  const coast = coastLineX(z);
  if (x < coast - 40) return null; // open sea, drawn as water
  if (x < coast + 70) return '#e3c98f'; // beach sand
  const h = terrainHeight(x, z);
  if (h > 520) return '#e8e4da'; // snow caps
  if (h > 370) return '#8d8578'; // bare rock
  if (h > 190) return '#4a6b42'; // high forest
  const townDist = Math.hypot(x - TOWN.x, z - TOWN.z);
  if (townDist < TOWN.radius) return fieldHash(Math.floor(x / 200), Math.floor(z / 200)) > 0.5 ? '#9a8f7c' : '#8b8070';
  const ix = Math.floor(x / 200);
  const iz = Math.floor(z / 200);
  const pick = fieldHash(ix, iz);
  if (pick > 0.86) return FOREST_COLOURS[Math.floor(fieldHash(ix + 40, iz) * FOREST_COLOURS.length)];
  return FIELD_COLOURS[Math.floor(pick * FIELD_COLOURS.length * 1.15) % FIELD_COLOURS.length];
}

// Blend an rgb() colour toward the ember horizon so distant ground melts
// into the sky instead of ending at a hard edge.
function mixTowardDusk(rgb, amount) {
  if (amount <= 0.01) return rgb;
  const parts = rgb.match(/\d+/g).map(Number);
  const r = Math.round(parts[0] * (1 - amount) + 198 * amount);
  const g = Math.round(parts[1] * (1 - amount) + 106 * amount);
  const b = Math.round(parts[2] * (1 - amount) + 98 * amount);
  return `rgb(${r},${g},${b})`;
}

function shadeColour(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * factor), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * factor), 0, 255);
  const b = clamp(Math.round((n & 255) * factor), 0, 255);
  return `rgb(${r},${g},${b})`;
}

// Sunset sky: indigo zenith, ember horizon, a low sun in the west, banded clouds.
export function drawSky(ctx, camera, time) {
  const { width, height } = camera;
  const grad = ctx.createLinearGradient(0, 0, 0, height * 0.72);
  grad.addColorStop(0, '#1d1b4b');
  grad.addColorStop(0.34, '#4a2a6e');
  grad.addColorStop(0.58, '#a03d63');
  grad.addColorStop(0.8, '#e8703f');
  grad.addColorStop(1, '#ffb35c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Stars fading in up high, away from the sunset glow.
  ctx.fillStyle = 'rgba(255,244,214,0.8)';
  for (let i = 0; i < 90; i++) {
    const sx = fieldHash(i, 7) * width;
    const sy = fieldHash(i, 13) * height * 0.3;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i * 1.7));
    ctx.globalAlpha = tw * (1 - sy / (height * 0.34));
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The sun sits low over the sea in the west; project it like any landmark.
  const sun = projectPoint(camera, camera.x - 9000, 420, camera.z + 1400);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 340);
    glow.addColorStop(0, 'rgba(255,214,140,0.95)');
    glow.addColorStop(0.18, 'rgba(255,160,80,0.55)');
    glow.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 46, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd98c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 38, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  }
}

// Puffy sunset clouds drifting slowly east, drawn as layered ellipses.
export function drawClouds(ctx, camera, time, plane) {
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    const cx = (fieldHash(i, 31) - 0.5) * 9000 + Math.floor(plane.x / 9000) * 9000 + ((time * 6 + i * 137) % 900);
    const cz = (fieldHash(i, 47) - 0.5) * 9000 + Math.floor(plane.z / 9000) * 9000;
    const cy = 620 + fieldHash(i, 59) * 420;
    clouds.push({ x: cx, y: cy, z: cz, size: 260 + fieldHash(i, 71) * 380, seed: i });
  }
  clouds.sort((a, b) => Math.hypot(b.x - camera.x, b.z - camera.z) - Math.hypot(a.x - camera.x, a.z - camera.z));
  for (const cloud of clouds) {
    const p = projectPoint(camera, cloud.x, cloud.y, cloud.z);
    if (!p || p.depth > 9500) continue;
    const w = cloud.size * p.scale;
    if (w < 14 || p.x < -w || p.x > camera.width + w || p.y < -w * 0.5 || p.y > camera.height) continue;
    const hgt = w * 0.24;
    const warm = clamp(1 - p.depth / 8000, 0.25, 1);
    for (let puff = 0; puff < 5; puff++) {
      const off = (fieldHash(cloud.seed, puff + 3) - 0.5) * w * 0.72;
      const lift = (fieldHash(cloud.seed, puff + 9) - 0.5) * hgt * 0.9;
      const rw = w * (0.3 + fieldHash(cloud.seed, puff + 15) * 0.26);
      ctx.beginPath();
      ctx.ellipse(p.x + off, p.y + lift, rw, rw * 0.42, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${Math.round(120 + 110 * warm)},${Math.round(80 + 70 * warm)},${Math.round(120 + 40 * warm)},0.36)`;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - hgt * 0.32, w * 0.42, hgt * 0.42, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,196,150,0.5)';
    ctx.fill();
  }
}

// The ground itself: a patchwork of projected field cells, far cells first.
export function drawGround(ctx, camera, plane, time) {
  const cell = 200;
  const reach = 4600;
  const minIx = Math.floor((plane.x - reach) / cell);
  const maxIx = Math.floor((plane.x + reach) / cell);
  const minIz = Math.floor((plane.z - reach) / cell);
  const maxIz = Math.floor((plane.z + reach) / cell);
  const quads = [];
  for (let ix = minIx; ix <= maxIx; ix++) {
    for (let iz = minIz; iz <= maxIz; iz++) {
      const x0 = ix * cell;
      const z0 = iz * cell;
      const cx = x0 + cell / 2;
      const cz = z0 + cell / 2;
      const dist = Math.hypot(cx - camera.x, cz - camera.z);
      if (dist > reach + cell) continue;
      // Skip cells squarely behind the eye to save the fill budget.
      const dx = cx - camera.x;
      const dz = cz - camera.z;
      if (dx * Math.sin(camera.heading) + dz * Math.cos(camera.heading) < -cell * 1.6) continue;
      quads.push({ ix, iz, x0, z0, cx, cz, dist });
    }
  }
  quads.sort((a, b) => b.dist - a.dist);
  for (const q of quads) {
    const colour = groundColour(q.cx, q.cz);
    const corners = [
      [q.x0, q.z0], [q.x0 + cell, q.z0], [q.x0 + cell, q.z0 + cell], [q.x0, q.z0 + cell],
    ];
    const pts = corners.map(([x, z]) => {
      const y = colour === null ? 0 : terrainHeight(x, z);
      return projectPoint(camera, x, y, z);
    });
    if (pts.some((p) => !p)) continue;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (colour === null) {
      // Sea: deep violet water, a soft sunset glitter path, dusk haze far off.
      const glitter = clamp(1 - Math.abs(q.cx + 2600) / 3400, 0, 1);
      const shimmer = 0.5 + 0.5 * Math.sin(time * 1.6 + q.cx * 0.004 + q.cz * 0.0028);
      const haze = clamp(q.dist / 4600, 0, 1) * 0.55;
      const r = Math.round((52 + glitter * (26 + shimmer * 38)) * (1 - haze) + 196 * haze);
      const g = Math.round((76 + glitter * (16 + shimmer * 24)) * (1 - haze) + 104 * haze);
      const b = Math.round((126 - glitter * 14) * (1 - haze) + 96 * haze);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
    } else {
      const fog = clamp(1 - q.dist / 5200, 0.34, 1);
      const shaded = shadeColour(colour, 0.55 + fog * 0.55);
      const haze = clamp((q.dist - 1500) / 3200, 0, 1) * 0.62;
      ctx.fillStyle = mixTowardDusk(shaded, haze);
    }
    ctx.fill();
  }
}

// The river ribbon, two bridges, and its sunset sheen.
export function drawRiver(ctx, camera, plane) {
  const step = 160;
  const zStart = Math.floor((plane.z - 4200) / step) * step;
  const segments = [];
  for (let z = zStart; z < plane.z + 4200; z += step) {
    segments.push(z);
  }
  segments.sort((a, b) => Math.abs(b - camera.z) - Math.abs(a - camera.z));
  for (const z of segments) {
    const x1 = riverCenterX(z);
    const x2 = riverCenterX(z + step);
    const w = 46;
    const pts = [
      projectPoint(camera, x1 - w, 3, z),
      projectPoint(camera, x1 + w, 3, z),
      projectPoint(camera, x2 + w, 3, z + step),
      projectPoint(camera, x2 - w, 3, z + step),
    ];
    if (pts.some((p) => !p)) continue;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(86,140,190,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,130,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

// Home runway: asphalt, threshold bars, centreline dashes, numbers, edge lights,
// and a windsock that tells the truth about the gusting crosswind.
export function drawRunway(ctx, camera, time, wind) {
  const { x, zMin, zMax, halfWidth } = RUNWAY;
  const y = 2.2;
  const slab = [
    projectPoint(camera, x - halfWidth, y, zMin),
    projectPoint(camera, x + halfWidth, y, zMin),
    projectPoint(camera, x + halfWidth, y, zMax),
    projectPoint(camera, x - halfWidth, y, zMax),
  ];
  if (slab.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(slab[0].x, slab[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(slab[i].x, slab[i].y);
  ctx.closePath();
  ctx.fillStyle = '#3c3f4a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,196,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Apron and hangars beside the strip.
  const apron = [
    projectPoint(camera, x + halfWidth, y, -260),
    projectPoint(camera, x + halfWidth + 170, y, -260),
    projectPoint(camera, x + halfWidth + 170, y, 60),
    projectPoint(camera, x + halfWidth, y, 60),
  ];
  if (apron.every((p) => p)) {
    ctx.beginPath();
    ctx.moveTo(apron[0].x, apron[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(apron[i].x, apron[i].y);
    ctx.closePath();
    ctx.fillStyle = '#55565e';
    ctx.fill();
  }

  // Threshold piano keys at both ends.
  ctx.fillStyle = '#f4ecd8';
  for (const zEnd of [zMin + 26, zMax - 26]) {
    for (let k = -3; k <= 3; k++) {
      if (k === 0) continue;
      const a = projectPoint(camera, x + k * 8 - 2.6, y + 0.15, zEnd - 16);
      const b = projectPoint(camera, x + k * 8 + 2.6, y + 0.15, zEnd - 16);
      const c = projectPoint(camera, x + k * 8 + 2.6, y + 0.15, zEnd + 16);
      const d = projectPoint(camera, x + k * 8 - 2.6, y + 0.15, zEnd + 16);
      if (!a || !b || !c || !d) continue;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
      ctx.closePath(); ctx.fill();
    }
  }
  // Centreline dashes marching down the strip.
  for (let z = zMin + 90; z < zMax - 60; z += 74) {
    const a = projectPoint(camera, x - 2.2, y + 0.15, z);
    const b = projectPoint(camera, x + 2.2, y + 0.15, z);
    const c = projectPoint(camera, x + 2.2, y + 0.15, z + 38);
    const d = projectPoint(camera, x - 2.2, y + 0.15, z + 38);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  // Edge lights, amber, brighter as dusk deepens.
  for (let z = zMin; z <= zMax; z += 86) {
    for (const side of [-1, 1]) {
      const p = projectPoint(camera, x + side * (halfWidth + 7), y + 1.6, z);
      if (!p) continue;
      const r = clamp(3.4 * p.scale, 1.6, 7);
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 3.2);
      glow.addColorStop(0, 'rgba(255,205,110,0.95)');
      glow.addColorStop(1, 'rgba(255,170,70,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Approach lights reaching out over the fields at the north end.
  for (let i = 1; i <= 6; i++) {
    const p = projectPoint(camera, x, y + 2 + i * 1.5, zMax + i * 62);
    if (!p) continue;
    const blink = Math.sin(time * 4 - i * 0.9) > 0.2 ? 1 : 0.25;
    ctx.fillStyle = `rgba(255,240,190,${blink})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(4 * p.scale, 1.6, 6), 0, Math.PI * 2); ctx.fill();
  }
  drawWindsock(ctx, camera, time, wind);
  drawHangars(ctx, camera);
}

function drawBox(ctx, camera, x, z, w, d, h, wall, roof) {
  const y0 = terrainHeight(x, z);
  const corners = [
    [x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2],
  ];
  const base = corners.map(([cx, cz]) => projectPoint(camera, cx, y0, cz));
  const top = corners.map(([cx, cz]) => projectPoint(camera, cx, y0 + h, cz));
  if (base.some((p) => !p) || top.some((p) => !p)) return;
  const faces = [[0, 1], [1, 2], [2, 3], [3, 0]];
  const lit = [0.82, 1.05, 0.66, 0.92];
  faces.forEach(([a, b], i) => {
    ctx.beginPath();
    ctx.moveTo(base[a].x, base[a].y);
    ctx.lineTo(base[b].x, base[b].y);
    ctx.lineTo(top[b].x, top[b].y);
    ctx.lineTo(top[a].x, top[a].y);
    ctx.closePath();
    ctx.fillStyle = shadeColour(wall, lit[i]);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.moveTo(top[0].x, top[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(top[i].x, top[i].y);
  ctx.closePath();
  ctx.fillStyle = roof;
  ctx.fill();
  // Lit windows on the two tall faces.
  ctx.fillStyle = 'rgba(255,214,130,0.95)';
  const rows = Math.max(1, Math.floor(h / 16));
  const cols = Math.max(2, Math.floor(w / 18));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (fieldHash(Math.round(x) + r * 17, Math.round(z) + c * 29) < 0.45) continue;
      const wx = x - w / 2 + (c + 0.5) * (w / cols);
      const wy = y0 + 6 + r * 15;
      const p = projectPoint(camera, wx, wy, z - d / 2 - 0.4);
      if (!p) continue;
      const s = clamp(3.2 * p.scale, 0.8, 5);
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 1.3);
    }
  }
}

function drawHangars(ctx, camera) {
  drawBox(ctx, camera, 150, -190, 96, 70, 26, '#7d8a96', '#a03d3d');
  drawBox(ctx, camera, 150, -70, 96, 70, 26, '#8a94a0', '#3d5a80');
  drawBox(ctx, camera, 150, 50, 80, 60, 20, '#96a0a8', '#a03d3d');
  // Control tower with a glowing cab.
  drawBox(ctx, camera, 235, -130, 22, 22, 64, '#cbbfa8', '#4a4a55');
  const cab = projectPoint(camera, 235, terrainHeight(235, -130) + 70, -130);
  if (cab) {
    const s = clamp(16 * cab.scale, 3, 30);
    ctx.fillStyle = 'rgba(140,230,255,0.9)';
    ctx.fillRect(cab.x - s / 2, cab.y - s / 3, s, s * 0.62);
    ctx.fillStyle = '#33333d';
    ctx.fillRect(cab.x - s * 0.62, cab.y - s * 0.52, s * 1.24, s * 0.2);
  }
}

function drawWindsock(ctx, camera, time, wind) {
  const x = -95;
  const z = 300;
  const baseY = terrainHeight(x, z);
  const foot = projectPoint(camera, x, baseY, z);
  const tip = projectPoint(camera, x, baseY + 22, z);
  if (!foot || !tip) return;
  ctx.strokeStyle = '#e8e2d2';
  ctx.lineWidth = clamp(2.4 * tip.scale, 1, 4);
  ctx.beginPath(); ctx.moveTo(foot.x, foot.y); ctx.lineTo(tip.x, tip.y); ctx.stroke();
  const flap = Math.sin(time * 6) * 0.14;
  const dirX = Math.sin(wind.heading + flap);
  const dirZ = Math.cos(wind.heading + flap);
  const droop = clamp(1 - wind.speed / 16, 0.12, 0.8);
  const end = projectPoint(camera, x + dirX * 17, baseY + 22 - droop * 9, z + dirZ * 17);
  if (!end) return;
  const mid = projectPoint(camera, x + dirX * 8.5, baseY + 22 - droop * 3.4, z + dirZ * 8.5);
  if (!mid) return;
  const w0 = clamp(4.6 * tip.scale, 1.6, 9);
  ctx.fillStyle = '#ff7a2e';
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y - w0); ctx.lineTo(mid.x, mid.y - w0 * 0.66);
  ctx.lineTo(mid.x, mid.y + w0 * 0.66); ctx.lineTo(tip.x, tip.y + w0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3dc';
  ctx.beginPath();
  ctx.moveTo(mid.x, mid.y - w0 * 0.66); ctx.lineTo(end.x, end.y - w0 * 0.3);
  ctx.lineTo(end.x, end.y + w0 * 0.3); ctx.lineTo(mid.x, mid.y + w0 * 0.66);
  ctx.closePath(); ctx.fill();
}

// The town of Emberwick: warm windows, a church spire, streets of small roofs.
export function drawTown(ctx, camera) {
  const buildings = [];
  for (let i = 0; i < 90; i++) {
    const angle = fieldHash(i, 101) * Math.PI * 2;
    const radius = Math.sqrt(fieldHash(i, 103)) * TOWN.radius;
    const x = TOWN.x + Math.cos(angle) * radius;
    const z = TOWN.z + Math.sin(angle) * radius * 0.82;
    if (Math.abs(x - riverCenterX(z)) < 80) continue;
    buildings.push({
      x, z,
      w: 30 + fieldHash(i, 107) * 44,
      d: 30 + fieldHash(i, 109) * 44,
      h: 16 + fieldHash(i, 113) * (radius < 120 ? 58 : 30),
      wall: ['#c9b294', '#b8a58e', '#d3bfa4', '#a89a88', '#c2a284'][i % 5],
      roof: ['#8c4a3a', '#6e4a52', '#54506e', '#9c5a3c'][i % 4],
    });
  }
  buildings.sort((a, b) => Math.hypot(b.x - camera.x, b.z - camera.z) - Math.hypot(a.x - camera.x, a.z - camera.z));
  for (const b of buildings) drawBox(ctx, camera, b.x, b.z, b.w, b.d, b.h, b.wall, b.roof);
  // Church spire, the town's one tall landmark.
  drawBox(ctx, camera, TOWN.x - 40, TOWN.z + 30, 34, 64, 34, '#d8cbb2', '#5a4a6e');
  const spireBase = terrainHeight(TOWN.x - 40, TOWN.z + 52);
  const a = projectPoint(camera, TOWN.x - 56, spireBase + 34, TOWN.z + 52);
  const b = projectPoint(camera, TOWN.x - 24, spireBase + 34, TOWN.z + 52);
  const apex = projectPoint(camera, TOWN.x - 40, spireBase + 96, TOWN.z + 52);
  if (a && b && apex) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(apex.x, apex.y);
    ctx.closePath();
    ctx.fillStyle = '#463a5e';
    ctx.fill();
    ctx.fillStyle = '#ffd98c';
    ctx.beginPath(); ctx.arc(apex.x, apex.y, clamp(3 * apex.scale, 1.4, 5), 0, Math.PI * 2); ctx.fill();
  }
}

// Pine trees scattered on forest cells and along the river banks.
export function drawTrees(ctx, camera, plane) {
  const cell = 200;
  const trees = [];
  const minIx = Math.floor((plane.x - 2400) / cell);
  const maxIx = Math.floor((plane.x + 2400) / cell);
  const minIz = Math.floor((plane.z - 2400) / cell);
  const maxIz = Math.floor((plane.z + 2400) / cell);
  for (let ix = minIx; ix <= maxIx; ix++) {
    for (let iz = minIz; iz <= maxIz; iz++) {
      const pick = fieldHash(ix, iz);
      const cx = ix * cell + 100;
      const cz = iz * cell + 100;
      if (cx < coastLineX(cz) + 90) continue;
      if (Math.hypot(cx, cz * 0.55) < 420) continue;
      const count = pick > 0.86 ? 9 : pick > 0.72 ? 3 : 0;
      for (let t = 0; t < count; t++) {
        const x = ix * cell + fieldHash(ix * 3 + t, iz) * cell;
        const z = iz * cell + fieldHash(ix, iz * 3 + t) * cell;
        const dist = Math.hypot(x - camera.x, z - camera.z);
        if (dist > 2600) continue;
        const dx = x - camera.x;
        const dz = z - camera.z;
        if (dx * Math.sin(camera.heading) + dz * Math.cos(camera.heading) < -60) continue;
        trees.push({ x, z, dist, seed: ix * 31 + iz * 7 + t });
      }
    }
  }
  trees.sort((a, b) => b.dist - a.dist);
  for (const tree of trees) {
    const groundY = terrainHeight(tree.x, tree.z);
    const height = 17 + fieldHash(tree.seed, 3) * 13;
    const foot = projectPoint(camera, tree.x, groundY, tree.z);
    const top = projectPoint(camera, tree.x, groundY + height, tree.z);
    if (!foot || !top) continue;
    const w = clamp(height * 0.34 * foot.scale, 1.2, 46);
    ctx.fillStyle = '#4a3423';
    ctx.fillRect(foot.x - w * 0.07, foot.y - (foot.y - top.y) * 0.24, w * 0.14, (foot.y - top.y) * 0.24);
    for (let layer = 0; layer < 3; layer++) {
      const ly = foot.y - (foot.y - top.y) * (0.18 + layer * 0.27);
      const lw = w * (1 - layer * 0.27);
      ctx.beginPath();
      ctx.moveTo(foot.x - lw / 2, ly);
      ctx.lineTo(foot.x + lw / 2, ly);
      ctx.lineTo(foot.x, ly - (foot.y - top.y) * 0.42);
      ctx.closePath();
      ctx.fillStyle = ['#2c5233', '#35603a', '#3f6e42'][layer];
      ctx.fill();
    }
  }
}

// A soft contact shadow so height above the fields is always readable.
export function drawAircraftShadow(ctx, camera, plane) {
  const groundY = Math.max(terrainHeight(plane.x, plane.z), 0);
  const heightAbove = plane.y - groundY;
  if (heightAbove > 420) return;
  const p = projectPoint(camera, plane.x + heightAbove * 0.55, groundY + 1, plane.z - heightAbove * 0.18);
  if (!p) return;
  const fade = clamp(1 - heightAbove / 420, 0.08, 0.62);
  const w = clamp(30 * p.scale, 6, 190);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(-(plane.heading - camera.heading));
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.5, w * 0.16, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(18,16,34,${fade})`;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.16, w * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
