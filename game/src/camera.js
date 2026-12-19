// camera.js — the chase camera and the one projection every drawing module shares.
// World axes: x east, y up, z north. Heading 0 faces north, positive heading turns east.

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

// A camera that trails the aircraft with spring lag, leans into its bank a little,
// and never snaps: the pilot always knows which way is forward.
export function createChaseCamera() {
  return {
    x: 0, y: 30, z: -420,
    heading: 0, pitch: -0.06, bank: 0,
    focal: 900, width: 1280, height: 720,
  };
}

export function resizeCamera(camera, width, height) {
  camera.width = width;
  camera.height = height;
  camera.focal = height * 1.28;
}

// Follow the aircraft. In cockpit view the eye sits in the pilot's seat instead.
export function updateChaseCamera(camera, plane, dt, cockpit) {
  const back = cockpit ? 0 : 46 + plane.speed * 0.22;
  const lift = cockpit ? 3.2 : 13 + plane.speed * 0.05;
  const wantX = plane.x - Math.sin(plane.heading) * back;
  const wantZ = plane.z - Math.cos(plane.heading) * back;
  const wantY = plane.y + lift;
  const posPull = cockpit ? 1 : 1 - Math.exp(-dt * 3.4);
  camera.x = lerp(camera.x, wantX, posPull);
  camera.z = lerp(camera.z, wantZ, posPull);
  camera.y = lerp(camera.y, wantY, cockpit ? 1 : 1 - Math.exp(-dt * 2.6));

  const headPull = cockpit ? 1 : 1 - Math.exp(-dt * 4.2);
  camera.heading += wrapAngle(plane.heading - camera.heading) * headPull;
  const wantPitch = plane.pitch * 0.55 - (cockpit ? 0.015 : 0.075);
  camera.pitch = lerp(camera.pitch, wantPitch, 1 - Math.exp(-dt * 3.2));
  const wantBank = -plane.roll * (cockpit ? 0.92 : 0.34);
  camera.bank = lerp(camera.bank, wantBank, 1 - Math.exp(-dt * 3.0));
}

// Snap the camera straight behind the aircraft (used by the screenshot scenes).
export function placeCameraBehindPlane(camera, plane, cockpit) {
  camera.x = plane.x;
  camera.y = plane.y;
  camera.z = plane.z;
  camera.heading = plane.heading;
  camera.pitch = plane.pitch;
  camera.bank = plane.roll;
  updateChaseCamera(camera, plane, 10, cockpit);
  camera.heading = plane.heading;
  camera.bank = -plane.roll * (cockpit ? 0.92 : 0.34);
  camera.pitch = plane.pitch * 0.55 - (cockpit ? 0.015 : 0.075);
}

// Project one world point. Returns null when the point is behind the eye.
export function projectPoint(camera, x, y, z) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = z - camera.z;
  const sinH = Math.sin(camera.heading);
  const cosH = Math.cos(camera.heading);
  const right = dx * cosH - dz * sinH;
  const ahead = dx * sinH + dz * cosH;
  const sinP = Math.sin(camera.pitch);
  const cosP = Math.cos(camera.pitch);
  const depth = ahead * cosP + dy * sinP;
  if (depth < 2.5) return null;
  const up = dy * cosP - ahead * sinP;
  let sx = camera.width / 2 + (right / depth) * camera.focal;
  let sy = camera.height / 2 - (up / depth) * camera.focal;
  // Roll the whole frame around the centre by the camera bank.
  const cx = camera.width / 2;
  const cy = camera.height / 2;
  const ox = sx - cx;
  const oy = sy - cy;
  const cosB = Math.cos(camera.bank);
  const sinB = Math.sin(camera.bank);
  sx = cx + ox * cosB - oy * sinB;
  sy = cy + ox * sinB + oy * cosB;
  return { x: sx, y: sy, depth, scale: camera.focal / depth };
}

// Compass heading in degrees, 0 north, 90 east, always 0..359.
export function headingDegrees(plane) {
  const deg = (plane.heading * 180) / Math.PI;
  return ((Math.round(deg) % 360) + 360) % 360;
}
