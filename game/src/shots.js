// shots.js — deterministic scenes for screenshots. Opening the game with
// ?shot=cover (or rings, landing, cockpit) places the aircraft mid-sortie in
// a composed moment — ring ahead, runway beyond, instruments lit — and holds
// that instant still so the frame can be captured exactly as composed.

import { placeCameraBehindPlane } from './camera.js';

export const SHOT_TIME = 12.4;

const SCENES = {
  // Southbound over the fields: first aurora ring dead ahead, the home runway
  // beyond it, the sea and the setting sun off the right wing.
  cover: {
    cockpit: false,
    plane: {
      x: 302, y: 240, z: 1012, heading: Math.PI + 0.4, pitch: 0.06, roll: -0.3,
      speed: 58, throttle: 0.72, fuel: 76, damage: 8, airborne: true, landed: false,
    },
    sortie: { missionIndex: 0, ringsThreaded: 0, score: 1240, round: 2 },
    message: 'Ring 1 of 6 ahead — thread it clean for the centre bonus.',
  },
  // Banked hard in the slalom, second ring filling the windscreen, coast and
  // sunset beyond, the next rings glowing cyan down the course.
  rings: {
    cockpit: false,
    plane: {
      x: -200, y: 246, z: 340, heading: -1.98, pitch: 0.03, roll: -0.52,
      speed: 63, throttle: 0.82, fuel: 68, damage: 14, airborne: true, landed: false,
    },
    sortie: { missionIndex: 0, ringsThreaded: 1, score: 1480, round: 2 },
    message: 'Ring 1 threaded (+172). Bank left for ring 2 over the coast.',
  },
  // Final approach at dusk: strip ahead with edge lights lit, fuel low,
  // airframe patched, everything riding on a gentle touchdown.
  landing: {
    cockpit: false,
    plane: {
      x: 92, y: 78, z: 892, heading: Math.PI + 0.03, pitch: -0.085, roll: 0.07,
      speed: 36, throttle: 0.34, fuel: 31, damage: 22, airborne: true, landed: false,
      verticalSpeed: -3.1,
    },
    sortie: { missionIndex: 2, ringsThreaded: 0, score: 2260, round: 2 },
    message: 'Final approach — 70 knots, aim for the piano keys, flare late.',
  },
  // Pilot's seat on the cargo run: lit gauges, reflector sight, the marked
  // meadow and its orange smoke ahead over the patchwork fields.
  cockpit: {
    cockpit: true,
    plane: {
      x: 242, y: 302, z: 182, heading: -0.3, pitch: -0.05, roll: -0.14,
      speed: 55, throttle: 0.66, fuel: 59, damage: 6, airborne: true, landed: false,
    },
    sortie: { missionIndex: 1, ringsThreaded: 0, score: 1980, round: 2 },
    message: 'Meadow in sight — SPACE drops the crate under its parachute.',
  },
};

export function shotNameFromLocation() {
  const params = new URLSearchParams(window.location.search);
  const name = params.get('shot');
  return name && SCENES[name] ? name : null;
}

// Compose one scene into the live plane, sortie and camera objects.
export function applyShotScene(name, plane, sortie, camera) {
  const scene = SCENES[name];
  if (!scene) return false;
  Object.assign(plane, scene.plane);
  plane.crashed = false;
  plane.stalled = false;
  plane.shake = 0;
  plane.propAngle = 2.1;
  plane.verticalSpeed = scene.plane.verticalSpeed || 0;
  Object.assign(sortie, scene.sortie);
  sortie.phase = 'flying';
  sortie.cargo = null;
  sortie.cargoDropped = false;
  sortie.message = scene.message;
  sortie.messageUntil = SHOT_TIME + 30;
  placeCameraBehindPlane(camera, plane, scene.cockpit);
  return scene.cockpit;
}
