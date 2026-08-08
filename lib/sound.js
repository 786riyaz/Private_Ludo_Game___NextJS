// lib/sound.js
// All sound effects are synthesized with the Web Audio API — no audio
// files to source/host. Respects game.settings.sound; safe to call even
// before the browser has granted an audio-unlock gesture (it just resumes
// on the next call once one occurs).
let ctx = null;
function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function tone(ac, { freq, start, dur, type = "sine", gain = 0.18, freqEnd }) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + Math.min(0.02, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noiseBurst(ac, { start, dur, gain = 0.14, hp = 800 }) {
  const bufferSize = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = hp;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(start);
}

export function unlockAudio() {
  getCtx();
}

// A ~1s rattly shuffle — several quick noise clicks of decreasing spacing,
// meant to run underneath the dice's spin animation.
export function playDiceShuffle(enabled = true) {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const clicks = 11;
  for (let i = 0; i < clicks; i++) {
    const t = now + i * 0.09 + Math.random() * 0.01;
    noiseBurst(ac, { start: t, dur: 0.045, gain: 0.1, hp: 1200 });
  }
  // a final little "settle" thud
  tone(ac, { freq: 180, start: now + 0.95, dur: 0.12, type: "triangle", gain: 0.12, freqEnd: 90 });
}

export function playMove(enabled = true) {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac) return;
  tone(ac, { freq: 520, start: ac.currentTime, dur: 0.09, type: "sine", gain: 0.13, freqEnd: 420 });
}

export function playCapture(enabled = true) {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, { freq: 300, start: now, dur: 0.22, type: "sawtooth", gain: 0.16, freqEnd: 90 });
  noiseBurst(ac, { start: now, dur: 0.12, gain: 0.15, hp: 300 });
}

export function playSafe(enabled = true) {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime;
  tone(ac, { freq: 660, start: now, dur: 0.14, type: "sine", gain: 0.13 });
  tone(ac, { freq: 880, start: now + 0.1, dur: 0.18, type: "sine", gain: 0.13 });
}

export function playVictory(enabled = true) {
  if (!enabled) return;
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime;
  [523, 659, 784, 1046].forEach((f, i) => {
    tone(ac, { freq: f, start: now + i * 0.12, dur: 0.28, type: "triangle", gain: 0.14 });
  });
}
