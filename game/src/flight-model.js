// flight-model.js — how the Aurora Wing flies: throttle and drag, banked turns,
// a honest stall, gusting wind, fuel burn, and ground contact that can be a
// greased landing, a bent undercarriage, or a wreck, depending on how you arrive.

import { clamp, wrapAngle } from './camera.js';
import { RUNWAY, terrainHeight } from './terrain.js';

export const STALL_SPEED = 27; // metres per second, about 52 knots
export const MAX_SPEED = 96;

export function createAircraft() {
  return {
    x: 0, y: 4.4, z: -360,
    heading: 0, pitch: 0, roll: 0,
    speed: 0, verticalSpeed: 0,
    throttle: 0, fuel: 100, damage: 0,
    airborne: false, stalled: false, crashed: false, landed: true,
    propAngle: 0, shake: 0, gearDown: true,
  };
}

export function resetAircraftOnRunway(plane) {
  Object.assign(plane, createAircraft());
  return plane;
}

// Wind from the sea, gusting: the sock, the drift and the turbulence agree.
export function windAt(time) {
  const gust = Math.sin(time * 0.53) * 0.5 + Math.sin(time * 1.31 + 2.1) * 0.34 + Math.sin(time * 3.7) * 0.16;
  return {
    heading: Math.PI * 0.62 + Math.sin(time * 0.11) * 0.24, // roughly from the south-west
    speed: 7.5 + gust * 4.6,
    gust,
  };
}

// controls: { throttleUp, throttleDown, pitchUp, pitchDown, rollLeft, rollRight,
//             mousePitch, mouseRoll, brake } — mouse values are -1..1 or null.
export function stepFlightModel(plane, controls, dt, time, events) {
  if (plane.crashed) {
    plane.speed = Math.max(0, plane.speed - 26 * dt);
    plane.propAngle += plane.speed * dt * 0.4;
    return;
  }
  const wind = windAt(time);

  // Throttle lever: keys wind it up or down, it stays where you leave it.
  if (controls.throttleUp) plane.throttle = clamp(plane.throttle + dt * 0.55, 0, 1);
  if (controls.throttleDown) plane.throttle = clamp(plane.throttle - dt * 0.7, 0, 1);
  if (plane.fuel <= 0) plane.throttle = 0;

  // Pitch and roll answer at every speed, but the controls go mushy in the stall.
  const authority = clamp(plane.speed / 46, 0.24, 1);
  let pitchInput = 0;
  if (controls.pitchUp) pitchInput += 1;
  if (controls.pitchDown) pitchInput -= 1;
  if (controls.mousePitch !== null && controls.mousePitch !== undefined) {
    pitchInput += clamp(controls.mousePitch - plane.pitch * 2.4, -1, 1);
  }
  let rollInput = 0;
  if (controls.rollLeft) rollInput -= 1;
  if (controls.rollRight) rollInput += 1;
  if (controls.mouseRoll !== null && controls.mouseRoll !== undefined) {
    rollInput += clamp(controls.mouseRoll - plane.roll * 1.15, -1, 1);
  }
  const targetPitch = clamp(pitchInput, -1, 1) * 0.46;
  const targetRoll = clamp(rollInput, -1, 1) * 1.08;
  plane.pitch += (targetPitch - plane.pitch) * (1 - Math.exp(-dt * (2.1 + authority * 2.4)));
  plane.roll += (targetRoll - plane.roll) * (1 - Math.exp(-dt * (2.4 + authority * 2.8)));
  if (!plane.airborne) {
    plane.roll *= Math.exp(-dt * 6);
    if (plane.speed < STALL_SPEED + 4) plane.pitch = Math.min(plane.pitch, 0.02);
  }

  // The stall: too slow with the nose up and the wing lets go, nose drops, buffet.
  const wasStalled = plane.stalled;
  plane.stalled = plane.airborne && plane.speed < STALL_SPEED && plane.pitch > -0.12;
  if (plane.stalled) {
    plane.pitch -= dt * 0.85;
    plane.shake = Math.min(1, plane.shake + dt * 3);
    if (!wasStalled) events.push({ type: 'stall' });
  } else {
    plane.shake = Math.max(0, plane.shake - dt * 2.2);
  }

  // Energy: engine thrust against drag, gravity along the flight path, turn bleed.
  const thrust = plane.throttle * 15.5;
  const drag = 0.00165 * plane.speed * plane.speed + Math.abs(plane.roll) * plane.speed * 0.045;
  const gravityAlongPath = -Math.sin(plane.pitch) * 9.81 * (plane.airborne ? 1 : 0);
  let accel = thrust - drag + gravityAlongPath;
  if (!plane.airborne) {
    accel -= 1.1; // rolling resistance
    if (controls.brake) accel -= 9;
  }
  plane.speed = clamp(plane.speed + accel * dt, 0, MAX_SPEED + 26);

  // Banked turns: heading follows the bank, tighter when slow, wider when fast.
  if (plane.airborne) {
    const turnRate = (9.81 * Math.tan(clamp(plane.roll, -1.15, 1.15))) / Math.max(plane.speed, 18);
    plane.heading = wrapAngle(plane.heading + clamp(turnRate, -0.85, 0.85) * dt);
  } else if (plane.speed > 4) {
    // Nose-wheel steering on the ground.
    plane.heading = wrapAngle(plane.heading + clamp(rollInput, -1, 1) * 0.24 * dt * clamp(plane.speed / 22, 0.2, 1));
  }

  // Vertical speed from pitch and lift; sinking hard when stalled or slow.
  const liftFactor = clamp((plane.speed - STALL_SPEED * 0.72) / 30, 0, 1);
  if (plane.airborne) {
    plane.verticalSpeed = Math.sin(plane.pitch) * plane.speed * (0.35 + liftFactor * 0.75)
      - (plane.stalled ? 7.5 : (1 - liftFactor) * 4.2);
  } else {
    plane.verticalSpeed = 0;
  }

  // Move, with the wind pushing the airframe sideways over the ground.
  const windPush = plane.airborne ? 0.82 : 0.12;
  plane.x += (Math.sin(plane.heading) * plane.speed + Math.sin(wind.heading) * wind.speed * windPush) * dt;
  plane.z += (Math.cos(plane.heading) * plane.speed + Math.cos(wind.heading) * wind.speed * windPush) * dt;
  plane.y += plane.verticalSpeed * dt;

  // Gusts knock the wings about near the ground and in the hills.
  if (plane.airborne) {
    const rough = clamp(1 - (plane.y - terrainHeight(plane.x, plane.z)) / 260, 0.15, 1);
    plane.roll += Math.sin(time * 2.9 + plane.x * 0.01) * wind.gust * 0.11 * rough * dt;
    plane.pitch += Math.sin(time * 3.6 + 1.3) * wind.gust * 0.045 * rough * dt;
  }

  plane.propAngle += dt * (6 + plane.throttle * 96 + plane.speed * 0.35);

  // Fuel burn: full throttle drinks, idle sips. An empty tank means gliding home.
  if (plane.throttle > 0.02 && plane.fuel > 0) {
    plane.fuel = Math.max(0, plane.fuel - dt * (0.16 + plane.throttle * plane.throttle * 0.85));
    if (plane.fuel === 0) events.push({ type: 'fuel-empty' });
  }

  handleGroundContact(plane, dt, events);
}

export function isOverRunway(plane) {
  return Math.abs(plane.x - RUNWAY.x) < RUNWAY.halfWidth && plane.z > RUNWAY.zMin && plane.z < RUNWAY.zMax;
}

function handleGroundContact(plane, dt, events) {
  const groundY = Math.max(terrainHeight(plane.x, plane.z), 0) + 2.4;
  const onRunway = isOverRunway(plane);
  if (plane.y > groundY + 0.4) {
    if (!plane.airborne && plane.speed > STALL_SPEED + 2 && plane.pitch > 0.03) {
      plane.airborne = true;
      plane.landed = false;
      events.push({ type: 'takeoff' });
    } else if (plane.airborne) {
      plane.landed = false;
    }
    return;
  }
  // Touching the earth: how gently decides everything.
  const sink = -plane.verticalSpeed;
  const bankAtTouch = Math.abs(plane.roll);
  if (plane.airborne) {
    const gentle = sink < 3.4 && bankAtTouch < 0.34 && plane.speed < 58;
    const rough = sink < 6.4 && bankAtTouch < 0.62;
    if (!onRunway && sink > 2.6) {
      registerCrash(plane, events, 'You ditched into the fields at ' + Math.round(sink * 3.6) + ' km/h downward. The wing folded.');
      return;
    }
    if (gentle) {
      plane.damage = clamp(plane.damage + sink * 1.1, 0, 100);
      events.push({ type: 'touchdown', quality: sink < 1.6 ? 'greased' : 'firm', sink, onRunway });
    } else if (rough) {
      plane.damage = clamp(plane.damage + 14 + sink * 3.2, 0, 100);
      plane.shake = 1;
      events.push({ type: 'touchdown', quality: 'heavy', sink, onRunway });
      if (plane.damage >= 100) {
        registerCrash(plane, events, 'The undercarriage tore away on that arrival. The sortie ends in the grass.');
        return;
      }
    } else {
      registerCrash(plane, events, 'That arrival was a crash, not a landing: ' + Math.round(sink * 3.6) + ' km/h down with ' + Math.round(bankAtTouch * 57) + ' degrees of bank.');
      return;
    }
  }
  plane.y = groundY;
  plane.verticalSpeed = 0;
  plane.airborne = false;
  plane.landed = true;
  if (plane.pitch < 0) plane.pitch = 0;
  // Rolling off the strip into rough ground scrubs speed and bends things.
  if (!onRunway && plane.speed > 26) {
    plane.damage = clamp(plane.damage + dt * 16, 0, 100);
    plane.speed = Math.max(0, plane.speed - dt * 14);
    plane.shake = Math.min(1, plane.shake + dt * 4);
    if (plane.damage >= 100) registerCrash(plane, events, 'The rough ground tore the gear off. The Aurora Wing sleeps in a field tonight.');
  }
  if (plane.speed < 1.5 && plane.throttle < 0.05) plane.speed = 0;
}

function registerCrash(plane, events, reason) {
  if (plane.crashed) return;
  plane.crashed = true;
  plane.damage = 100;
  plane.throttle = 0;
  plane.shake = 1;
  events.push({ type: 'crash', reason });
}

// Refuel and patch up only when parked on the apron, engine quiet.
export function serviceAircraftOnApron(plane, dt) {
  const onApron = plane.x > RUNWAY.halfWidth && plane.x < RUNWAY.halfWidth + 180
    && plane.z > -280 && plane.z < 80 && !plane.airborne && plane.speed < 2;
  if (!onApron || plane.crashed) return false;
  plane.fuel = clamp(plane.fuel + dt * 7, 0, 100);
  plane.damage = clamp(plane.damage - dt * 5, 0, 100);
  return true;
}
