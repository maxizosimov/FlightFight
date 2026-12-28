// Small synth, so there are no sound files to load.
let ctx, out, noise, last = {};
export const sound = { muted: false };
export function wake() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); out = ctx.createGain(); out.gain.value = 0.22; out.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
function tone(f, to, t, type = 'square', g = 0.3, delay = 0) {
  const o = ctx.createOscillator(), a = ctx.createGain(), s = ctx.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), s + t);
  a.gain.setValueAtTime(g, s); a.gain.exponentialRampToValueAtTime(0.001, s + t); o.connect(a).connect(out); o.start(s); o.stop(s + t);
}
function hiss(t, f, g = 0.4) {
  const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), a = ctx.createGain(); s.buffer = noise; b.type = 'lowpass'; b.frequency.value = f;
  a.gain.setValueAtTime(g, ctx.currentTime); a.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t); s.connect(b).connect(a).connect(out); s.start(); s.stop(ctx.currentTime + t);
}
const chord = (...n) => n.forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.4, i * 0.07));
const FX = {
  pea: () => tone(620, 190, 0.07, 'square', 0.12), scatter: () => hiss(0.14, 2600, 0.4), cannon: () => { hiss(0.2, 900, 0.6); tone(150, 45, 0.2, 'sine', 0.6); },
  laser: () => tone(1100, 900, 0.06, 'sawtooth', 0.05), arc: () => tone(1500, 300, 0.1, 'sawtooth', 0.12), rocket: () => hiss(0.4, 1500, 0.25),
  hit: () => tone(300, 210, 0.04, 'triangle', 0.18), kill: () => { hiss(0.28, 1300, 0.55); tone(210, 60, 0.2, 'triangle', 0.4); }, boom: () => hiss(0.4, 700, 0.7),
  coin: () => { tone(990, 990, 0.05, 'square', 0.1); tone(1320, 1320, 0.1, 'square', 0.1, 0.05); }, launch: () => { tone(110, 520, 0.35, 'sawtooth', 0.25); hiss(0.4, 2000, 0.3); },
  thunder: () => { hiss(1.8, 260, 0.9); tone(60, 28, 1.4, 'sine', 0.35); },
  perfect: () => chord(523, 659, 784, 1046), trick: () => chord(659, 880), ring: () => chord(784, 988, 1175, 1568), spin: () => tone(320, 900, 0.3, 'sine', 0.35), charge: () => tone(700, 1050, 0.1, 'triangle', 0.3),
  hurt: () => tone(210, 70, 0.25, 'sawtooth', 0.3), bounce: () => tone(150, 330, 0.16, 'sine', 0.6), buy: () => chord(523, 784), no: () => tone(170, 130, 0.12, 'square', 0.15),
  boss: () => { tone(98, 92, 0.7, 'sawtooth', 0.35); tone(147, 138, 0.7, 'sawtooth', 0.25, 0.1); }, engine: () => tone(60, 190, 0.6, 'sawtooth', 0.3), nitro: () => hiss(0.8, 1800, 0.6), win: () => chord(523, 659, 784, 1046, 1318),
};
// Engine and wind run all the time during a flight and follow the airspeed.
let eng;
function engine() {
  const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; }, osc = (type, to) => { const o = ctx.createOscillator(); o.type = type; o.connect(to); o.start(); return o; }, air = (type, f, q, to) => { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(to); s.start(); return b; };
  const e = { bus: g(0, out) }, low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 500; low.connect(e.bus); e.low = low; e.a = osc('sawtooth', g(0.3, low)); e.b = osc('square', g(0.12, low)); e.whineG = g(0, e.bus); e.whine = osc('triangle', e.whineG); e.burnG = g(0, e.bus); air('lowpass', 240, 0.7, e.burnG); e.windG = g(0, e.bus); e.wind = air('bandpass', 500, 0.6, e.windG); e.shakeG = g(0, e.bus); air('lowpass', 90, 1, e.shakeG); return e;
}
export function flightSound(A, s) {
  if (!ctx) return; eng ||= engine(); const T = ctx.currentTime, to = (p, v) => p.setTargetAtTime(v, T, 0.09), wind = Math.max(0, Math.min(1, (s.speed - A.windFrom) / (A.windFull - A.windFrom))), hz = A.engineIdle + A.enginePitch * s.throttle * (0.45 + wind * 0.55);
  to(eng.bus.gain, s.on && !sound.muted ? 0.8 : 0); to(eng.a.frequency, hz * (s.prop ? 0.55 : 1)); to(eng.b.frequency, hz * (s.prop ? 0.275 : 0.5)); to(eng.low.frequency, 260 + 1500 * s.throttle); to(eng.whine.frequency, 900 + 2600 * s.throttle + 900 * wind); to(eng.whineG.gain, s.prop ? 0 : 0.012 + 0.03 * s.throttle); to(eng.burnG.gain, s.burn * A.burnerGain * 2); to(eng.windG.gain, A.windGain * wind * wind + 0.03 * wind); to(eng.wind.frequency, 320 + 1700 * wind); to(eng.shakeG.gain, s.stall * 1.6);
}
export function play(name) {
  if (!ctx || sound.muted || !FX[name]) return;
  if (ctx.currentTime - (last[name] || -1) < 0.045) return;
  last[name] = ctx.currentTime; FX[name]();
}
