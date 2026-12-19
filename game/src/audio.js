// audio.js — procedural sound only: a puttering engine, wind over the wings,
// a chime for each ring, a thud for arrivals. Nothing is loaded from anywhere.

export function createSoundBank() {
  return { ctx: null, engine: null, engineGain: null, windGain: null, muted: false };
}

export function startAudio(bank) {
  if (bank.ctx) {
    if (bank.ctx.state === 'suspended') bank.ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  const ctx = new AudioCtor();
  bank.ctx = ctx;

  // Engine: two detuned saws through a low-pass, pitch follows the throttle.
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const oscA = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscA.frequency.value = 58;
  const oscB = ctx.createOscillator();
  oscB.type = 'square';
  oscB.frequency.value = 29;
  const putter = ctx.createOscillator();
  putter.type = 'sine';
  putter.frequency.value = 13;
  const putterGain = ctx.createGain();
  putterGain.gain.value = 0.012;
  putter.connect(putterGain);
  putterGain.connect(engineGain.gain);
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(ctx.destination);
  oscA.start();
  oscB.start();
  putter.start();
  bank.engine = { oscA, oscB, filter, putter };
  bank.engineGain = engineGain;

  // Wind: filtered noise whose level follows airspeed.
  const noiseLength = ctx.sampleRate * 2;
  const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 720;
  windFilter.Q.value = 0.6;
  const windGain = ctx.createGain();
  windGain.gain.value = 0;
  noise.connect(windFilter);
  windFilter.connect(windGain);
  windGain.connect(ctx.destination);
  noise.start();
  bank.windGain = windGain;
  bank.windFilter = windFilter;
}

export function updateAudio(bank, plane) {
  if (!bank.ctx || bank.muted) return;
  const t = bank.ctx.currentTime;
  const rpm = 52 + plane.throttle * 118 + plane.speed * 0.24;
  bank.engine.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
  bank.engine.oscB.frequency.setTargetAtTime(rpm / 2, t, 0.08);
  bank.engine.putter.frequency.setTargetAtTime(9 + plane.throttle * 22, t, 0.1);
  bank.engine.filter.frequency.setTargetAtTime(320 + plane.throttle * 900, t, 0.1);
  const engineLevel = plane.crashed ? 0 : 0.018 + plane.throttle * 0.055;
  bank.engineGain.gain.setTargetAtTime(engineLevel, t, 0.12);
  const windLevel = Math.min(0.075, Math.max(0, (plane.speed - 24) / 900));
  bank.windGain.gain.setTargetAtTime(windLevel, t, 0.2);
  bank.windFilter.frequency.setTargetAtTime(520 + plane.speed * 9, t, 0.2);
}

function tone(bank, frequency, when, duration, type, level) {
  if (!bank.ctx || bank.muted) return;
  const ctx = bank.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = frequency;
  const start = ctx.currentTime + (when || 0);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(level || 0.09, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function playRingChime(bank, ringNumber) {
  const base = 660 + ringNumber * 60;
  tone(bank, base, 0, 0.5, 'sine', 0.1);
  tone(bank, base * 1.5, 0.09, 0.6, 'sine', 0.08);
}

export function playMissionFanfare(bank) {
  [523, 659, 784, 1046].forEach((note, i) => tone(bank, note, i * 0.13, 0.7, 'triangle', 0.1));
}

export function playStallWarning(bank) {
  tone(bank, 392, 0, 0.22, 'square', 0.045);
  tone(bank, 392, 0.28, 0.22, 'square', 0.045);
}

export function playTouchdownThud(bank, heavy) {
  if (!bank.ctx || bank.muted) return;
  const ctx = bank.ctx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(heavy ? 64 : 88, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(38, ctx.currentTime + 0.3);
  gain.gain.setValueAtTime(heavy ? 0.24 : 0.13, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.36);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.4);
}

export function toggleMute(bank) {
  bank.muted = !bank.muted;
  if (bank.ctx) {
    if (bank.muted) bank.ctx.suspend();
    else bank.ctx.resume();
  }
  return bank.muted;
}
