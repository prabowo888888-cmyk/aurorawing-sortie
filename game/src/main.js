// main.js — Aurora Wing Sortie. Boots the canvas, reads keyboard and mouse,
// steps the flight model, and paints the evening in order: sky, clouds,
// ground, river, runway, town, trees, mission markers, the aircraft herself,
// then the instruments the pilot flies by.

import { createChaseCamera, resizeCamera, updateChaseCamera } from './camera.js';
import {
  createAircraft, resetAircraftOnRunway, serviceAircraftOnApron, stepFlightModel,
} from './flight-model.js';
import {
  drawAircraftShadow, drawClouds, drawGround, drawRiver, drawRunway, drawSky,
  drawTown, drawTrees,
} from './terrain.js';
import { drawAircraftChase, drawCockpitFrame } from './aircraft.js';
import {
  beginSortie, createSortie, currentMission, dropCargo, drawMissionMarkers,
  drawObjectiveArrow, updateMissions,
} from './missions.js';
import {
  drawDebriefBoard, drawFlightInstruments, drawPauseBoard, drawTitleBoard,
} from './instruments.js';
import {
  createSoundBank, playMissionFanfare, playRingChime, playStallWarning,
  playTouchdownThud, startAudio, toggleMute, updateAudio,
} from './audio.js';
import { SHOT_TIME, applyShotScene, shotNameFromLocation } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const camera = createChaseCamera();
const plane = createAircraft();
const sortie = createSortie();
const sound = createSoundBank();

let cockpitView = false;
let paused = false;
let elapsed = 0;
const shotName = shotNameFromLocation();
if (shotName) {
  cockpitView = applyShotScene(shotName, plane, sortie, camera);
  elapsed = SHOT_TIME;
}

function fitCanvasToWindow() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  resizeCamera(camera, canvas.width, canvas.height);
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();
if (shotName) applyShotScene(shotName, plane, sortie, camera);

// --- input ---------------------------------------------------------------
const keysDown = new Set();
const mouse = { held: false, x: 0.5, y: 0.5 };

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (event.repeat) return;
  keysDown.add(key);
  startAudio(sound);
  if (key === 'enter') {
    if (sortie.phase === 'title' || sortie.phase === 'debrief') startFreshSortie();
  } else if (key === 'p' && sortie.phase === 'flying') {
    paused = !paused;
  } else if (key === 'c') {
    cockpitView = !cockpitView;
  } else if (key === 'm') {
    toggleMute(sound);
  } else if (key === 'r' && sortie.phase !== 'title') {
    startFreshSortie();
  } else if (key === ' ') {
    if (sortie.phase === 'flying' && plane.airborne) dropCargo(sortie, plane, elapsed);
  }
});
window.addEventListener('keyup', (event) => keysDown.delete(event.key.toLowerCase()));
canvas.addEventListener('pointerdown', (event) => {
  mouse.held = true;
  mouse.x = event.clientX / window.innerWidth;
  mouse.y = event.clientY / window.innerHeight;
  startAudio(sound);
  if (sortie.phase === 'title' || sortie.phase === 'debrief') startFreshSortie();
});
window.addEventListener('pointerup', () => { mouse.held = false; });
canvas.addEventListener('pointermove', (event) => {
  mouse.x = event.clientX / window.innerWidth;
  mouse.y = event.clientY / window.innerHeight;
});

function startFreshSortie() {
  resetAircraftOnRunway(plane);
  beginSortie(sortie, elapsed);
  paused = false;
  cockpitView = false;
}

function readControls() {
  return {
    throttleUp: keysDown.has('w') || keysDown.has('shift'),
    throttleDown: keysDown.has('s') || keysDown.has('control'),
    pitchUp: keysDown.has('arrowup'),
    pitchDown: keysDown.has('arrowdown'),
    rollLeft: keysDown.has('a') || keysDown.has('arrowleft'),
    rollRight: keysDown.has('d') || keysDown.has('arrowright'),
    mousePitch: mouse.held ? (0.5 - mouse.y) * 1.5 : null,
    mouseRoll: mouse.held ? (mouse.x - 0.5) * 2.1 : null,
    brake: keysDown.has(' ') && !plane.airborne,
  };
}

// --- simulation ------------------------------------------------------------
let previousRings = 0;
let previousMission = 0;

function stepSimulation(dt) {
  const events = [];
  if (sortie.phase === 'flying' && !paused) {
    stepFlightModel(plane, readControls(), dt, elapsed, events);
    if (serviceAircraftOnApron(plane, dt)) {
      sortie.message = 'Refuelling and patching on the apron — fuel ' + Math.round(plane.fuel) + '%.';
      sortie.messageUntil = elapsed + 1.2;
    }
    updateMissions(sortie, plane, dt, elapsed, events);
    for (const event of events) {
      if (event.type === 'stall') playStallWarning(sound);
      if (event.type === 'touchdown') playTouchdownThud(sound, event.quality === 'heavy');
      if (event.type === 'crash') playTouchdownThud(sound, true);
    }
    if (sortie.ringsThreaded > previousRings) playRingChime(sound, sortie.ringsThreaded);
    if (sortie.missionIndex > previousMission) playMissionFanfare(sound);
    previousRings = sortie.ringsThreaded;
    previousMission = sortie.missionIndex;
  } else if (sortie.phase === 'title') {
    plane.propAngle += dt * 3.2; // idle putter on the strip
    plane.throttle = 0.06;
  } else if (sortie.phase === 'debrief') {
    stepFlightModel(plane, readControls(), dt, elapsed, events);
  }
  updateChaseCamera(camera, plane, dt, cockpitView);
  updateAudio(sound, plane);
}

// --- painting ---------------------------------------------------------------
function paintScene() {
  drawSky(ctx, camera, elapsed);
  drawClouds(ctx, camera, elapsed, plane);
  drawGround(ctx, camera, plane, elapsed);
  drawRiver(ctx, camera, plane);
  drawRunway(ctx, camera, elapsed, { heading: Math.PI * 0.62, speed: 9 });
  drawTown(ctx, camera);
  drawTrees(ctx, camera, plane);
  drawMissionMarkers(ctx, camera, sortie, plane, elapsed);
  drawAircraftShadow(ctx, camera, plane);
  if (cockpitView) {
    drawCockpitFrame(ctx, camera, plane, elapsed);
  } else {
    drawAircraftChase(ctx, camera, plane, elapsed);
  }
  if (sortie.phase === 'flying') {
    drawObjectiveArrow(ctx, camera, sortie, plane);
    drawFlightInstruments(ctx, camera, plane, sortie, elapsed, cockpitView);
    if (paused) drawPauseBoard(ctx, camera);
  } else if (sortie.phase === 'title') {
    drawFlightInstruments(ctx, camera, plane, sortie, elapsed, cockpitView);
    drawTitleBoard(ctx, camera, elapsed);
  } else if (sortie.phase === 'debrief') {
    drawFlightInstruments(ctx, camera, plane, sortie, elapsed, cockpitView);
    drawDebriefBoard(ctx, camera, sortie);
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  if (!shotName) {
    elapsed += dt;
    // Two half-steps keep ground contact honest at low frame rates.
    stepSimulation(dt / 2);
    stepSimulation(dt / 2);
  }
  paintScene();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for curious pilots in the console; harmless in play.
window.auroraWing = { plane, sortie, camera, currentMission: () => currentMission(sortie) };
