// Tiny WebAudio synth: swings, hits, misses, heals, fanfares. No assets.
let ctx = null;
export function ensureAudio() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
function tone(f0, f1, dur, type = 'sine', vol = 0.12, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.1, delay = 0, freq = 1200) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f).connect(g).connect(ctx.destination); src.start(t);
}
export const sfx = {
  select: () => tone(660, 880, 0.07, 'triangle', 0.06),
  move: () => noise(0.12, 0.05, 0, 500),
  swing: () => noise(0.14, 0.1, 0, 2200),
  hit: () => { noise(0.16, 0.16, 0, 700); tone(160, 60, 0.18, 'square', 0.08); },
  crit: () => { noise(0.22, 0.2, 0, 900); tone(880, 220, 0.25, 'sawtooth', 0.1); },
  miss: () => noise(0.18, 0.07, 0, 3200),
  bow: () => { tone(300, 900, 0.12, 'triangle', 0.07); noise(0.1, 0.05, 0.02, 2600); },
  fire: () => { noise(0.4, 0.16, 0, 400); tone(90, 40, 0.4, 'sawtooth', 0.09); },
  heal: () => { tone(523, 523, 0.16, 'sine', 0.09); tone(784, 784, 0.22, 'sine', 0.09, 0.12); },
  die: () => tone(220, 40, 0.5, 'triangle', 0.12),
  turn: () => { tone(392, 392, 0.14, 'triangle', 0.09); tone(587, 587, 0.2, 'triangle', 0.09, 0.13); },
  victory: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.11, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.94, 0.34, 'triangle', 0.1, i * 0.2)),
};
