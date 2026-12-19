// missions.js — the sortie board. Three kinds of work rotate as the evening
// deepens: thread the aurora rings, drop cargo by parachute onto a marked
// meadow, and put the aircraft back on the strip gently, on the centreline,
// before the fuel or the light runs out.

import { clamp, projectPoint } from './camera.js';
import { RUNWAY, terrainHeight } from './terrain.js';

// The ring circuit over the coast, town and river. Each ring faces the next leg.
export const RING_COURSE = [
  { x: 80, y: 215, z: 660, radius: 52 },
  { x: -540, y: 285, z: 90, radius: 52 },
  { x: -280, y: 205, z: -780, radius: 50 },
  { x: 470, y: 270, z: -1080, radius: 50 },
  { x: 980, y: 330, z: -360, radius: 54 },
  { x: 720, y: 240, z: 700, radius: 54 },
];

export const DROP_MEADOW = { x: -430, z: 1350, radius: 120 };

export function createSortie() {
  return {
    phase: 'title', // title | flying | paused | debrief
    missionIndex: 0,
    round: 1,
    score: 0,
    ringsThreaded: 0,
    cargoDropped: false,
    cargo: null,
    message: '',
    messageUntil: 0,
    debriefTitle: '',
    debriefLines: [],
    startedAt: 0,
    missionStartedAt: 0,
  };
}

export function currentMission(sortie) {
  const kinds = ['rings', 'cargo', 'landing'];
  const kind = kinds[sortie.missionIndex % kinds.length];
  if (kind === 'rings') {
    return {
      kind,
      title: 'MISSION ' + (sortie.missionIndex + 1) + ' · THREAD THE AURORA RINGS',
      goal: 'Fly through all 6 glowing rings in order',
      target: RING_COURSE[sortie.ringsThreaded] || null,
    };
  }
  if (kind === 'cargo') {
    return {
      kind,
      title: 'MISSION ' + (sortie.missionIndex + 1) + ' · CARGO FOR THE MEADOW',
      goal: 'Press SPACE over the marked meadow to drop the crate',
      target: { x: DROP_MEADOW.x, y: 30, z: DROP_MEADOW.z, radius: DROP_MEADOW.radius },
    };
  }
  return {
    kind,
    title: 'MISSION ' + (sortie.missionIndex + 1) + ' · BRING HER HOME',
    goal: 'Land on the runway, slow and gentle, near the centreline',
    target: { x: RUNWAY.x, y: 8, z: 0, radius: 90 },
  };
}

export function beginSortie(sortie, time) {
  sortie.phase = 'flying';
  sortie.missionIndex = 0;
  sortie.round = 1;
  sortie.score = 0;
  sortie.ringsThreaded = 0;
  sortie.cargoDropped = false;
  sortie.cargo = null;
  sortie.startedAt = time;
  sortie.missionStartedAt = time;
  say(sortie, 'Throttle up with W, rotate gently, first ring is ahead.', time, 6);
}

export function say(sortie, text, time, seconds) {
  sortie.message = text;
  sortie.messageUntil = time + (seconds || 4);
}

function advanceMission(sortie, plane, time, award, note) {
  sortie.score += award;
  sortie.missionIndex += 1;
  if (sortie.missionIndex % 3 === 0) sortie.round += 1;
  sortie.ringsThreaded = 0;
  sortie.cargoDropped = false;
  sortie.cargo = null;
  sortie.missionStartedAt = time;
  const next = currentMission(sortie);
  say(sortie, note + ' Next: ' + next.goal + '.', time, 7);
  if (next.kind === 'cargo') plane.cargoAboard = true;
}

// Per-frame mission logic. Returns nothing; talks through sortie.message and score.
export function updateMissions(sortie, plane, dt, time, events) {
  if (sortie.phase !== 'flying') return;
  const mission = currentMission(sortie);

  for (const event of events) {
    if (event.type === 'stall') say(sortie, 'STALL — nose down, add throttle, let the speed build.', time, 3.5);
    if (event.type === 'fuel-empty') say(sortie, 'Tank dry. Glide for the strip — you have height, spend it wisely.', time, 6);
    if (event.type === 'takeoff') say(sortie, 'Airborne. ' + mission.goal + '.', time, 5);
    if (event.type === 'crash') {
      sortie.phase = 'debrief';
      sortie.debriefTitle = 'SORTIE LOST';
      sortie.debriefLines = [
        event.reason,
        'Score banked: ' + sortie.score + ' points over ' + sortie.missionIndex + ' missions.',
        'Press ENTER to roll a fresh aircraft out of the hangar.',
      ];
    }
    if (event.type === 'touchdown' && mission.kind === 'landing' && event.onRunway) {
      const centreBonus = Math.round(clamp(60 - Math.abs(plane.x) * 1.6, 0, 60));
      const gentleBonus = event.quality === 'greased' ? 160 : event.quality === 'firm' ? 90 : 30;
      const speedBonus = Math.round(clamp(70 - Math.max(0, plane.speed - 30) * 2.2, 0, 70));
      advanceMission(sortie, plane, time, 200 + centreBonus + gentleBonus + speedBonus,
        'Touchdown ' + event.quality + ' (+' + (200 + centreBonus + gentleBonus + speedBonus) + '). Taxi to the apron to refuel.');
    } else if (event.type === 'touchdown' && event.quality === 'heavy') {
      say(sortie, 'Heavy arrival — the gear groans. Damage ' + Math.round(plane.damage) + '%.', time, 4);
    }
  }

  if (mission.kind === 'rings' && plane.airborne) {
    const ring = RING_COURSE[sortie.ringsThreaded];
    if (ring) {
      const dist = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
      if (dist < ring.radius * 0.92) {
        sortie.ringsThreaded += 1;
        const centred = Math.round(clamp(90 - dist * 1.4, 10, 90));
        if (sortie.ringsThreaded >= RING_COURSE.length) {
          advanceMission(sortie, plane, time, 420 + centred, 'All six rings threaded (+' + (420 + centred) + ').');
        } else {
          sortie.score += 90 + centred;
          say(sortie, 'Ring ' + sortie.ringsThreaded + ' of 6 threaded (+' + (90 + centred) + '). Next ring is marked.', time, 3.5);
        }
      }
    }
  }

  if (mission.kind === 'cargo') {
    if (sortie.cargo && !sortie.cargo.landed) {
      const crate = sortie.cargo;
      crate.vy = Math.max(crate.vy - 9.81 * dt, -7.5); // parachute caps the fall
      crate.x += crate.vx * dt;
      crate.z += crate.vz * dt;
      crate.y += crate.vy * dt;
      crate.vx *= Math.exp(-dt * 0.55);
      crate.vz *= Math.exp(-dt * 0.55);
      const groundY = Math.max(terrainHeight(crate.x, crate.z), 0) + 3;
      if (crate.y <= groundY) {
        crate.y = groundY;
        crate.landed = true;
        const off = Math.hypot(crate.x - DROP_MEADOW.x, crate.z - DROP_MEADOW.z);
        if (off < DROP_MEADOW.radius) {
          const award = 260 + Math.round(clamp(180 - off * 1.5, 0, 180));
          advanceMission(sortie, plane, time, award, 'Crate down in the meadow, ' + Math.round(off) + ' m from the marker (+' + award + ').');
        } else {
          sortie.score += 40;
          advanceMission(sortie, plane, time, 0, 'Crate missed the meadow by ' + Math.round(off - DROP_MEADOW.radius) + ' m. The farmers will find it eventually.');
        }
      }
    }
  }
}

// SPACE over the meadow: the crate leaves with the aircraft's own velocity.
export function dropCargo(sortie, plane, time) {
  const mission = currentMission(sortie);
  if (mission.kind !== 'cargo' || sortie.cargoDropped || !plane.airborne) return false;
  sortie.cargoDropped = true;
  sortie.cargo = {
    x: plane.x, y: plane.y - 4, z: plane.z,
    vx: Math.sin(plane.heading) * plane.speed * 0.92,
    vz: Math.cos(plane.heading) * plane.speed * 0.92,
    vy: plane.verticalSpeed,
    landed: false,
  };
  say(sortie, 'Crate away — watch the parachute drift with the wind.', time, 4);
  return true;
}

// One glowing ring, drawn as a true circle in 3D so it foreshortens honestly.
export function drawRing(ctx, camera, ring, facing, active, time, label) {
  const points = [];
  const segments = 44;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const localX = Math.cos(a) * ring.radius;
    const localY = Math.sin(a) * ring.radius;
    const wx = ring.x + localX * Math.cos(facing);
    const wz = ring.z - localX * Math.sin(facing);
    points.push(projectPoint(camera, wx, ring.y + localY, wz));
  }
  if (points.some((p) => !p)) return;
  const centre = projectPoint(camera, ring.x, ring.y, ring.z);
  if (!centre) return;
  const pulse = 0.75 + 0.25 * Math.sin(time * 3.4);
  const width = clamp(2.6 * centre.scale, 2, 15);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.strokeStyle = active ? `rgba(255,176,66,${0.34 * pulse})` : 'rgba(120,220,255,0.20)';
  ctx.lineWidth = width * 2.7;
  ctx.stroke();
  ctx.strokeStyle = active ? '#ffd166' : 'rgba(150,225,255,0.75)';
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.strokeStyle = active ? '#fff6da' : 'rgba(230,250,255,0.9)';
  ctx.lineWidth = Math.max(1.4, width * 0.38);
  ctx.stroke();
  // Corner lamps around the hoop so it reads as built hardware, not a decal.
  for (let i = 0; i < 8; i++) {
    const p = points[Math.floor((i / 8) * segments)];
    ctx.beginPath();
    ctx.arc(p.x, p.y, clamp(width * 0.62, 1.6, 7), 0, Math.PI * 2);
    ctx.fillStyle = active && Math.sin(time * 5 + i) > -0.2 ? '#fff0b8' : '#9adfff';
    ctx.fill();
  }
  if (label && centre.depth < 2600) {
    ctx.font = '700 ' + clamp(17 * centre.scale, 13, 30) + 'px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(16,12,40,0.6)';
    const w = ctx.measureText(label).width + 18;
    let labelY = centre.y - ring.radius * centre.scale - 34;
    if (labelY < 156) labelY = centre.y + ring.radius * centre.scale + 10;
    ctx.fillRect(centre.x - w / 2, labelY, w, 30);
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(label, centre.x, labelY + 22);
  }
}

export function drawMissionMarkers(ctx, camera, sortie, plane, time) {
  const mission = currentMission(sortie);
  if (mission.kind === 'rings') {
    RING_COURSE.forEach((ring, index) => {
      // Hoops yaw gently toward the pilot so the opening always reads clearly.
      const facing = camera.heading;
      const done = index < sortie.ringsThreaded;
      if (done) return;
      drawRing(ctx, camera, ring, facing, index === sortie.ringsThreaded, time,
        index === sortie.ringsThreaded ? 'RING ' + (index + 1) + ' / 6' : '');
    });
  }
  if (mission.kind === 'cargo') {
    // Painted drop circle on the meadow with a smoke marker.
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const x = DROP_MEADOW.x + Math.cos(a) * DROP_MEADOW.radius;
      const z = DROP_MEADOW.z + Math.sin(a) * DROP_MEADOW.radius;
      pts.push(projectPoint(camera, x, Math.max(terrainHeight(x, z), 0) + 2, z));
    }
    if (pts.every((p) => p)) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,209,102,0.16)';
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const rise = ((time * 14 + i * 26) % 170);
      const p = projectPoint(camera, DROP_MEADOW.x + Math.sin(time + i) * 6, 12 + rise, DROP_MEADOW.z);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp((7 + rise * 0.12) * p.scale, 2, 26), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,150,80,${0.5 - rise / 380})`;
      ctx.fill();
    }
    const labelAt = projectPoint(camera, DROP_MEADOW.x, 190, DROP_MEADOW.z);
    if (labelAt && labelAt.depth < 3200) {
      ctx.font = '700 19px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText('DROP MEADOW', labelAt.x, labelAt.y);
    }
  }
  if (sortie.cargo) drawCargoCrate(ctx, camera, sortie.cargo, time);
}

export function drawCargoCrate(ctx, camera, crate, time) {
  const p = projectPoint(camera, crate.x, crate.y, crate.z);
  if (!p) return;
  const s = clamp(9 * p.scale, 3, 54);
  if (!crate.landed) {
    // Parachute canopy above the crate.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 1.9, s * 1.5, s * 0.62, 0, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#ff8c42';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,220,0.9)';
    ctx.lineWidth = Math.max(1, s * 0.07);
    for (const off of [-1.35, -0.5, 0.5, 1.35]) {
      ctx.beginPath();
      ctx.moveTo(p.x + off * s, p.y - s * 1.9);
      ctx.lineTo(p.x, p.y - s * 0.5);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(p.x - s * 0.55, p.y - s * 0.55, s * 1.1, s * 1.1);
  ctx.strokeStyle = '#5e3c20';
  ctx.lineWidth = Math.max(1, s * 0.09);
  ctx.strokeRect(p.x - s * 0.55, p.y - s * 0.55, s * 1.1, s * 1.1);
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.55, p.y - s * 0.55);
  ctx.lineTo(p.x + s * 0.55, p.y + s * 0.55);
  ctx.moveTo(p.x + s * 0.55, p.y - s * 0.55);
  ctx.lineTo(p.x - s * 0.55, p.y + s * 0.55);
  ctx.stroke();
}

// A bearing arrow at the screen edge pointing at the current objective.
export function drawObjectiveArrow(ctx, camera, sortie, plane) {
  const mission = currentMission(sortie);
  if (!mission.target || sortie.phase !== 'flying') return;
  const dx = mission.target.x - plane.x;
  const dz = mission.target.z - plane.z;
  const dist = Math.hypot(dx, dz);
  const bearing = Math.atan2(dx, dz);
  let relative = bearing - plane.heading;
  while (relative > Math.PI) relative -= Math.PI * 2;
  while (relative < -Math.PI) relative += Math.PI * 2;
  const cx = camera.width / 2;
  const cy = camera.height * 0.42;
  const radius = Math.min(camera.width, camera.height) * 0.25;
  const ax = cx + Math.sin(relative) * radius;
  const ay = cy - Math.cos(relative) * radius * 0.42;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(relative);
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 12);
  ctx.lineTo(0, 5);
  ctx.lineTo(-11, 12);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,209,102,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,8,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  ctx.font = '700 16px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(Math.round(dist) + ' m', ax, ay + 34);
}
