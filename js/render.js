// Everything drawn on the canvas. World units are metres, y up.
import { AREAS, PLANE } from './data.js';
import { predict, OUTRUN } from './sim.js';
const { PI, sin, cos, max, min, abs, floor } = Math, TAU = PI * 2, INK = '#17323a';
const hash = n => { const s = sin(n * 127.1) * 43758.5453; return s - floor(s); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Paints a craft facing right, about 5 units long, y down. Also used for the shop pictures.
export function paint(g, id, lv, t = 0, on = false, still = false) {
  const l = k => lv[k] || 0, P = PLANE[id];
    const wing = 1.5 + l('wings') * 0.13, engine = l('engine'), jet = l('jet');
    const shape = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  let wy = -0.2 + wing * 0.62;
  if (P.line) wy = airframe(g, P, wing, t, on, still, shape); else {
    // tail boom and fin
    shape('#8c4a2f', [[-1.4, -0.25], [-3, -0.5], [-3, -0.2], [-1.4, 0.35]]); shape(l('slick') > 3 ? '#0d6f7c' : '#e8a13a', [[-2.5, -0.4], [-3.4, -1.65], [-2.9, -1.7], [-2, -0.4]]);
    // far wing
    shape('#c73d29', [[-0.4, -0.45], [0.6, -0.45], [0.2, -0.45 - wing * 0.55], [-0.5, -0.45 - wing * 0.55]]);
    // pilot: scarf, head, helmet, goggles
    g.strokeStyle = '#ffc93c'; g.lineWidth = 0.26; g.beginPath(); g.moveTo(-0.2, -1); g.quadraticCurveTo(-1, -1.25 + sin(t * 14) * 0.15, -1.7, -0.95 + sin(t * 11) * 0.25); g.stroke();
    g.fillStyle = '#f3b98c'; g.beginPath(); g.arc(0.05, -1.35, 0.58, 0, TAU); g.fill(); g.fillStyle = '#7b3f24'; g.beginPath(); g.arc(0.02, -1.42, 0.62, PI * 0.93, PI * 1.93); g.lineTo(-0.35, -0.95); g.fill(); g.fillStyle = INK; g.fillRect(0.02, -1.56, 0.66, 0.34); g.fillStyle = '#8ff0ff'; g.fillRect(0.2, -1.5, 0.4, 0.22);
    // bathtub hull
    const tub = g.createLinearGradient(0, -0.8, 0, 0.9); tub.addColorStop(0, '#ffffff'); tub.addColorStop(1, l('armor') ? '#8da3ad' : '#b9d6dc'); g.fillStyle = tub;
    g.beginPath(); g.moveTo(-2, -0.75); g.lineTo(2, -0.75); g.quadraticCurveTo(2.05, 0.85, 0.7, 0.85); g.lineTo(-1, 0.85); g.quadraticCurveTo(-1.9, 0.8, -2, -0.75); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-2.2, -0.95, 4.4, 0.34, 0.17); g.fill(); g.fillStyle = '#0d6f7c'; g.fillRect(-1.75, 0.02, 3.35, 0.24);
    if (l('armor')) { g.fillStyle = '#5b717c'; for (let i = 0; i < l('armor'); i++) g.fillRect(-1.4 + i * 0.55, 0.36, 0.42, 0.34); }
    if (l('belly')) { g.fillStyle = '#f2543d'; g.beginPath(); g.ellipse(-0.15, 0.95, 1.1, 0.13 + l('belly') * 0.045, 0, 0, TAU); g.fill(); } else { g.fillStyle = '#e8a13a'; for (const x of [-1, 0.75]) { g.beginPath(); g.arc(x, 0.98, 0.24, 0, TAU); g.fill(); } }
    // engine
    if (jet) { g.fillStyle = '#3f5560'; g.beginPath(); g.roundRect(-2.7, -0.55, 2, 0.8, 0.3); g.fill(); g.fillStyle = '#ff9a3d'; g.fillRect(-2.8, -0.42, 0.24, 0.55); }
    if (engine) { g.fillStyle = '#e8a13a'; g.beginPath(); g.roundRect(1.8, -0.6, 0.75, 0.85, 0.2); g.fill(); const u = on ? sin(t * 60) : still ? 1 : 0.8; g.fillStyle = '#5c3a28'; g.beginPath(); g.ellipse(2.7, -0.18, 0.13, 1.25 * abs(u) + 0.12, 0, 0, TAU); g.fill(); g.fillStyle = '#f2543d'; g.beginPath(); g.arc(2.7, -0.18, 0.22, 0, TAU); g.fill(); }
    if (l('rato')) for (let i = 0; i < 2; i++) { g.fillStyle = i ? '#f2543d' : '#fff'; g.beginPath(); g.roundRect(-1.9, 0.5 + i * 0.36, 1.5, 0.3, 0.12); g.fill(); }
    // near wing
    g.fillStyle = '#f2543d'; g.beginPath(); g.moveTo(-0.75, -0.2); g.lineTo(0.85, -0.2); g.quadraticCurveTo(0.95, 0.1, 0.35, -0.2 + wing * 0.62); g.lineTo(-0.55, -0.2 + wing * 0.62); g.closePath(); g.fill(); g.fillStyle = '#ffc93c'; g.beginPath(); g.moveTo(-0.62, wing * 0.3); g.lineTo(0.55, wing * 0.3); g.lineTo(0.45, wing * 0.42); g.lineTo(-0.59, wing * 0.42); g.fill();
  }
  if (P.line && l('armor')) { g.fillStyle = '#00000038'; for (let i = 0; i < l('armor'); i++) g.fillRect(-1.3 + i * 0.5, 0.12, 0.36, 0.3); }
    if (l('saw')) { g.strokeStyle = '#e4eef0'; g.lineWidth = 0.16; g.setLineDash([0.18, 0.12]); g.beginPath(); g.arc(-0.1, wy, 0.55, 0, TAU); g.stroke(); g.setLineDash([]); }
    if (l('rockets')) { g.fillStyle = '#fffaf0'; g.fillRect(-0.5, 0.5, 1.2, 0.24); g.fillStyle = '#f2543d'; g.fillRect(0.7, 0.5, 0.26, 0.24); }
}
// Each line has its own silhouette. Rank adds length, engines and sweep.
function airframe(g, P, wing, t, on, still, shape) {
  const r = P.rank, spin = on ? abs(sin(t * 60)) : still ? 1 : 0.8, jet = r > 3, fat = { guns: 0.62, dist: 0.98 + r * 0.05, tricks: 0.56 }[P.line], L = { guns: 2.7 + r * 0.12, dist: 2.7 + r * 0.16, tricks: 2.2 + r * 0.1 }[P.line];
  const prop = (x, y, R) => { g.fillStyle = '#5c3a28'; g.beginPath(); g.ellipse(x, y, 0.12, R * spin + 0.1, 0, 0, TAU); g.fill(); g.fillStyle = P.b; g.beginPath(); g.arc(x, y, 0.2, 0, TAU); g.fill(); };
  const flame = (x, y, k) => { if (on) { g.fillStyle = '#ffb84d'; g.beginPath(); g.ellipse(x - k, y, k * (1 + 0.3 * sin(t * 50)), 0.24, 0, 0, TAU); g.fill(); } };
  // tail
  const sweep = jet ? 0.8 : 0.35; shape(P.b, [[-L + 0.9, -0.2], [-L - 0.1, -1.35 - r * 0.09], [-L - 0.1 + 0.75 - sweep * 0.3, -1.35 - r * 0.09], [-L + 1.7, -0.25]]); shape(P.b, [[-L + 0.9, 0], [-L - 0.35, 0.35], [-L + 0.3, 0.45], [-L + 1.5, 0.15]]);
  if (jet) flame(-L, 0, 0.9);
  // stunt planes get an upper wing, heavies an engine behind the hull
  if (P.line === 'tricks') { g.strokeStyle = P.b; g.lineWidth = 0.12; g.beginPath(); g.moveTo(-0.4, -0.3); g.lineTo(-0.25, -2.15); g.moveTo(0.75, -0.3); g.lineTo(0.9, -2.15); g.stroke(); g.fillStyle = P.a; g.beginPath(); g.roundRect(-0.9, -2.35, 2.3, 0.32, 0.16); g.fill(); g.fillStyle = P.b; for (let i = 0; i < 3; i++) g.fillRect(-0.6 + i * 0.75, -2.35, 0.3, 0.32); }
  // pilot under glass, open cockpit on rank 1
  const cx = P.line === 'dist' ? L * 0.5 : 0.1, cy = -fat * 0.75; g.fillStyle = '#f3b98c'; g.beginPath(); g.arc(cx, cy - 0.32, 0.42, 0, TAU); g.fill(); g.fillStyle = '#7b3f24'; g.beginPath(); g.arc(cx - 0.03, cy - 0.38, 0.45, PI * 0.93, PI * 1.93); g.fill(); g.fillStyle = INK; g.fillRect(cx, cy - 0.46, 0.48, 0.22);
  if (r > 1) { g.fillStyle = '#a7ecf799'; g.beginPath(); g.ellipse(cx, cy, P.line === 'dist' ? 0.8 : 1, 0.92, 0, PI, 0); g.fill(); }
  // hull with shade and stripe
  g.save(); g.beginPath(); g.moveTo(-L, -0.12); g.quadraticCurveTo(-L * 0.3, -fat * 1.15, L * 0.35, -fat * 0.92); g.quadraticCurveTo(L * (P.line === 'dist' ? 1.05 : 0.9), -fat * 0.7, L, P.line === 'guns' ? 0.1 : 0); g.quadraticCurveTo(L * 0.95, fat * 0.9, L * 0.2, fat * 0.95); g.quadraticCurveTo(-L * 0.5, fat * 0.9, -L, 0.18); g.closePath();
  g.fillStyle = P.a; g.fill(); g.clip(); g.fillStyle = '#00000026'; g.fillRect(-L, fat * 0.3, L * 2, fat); g.fillStyle = P.b;
  if (P.line === 'guns') { g.fillRect(-L * 0.55, -1, 0.34, 2); g.fillRect(-L * 0.35, -1, 0.2, 2); if (r === 2) { g.fillStyle = '#fff'; for (let i = 0; i < 5; i++) shape('#fff', [[L * 0.45 + i * 0.27, 0.18], [L * 0.45 + i * 0.27 + 0.27, 0.18], [L * 0.45 + i * 0.27 + 0.13, 0.48]]); g.fillStyle = INK; g.beginPath(); g.arc(L * 0.66, -0.15, 0.13, 0, TAU); g.fill(); } }
  if (P.line === 'dist') { if (r === 3) for (const [x, y, k] of [[-1.5, -0.2, 0.55], [0.1, 0.3, 0.6], [1.5, -0.5, 0.42], [-0.4, -0.9, 0.35]]) { g.beginPath(); g.ellipse(x, y, k, k * 0.75, 0.4, 0, TAU); g.fill(); } else g.fillRect(-L, 0.02, L * 2, 0.24); g.fillStyle = '#17323a'; for (let i = 0; i < 3 + r; i++) { g.beginPath(); g.arc(-L * 0.5 + i * 0.42, -0.3, 0.12, 0, TAU); g.fill(); } }
  if (P.line === 'tricks') for (let i = 0; i < 6; i++) shape(P.b, [[-L + i * 0.95, 1], [-L + i * 0.95 + 0.4, 1], [-L + i * 0.95 + 1.1, -1], [-L + i * 0.95 + 0.7, -1]]);
  g.restore();
  // near wing
  const y0 = P.line === 'dist' ? 0.05 : 0.1, span = wing * (P.line === 'dist' ? 0.7 : 0.6), back = jet ? 1.1 : 0.35; shape(P.line === 'tricks' ? P.a : P.b, [[-0.7, y0], [1, y0], [0.75 - back, y0 + span], [-0.35 - back, y0 + span]]); shape('#ffffff55', [[-0.7, y0], [1, y0], [0.96, y0 + 0.12], [-0.68, y0 + 0.12]]);
  if (P.line === 'dist') for (let i = 0; i < (r > 2 ? 2 : 1); i++) { const x = 0.7 - i * 1.1, y = y0 + span * (0.55 - i * 0.1); g.fillStyle = '#3f5560'; g.beginPath(); g.roundRect(x - 0.8, y, 1.3, 0.42, 0.2); g.fill(); if (jet) flame(x - 0.8, y + 0.2, 0.5); else prop(x + 0.55, y + 0.2, 0.7); }
  else if (!jet) prop(L + 0.05, 0.02, P.line === 'guns' ? 1.15 : 1.05); else shape(P.b, [[L * 0.8, -0.16], [L + 0.5, 0.08], [L * 0.8, 0.2]]);
  if (r === 1 || P.line === 'tricks') { g.fillStyle = '#2b2f36'; g.beginPath(); g.arc(0.6, fat + 0.35, 0.26, 0, TAU); g.fill(); g.fillRect(0.54, fat * 0.8, 0.12, 0.4); }
  return y0 + span;
}

export class View {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.fx = []; this.cam = null; this.shake = 0; this.t = 0; this.resize(); addEventListener('resize', () => this.resize()); }
  resize() { const d = min(2, devicePixelRatio || 1); this.w = innerWidth; this.h = innerHeight; this.d = d; this.c.width = this.w * d; this.c.height = this.h * d; }
  reset() { this.cam = null; this.fx = []; this.trail = []; this.shake = 0; }
  sx(x) { return (x - this.cam.x) * this.cam.s + this.w * this.cam.ox; }
  sy(y) { return this.h * this.cam.oy - (y - this.cam.y) * this.cam.s; }
  follow(f, mode, dt) {
    const p = f.p, v = Math.hypot(p.vx, p.vy), w = this.w; let t;
    if (mode === 'hangar') { const narrow = w < 821 && this.h > w, free = narrow ? w : w * 0.3; t = { x: 1, y: p.y + 0.4, s: min(free / 13, narrow ? this.h * 0.28 / 9 : 99), ox: narrow ? 0.5 : 0.16, oy: narrow ? 0.17 : 0.52 }; }
    else if (f.phase === 'aim') { const far = min(700, max(75, f.ring.x * 1.12)), up = max(f.ring.y, p.y) + 18; const s = min(w * 0.84 / far, this.h * 0.68 / up); t = { x: 0, y: 0, s, ox: 0.1, oy: 0.86 }; }
    else { const s = w / (max(w < 600 ? 66 : 92, min(150, 74 + v * 0.75))), half = this.h * 0.5 / s; t = { x: p.x, y: max(p.y, half * 0.72), s, ox: 0.3, oy: 0.52 }; }
    if (!this.cam) this.cam = t; else { const k = 1 - Math.exp(-dt * 5), kx = f.phase === 'aim' || mode === 'hangar' ? k : 1; for (const n of ['y', 's', 'ox', 'oy']) this.cam[n] += (t[n] - this.cam[n]) * k; this.cam.x += (t.x - this.cam.x) * kx; }
    f.view = w * (1 - this.cam.ox) / this.cam.s + 15;
  }
  add(o) { if (this.fx.length < 260) this.fx.push({ t: 0, vx: 0, vy: 0, ...o }); }
  burst(x, y, cols, n, sp = 14, size = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); this.add({ k: 'bit', x, y, vx: cos(a) * v, vy: sin(a) * v, life: 0.5 + Math.random() * 0.5, col: cols[i % cols.length], r: size * (0.3 + Math.random() * 0.7), g: 18 }); } }
  text(x, y, str, col = '#fff', size = 20) { this.add({ k: 'text', x, y, vy: 7, life: 1, str, col, size }); }

  draw(f, save, mode, dt, pointer) {
    const g = this.g; this.t += dt; this.follow(f, mode, dt); this.shake = max(0, this.shake - dt * 30);
    g.setTransform(this.d, 0, 0, this.d, 0, 0);
    this.backdrop(f);
    if (this.shake && !calm) g.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    this.land(f); this.tower(f, save);
    if (mode !== 'hangar') { this.ring(f); if (f.phase === 'aim') this.aimer(f); }
    for (const c of f.picks) this.coin(c);
    for (const e of f.enemies) this.enemy(e, f);
    for (const b of f.foe) this.dot(b.x, b.y, 0.85, '#ff4d3a', '#fff');
    this.shots(f);
    if (f.phase !== 'aim') this.streak(f, dt);
    this.craft(f, save, mode);
    this.effects(dt);
    if (pointer && f.phase === 'air' && !pointer.touch) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(pointer.x, pointer.y, 13, 0, TAU); g.moveTo(pointer.x - 20, pointer.y); g.lineTo(pointer.x - 7, pointer.y); g.moveTo(pointer.x + 7, pointer.y); g.lineTo(pointer.x + 20, pointer.y); g.stroke(); }
  }
  backdrop(f) {
    const g = this.g, P = f.area.pal, { w, h, cam } = this, sky = g.createLinearGradient(0, 0, 0, h * 0.95);
    sky.addColorStop(0, P.sky[0]); sky.addColorStop(1, P.sky[1]); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const lift = cam.y * cam.s * 0.12;
    g.fillStyle = P.sun; g.globalAlpha = 0.25; g.beginPath(); g.arc(w * 0.72, h * 0.27 + lift * 0.4, h * 0.17, 0, TAU); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(w * 0.72, h * 0.27 + lift * 0.4, h * 0.11, 0, TAU); g.fill();
    g.fillStyle = P.cloud;
    for (const [par, size, al] of [[0.6, 26, 0.6], [1.7, 42, 1]]) {
      g.globalAlpha = al; const gap = 330, off = cam.x * par * 3 + this.t * 5 * par, first = floor(off / gap) - 1;
      for (let i = first; i < first + w / gap + 3; i++) { const x = i * gap - off + hash(i + par) * 180, y = h * (0.08 + hash(i * 3 + par) * 0.42) + lift * par; this.cloud(x, y, size * (0.7 + hash(i * 7) * 0.7)); }
    }
    g.globalAlpha = 1;
    this.range(P.far, 0.5, h * 0.62 + lift * 1.2, h * 0.2, 260, 1); this.range(P.mid, 1.3, h * 0.74 + lift * 2, h * 0.13, 170, 5);
  }
  cloud(x, y, r) { const g = this.g; g.beginPath(); for (const [dx, dy, k] of [[0, 0, 1], [r * 1.2, r * 0.1, 0.78], [-r * 1.1, r * 0.2, 0.62]]) { g.moveTo(x + dx + r * k, y + dy); g.arc(x + dx, y + dy, r * k, 0, TAU); } g.save(); g.clip(); g.fillRect(x - r * 2, y - r, r * 4.2, r * 1.1); g.restore(); g.beginPath(); g.roundRect(x - r * 1.95, y + r * 0.1, r * 4.1, r * 0.42, r * 0.21); g.fill(); }
  range(col, par, base, amp, len, seed) {
    const g = this.g, off = this.cam.x * par * 2; g.fillStyle = col; g.beginPath(); g.moveTo(0, this.h);
    for (let x = 0; x <= this.w + 12; x += 12) { const u = (x + off) / len + seed * 9; g.lineTo(x, base - amp * (0.5 + 0.3 * sin(u) + 0.22 * sin(u * 2.3 + seed) + 0.08 * sin(u * 5.1))); }
    g.lineTo(this.w, this.h); g.fill();
  }
  land(f) {
    const g = this.g, P = f.area.pal, s = this.cam.s, x0 = this.cam.x - this.w * this.cam.ox / s - 5, x1 = x0 + this.w / s + 10, step = 8 / s;
    if (s > 3) for (let i = floor(x0 / 13); i < x1 / 13; i++) { const x = i * 13 + hash(i) * 9; if (x > 16 && hash(i * 5) < 0.62) this.prop(f.area.prop, x, f.ground(x), 0.75 + hash(i * 9) * 0.7, P); }
    const path = d => { g.beginPath(); g.moveTo(this.sx(x0), this.h + 9); for (let x = x0; x <= x1; x += step) g.lineTo(this.sx(x), this.sy(f.ground(x)) + d); g.lineTo(this.sx(x1), this.h + 9); g.fill(); };
    g.fillStyle = P.near; path(0); g.fillStyle = P.soil; path(max(7, 1.7 * s));
    const every = s > 4 ? 50 : s > 1.4 ? 100 : 200; g.font = '800 14px Nunito,sans-serif'; g.textAlign = 'center';
    for (let m = max(every, Math.ceil(x0 / every) * every); m < x1; m += every) { const x = this.sx(m), y = this.sy(f.ground(m)); g.fillStyle = '#fffaf0'; g.fillRect(x - 2, y - 24, 4, 26); g.beginPath(); g.roundRect(x - 27, y - 42, 54, 21, 5); g.fill(); g.fillStyle = INK; g.fillText(m + ' m', x, y - 27); }
    const best = this.best; if (best > 30) { const x = this.sx(best), y = this.sy(f.ground(best)); g.fillStyle = '#ffc93c'; g.fillRect(x - 2, y - 62, 4, 62); g.beginPath(); g.moveTo(x, y - 62); g.lineTo(x + 44, y - 50); g.lineTo(x, y - 38); g.fill(); g.fillStyle = INK; g.textAlign = 'left'; g.fillText('Best', x + 4, y - 45); }
  }
  prop(kind, x, y, k, P) {
    const g = this.g; g.save(); g.translate(this.sx(x), this.sy(y) + 2); g.scale(this.cam.s * k, -this.cam.s * k);
    const blob = (a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, TAU); g.fill(); };
    if (kind === 'tree') { g.fillStyle = '#7a4a2c'; g.fillRect(-0.35, -0.5, 0.7, 3.4); blob(0, 4.6, 2.3, '#1f7a4e'); blob(-0.5, 5.1, 1.6, '#39a35f'); }
    if (kind === 'pine') for (let i = 0; i < 3; i++) { g.fillStyle = i % 2 ? '#2f6f74' : '#25595f'; g.beginPath(); g.moveTo(-2.1 + i * 0.5, 0.8 + i * 1.7); g.lineTo(0, 4.2 + i * 1.7); g.lineTo(2.1 - i * 0.5, 0.8 + i * 1.7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-0.6, 3.2 + i * 1.7); g.lineTo(0, 4.2 + i * 1.7); g.lineTo(0.6, 3.2 + i * 1.7); g.fill(); }
    if (kind === 'palm') { g.strokeStyle = '#8a4f2a'; g.lineWidth = 0.55; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(0.3, 3, 1.3, 5.4); g.stroke(); g.lineWidth = 0.6; g.strokeStyle = '#4c8a3f'; for (const a of [0.2, 0.9, 2.1, 2.9, -0.4, 3.6]) { g.beginPath(); g.moveTo(1.3, 5.4); g.quadraticCurveTo(1.3 + cos(a) * 1.7, 6.4 + sin(a), 1.3 + cos(a) * 3.2, 4.7 + sin(a) * 1.4); g.stroke(); } }
    if (kind === 'tower') { const h = 5 + hash(x) * 9; g.fillStyle = P.mid; g.fillRect(-2, -1, 4, h); g.fillStyle = '#ffc97a'; for (let i = 1; i < h - 2; i += 1.6) for (let j = 0; j < 3; j++) if (hash(x + i * 3 + j) > 0.45) g.fillRect(-1.5 + j * 1.15, i, 0.65, 0.8); }
    g.restore();
  }
  tower(f, save) {
    const g = this.g, s = this.cam.s, y = f.S.height - 1.3, x = this.sx(0); if (x < -200) return;
    const w = max(5, 2.6 * s), top = this.sy(y), bot = this.sy(-0.5);
    g.strokeStyle = '#8c4a2f'; g.lineWidth = max(2, 0.45 * s); g.beginPath(); g.moveTo(x - w * 0.8, top); g.lineTo(x - w * 1.1, bot); g.moveTo(x + w * 0.8, top); g.lineTo(x + w * 1.1, bot);
    const n = max(1, floor((y + 0.5) / 4)); for (let i = 0; i < n; i++) { const a = top + (bot - top) * i / n, b = top + (bot - top) * (i + 1) / n; g.moveTo(x - w * 0.85, a); g.lineTo(x + w, b); g.moveTo(x + w * 0.85, a); g.lineTo(x - w, b); } g.stroke();
    g.fillStyle = '#b5633d'; g.fillRect(x - w * 1.25, top, w * 2.5, max(3, 0.5 * s));
    // slingshot fork and band
    const pull = f.phase === 'aim' ? f.power * 2.4 : 0, a = f.angle, k = max(s, 7), bx = x - cos(a) * pull * k, by = this.sy(f.S.height) + sin(a) * pull * k, fx = x + 2.7 * k * 0.9, fy = this.sy(f.S.height) - 1.2 * k;
    g.strokeStyle = '#6d3a26'; g.lineWidth = 0.6 * k; g.lineCap = 'round'; g.beginPath(); g.moveTo(fx, top); g.lineTo(fx, fy); g.stroke();
    if (f.phase === 'aim') { g.strokeStyle = '#f2543d'; g.lineWidth = 0.32 * k; g.beginPath(); g.moveTo(fx, fy); g.lineTo(bx - 1.9 * k * cos(a), by + 1.9 * k * sin(a)); g.stroke(); }
    g.lineCap = 'butt';
  }
  aimer(f) {
    const g = this.g, S = f.S, arc = predict(S, f.angle, S.v0 * S.snap), n = floor(arc.length * min(0.95, S.scope));
    g.fillStyle = '#fff'; const gap = max(1, floor(n / 26)); for (let i = gap; i < n; i += gap) { g.globalAlpha = 1 - 0.6 * i / n; g.beginPath(); g.arc(this.sx(arc[i][0]), this.sy(arc[i][1]), 4, 0, TAU); g.fill(); } g.globalAlpha = 1;
    // power meter
    const w = min(340, this.w * 0.76), h = 30, x = (this.w - w) / 2, y = this.h * 0.16;
    g.fillStyle = INK; g.beginPath(); g.roundRect(x - 5, y - 5, w + 10, h + 10, 12); g.fill(); g.save(); g.beginPath(); g.roundRect(x, y, w, h, 8); g.clip();
    g.fillStyle = '#3c5960'; g.fillRect(x, y, w, h); g.fillStyle = '#c23a27'; g.fillRect(x + w * (S.sweet + S.sweetW), y, w, h); g.fillStyle = '#ffc93c'; g.fillRect(x + w * (S.sweet - S.sweetW), y, w * S.sweetW * 2, h);
    g.fillStyle = '#ffffffb0'; g.fillRect(x, y + 9, w * f.power, h - 18); g.fillStyle = '#fff'; g.fillRect(x + w * f.power - 2, y, 4, h); g.restore();
    g.font = '400 20px "Lilita One",sans-serif'; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = '#fff';
    const t = Math.round(f.angle * 180 / PI) + '° angle'; g.strokeText(t, this.w / 2, y + h + 30); g.fillText(t, this.w / 2, y + h + 30);
  }
  ring(f) {
    const r = f.ring, g = this.g; if (r.state < 0) return; const x = this.sx(r.x), y = this.sy(r.y), R = max(9, r.r * this.cam.s);
    if (r.state > 0) return;
    for (const [c, k] of [['#c98a00', 1], ['#ffc93c', 0.86]]) { g.strokeStyle = c; g.lineWidth = max(3, R * 0.17 * k); g.beginPath(); g.ellipse(x, y, R * 0.45, R, 0, 0, TAU); g.stroke(); }
    if (f.phase === 'aim') { g.font = '400 18px "Lilita One",sans-serif'; g.textAlign = 'center'; g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round'; g.fillStyle = '#ffc93c'; const t = 'Target ' + Math.round(r.x) + ' m'; const tx = min(this.w - 60, x); g.strokeText(t, tx, y - R - 12); g.fillText(t, tx, y - R - 12); }
    else if (x > this.w - 10) { const ey = max(110, min(this.h - 130, y)); g.fillStyle = '#ffc93c'; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(this.w - 8, ey); g.lineTo(this.w - 30, ey - 13); g.lineTo(this.w - 30, ey + 13); g.closePath(); g.stroke(); g.fill(); }
  }
  dot(x, y, r, a, b) { const g = this.g, X = this.sx(x), Y = this.sy(y), R = max(4, r * this.cam.s); g.fillStyle = a; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); g.fillStyle = b; g.beginPath(); g.arc(X - R * 0.2, Y - R * 0.2, R * 0.42, 0, TAU); g.fill(); }
  coin(c) { const g = this.g, s = this.cam.s, X = this.sx(c.x), Y = this.sy(c.y), R = max(5, 0.95 * s), w = R * (0.35 + 0.65 * abs(sin(this.t * 3 + c.x))); g.fillStyle = '#c98a00'; g.beginPath(); g.ellipse(X, Y, w, R, 0, 0, TAU); g.fill(); g.fillStyle = '#ffd95c'; g.beginPath(); g.ellipse(X, Y, w * 0.68, R * 0.7, 0, 0, TAU); g.fill(); }
  shots(f) {
    const g = this.g, s = this.cam.s, col = { pea: '#fff27a', scatter: '#ffb84d', cannon: '#2b2f36', rocket: '#fffaf0' };
    for (const b of f.shots) {
      const X = this.sx(b.x), Y = this.sy(b.y);
      if (b.kind === 'cannon') { this.dot(b.x, b.y, 0.8, col.cannon, '#8d98a5'); continue; }
      if (b.kind === 'rocket') this.add({ k: 'bit', x: b.x, y: b.y, life: 0.35, col: '#fff', r: 0.6, g: 0 });
      const L = b.kind === 'rocket' ? 1.4 : 1.9; g.strokeStyle = col[b.kind]; g.lineWidth = max(3, (b.kind === 'rocket' ? 0.8 : 0.42) * s); g.lineCap = 'round'; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - cos(b.a) * L * s, Y + sin(b.a) * L * s); g.stroke(); g.lineCap = 'butt';
    }
    for (const b of f.bombs) { g.save(); g.translate(this.sx(b.x), this.sy(b.y)); g.rotate(-Math.atan2(b.vy, b.vx)); g.scale(s, s); g.fillStyle = '#2b2f36'; g.beginPath(); g.ellipse(0, 0, 1.1, 0.5, 0, 0, TAU); g.fill(); g.fillStyle = '#f2543d'; g.fillRect(-1.3, -0.5, 0.4, 1); g.restore(); }
    if (f.beam && f.live) { const p = f.p, X = this.sx(p.x), Y = this.sy(p.y), a = f.beam.a, L = f.beam.len * s; for (const [c, w] of [['#ff7a3d', 1.1], ['#fff3b8', 0.45]]) { g.strokeStyle = c; g.lineWidth = max(2, w * s * (0.85 + 0.15 * sin(this.t * 50))); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + cos(a) * L, Y - sin(a) * L); g.stroke(); } }
  }
  streak(f, dt) {
    const p = f.p, T = this.trail ||= []; T.push([p.x, p.y]); if (T.length > 46) T.shift();
    const g = this.g; g.strokeStyle = '#ffffff'; for (let i = 2; i < T.length; i += 2) { g.globalAlpha = i / T.length * 0.5; g.lineWidth = i / T.length * 0.7 * this.cam.s; g.beginPath(); g.moveTo(this.sx(T[i - 2][0]), this.sy(T[i - 2][1])); g.lineTo(this.sx(T[i][0]), this.sy(T[i][1])); g.stroke(); } g.globalAlpha = 1;
    if ((p.thrusting && f.live) || p.boost > 0) for (let i = 0; i < (p.boost > 0 ? 3 : 1); i++) this.add({ k: 'bit', x: p.x - cos(p.a) * 3, y: p.y - sin(p.a) * 3, vx: p.vx * 0.5 - cos(p.a) * 8, vy: p.vy * 0.5 + (Math.random() - 0.5) * 6, life: 0.3, col: p.boost > 0 ? '#5fe3ff' : f.S.thrust > 22 ? '#ff9a3d' : '#e9e2d2', r: 0.9, g: 0 });
  }
  craft(f, save, mode) {
    const g = this.g, p = f.p, l = k => save.lv[k] || 0, k = max(this.cam.s, 7) * (mode === 'hangar' ? 1 : 1.35);
    const pull = f.phase === 'aim' ? f.power * 2.4 : 0; let rot = f.phase === 'aim' ? f.angle : p.a, flat = 1;
    if (f.trickT > 0) { const u = 1 - f.trickT / f.S.trickTime, e = u * u * (3 - 2 * u); if (f.trickKind === 0) rot += e * TAU; if (f.trickKind === 1) flat = cos(e * TAU); if (f.trickKind === 2) rot -= e * TAU; if (f.trickKind === 3) { rot += e * TAU; flat = cos(e * TAU * 2); } }
    if (mode === 'hangar') rot = 0.12 + sin(this.t * 1.2) * 0.03;
    const X = this.sx(p.x) - cos(f.angle) * pull * max(this.cam.s, 7), Y = this.sy(p.y) + sin(f.angle) * pull * max(this.cam.s, 7);
    g.save(); g.translate(X, Y); if (p.inv > 0 && floor(this.t * 16) % 2) g.globalAlpha = 0.45;
    g.rotate(-rot); g.scale(k, k * (abs(flat) < 0.12 ? 0.12 : flat));
    paint(g, f.S.plane, save.lv, this.t, f.p.thrusting || p.boost > 0, mode === 'hangar');
    // turret follows the aim
    g.save(); g.translate(1, f.S.plane === 'tub' ? -0.95 : -0.7); g.rotate(f.phase === 'air' ? rot * Math.sign(flat || 1) - f.aim : 0); g.fillStyle = { pea: '#3f5560', scatter: '#7a4a2c', cannon: '#2b2f36', arc: '#7a3fa0', laser: '#ffb02e' }[f.S.weapon]; const fat = f.S.weapon === 'cannon' ? 0.5 : f.S.weapon === 'scatter' ? 0.42 : 0.28; g.fillRect(0, -fat / 2, 1.35 + l('calibre') * 0.04, fat); g.beginPath(); g.arc(0, 0, 0.4, 0, TAU); g.fill(); g.restore();
    g.restore();
    if (l('wingman') && mode !== 'hangar' && f.phase !== 'aim') this.dot(p.x - 4, p.y + 3.5 + sin(this.t * 3) * 0.4, 1, '#0d6f7c', '#8ff0ff');
    if (p.shield) { g.strokeStyle = '#a7f3ff'; g.lineWidth = 3; g.globalAlpha = 0.8; g.beginPath(); g.arc(X, Y, 4.2 * k, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  }
  enemy(e, f) {
    const g = this.g, X = this.sx(e.x), Y = this.sy(e.y); if (X < -160 || X > this.w + 160) return;
    const s = max(this.cam.s, 5); g.save(); g.translate(X, Y); g.scale(s, s);
    const c = v => e.flash > 0 ? '#fff' : v, circ = (x, y, r, col) => { g.fillStyle = c(col); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }, box = (x, y, w, h, r, col) => { g.fillStyle = c(col); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, poly = (col, ...p) => { g.fillStyle = c(col); g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.fill(); };
    if (e.type === 'balloon') { const col = ['#f2543d', '#ffc93c', '#7a3fa0'][e.id % 3]; g.strokeStyle = INK; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, 1.8); g.lineTo(0.2, 4); g.stroke(); g.fillStyle = c(col); g.beginPath(); g.ellipse(0, 0, 1.75, 2.1, 0, 0, TAU); g.fill(); poly(col, [-0.35, 2.4], [0.35, 2.4], [0, 1.9]); g.fillStyle = '#ffffff90'; g.beginPath(); g.ellipse(-0.65, -0.8, 0.35, 0.6, 0.5, 0, TAU); g.fill(); }
    if (e.type === 'crate') { g.fillStyle = c('#fffaf0'); g.beginPath(); g.arc(0, -1.6, 2.5, PI, 0); g.fill(); g.fillStyle = c('#f2543d'); g.beginPath(); g.ellipse(0, -1.6, 0.9, 2.5, 0, PI, 0); g.fill(); g.strokeStyle = INK; g.lineWidth = 0.09; g.beginPath(); g.moveTo(-2.4, -1.6); g.lineTo(-0.9, 0.5); g.moveTo(2.4, -1.6); g.lineTo(0.9, 0.5); g.stroke(); box(-1.2, 0.4, 2.4, 2, 0.2, '#b5703a'); box(-1.2, 1.15, 2.4, 0.45, 0, '#ffc93c'); }
    if (e.type === 'drone') { box(-1.1, -0.6, 2.2, 1.2, 0.5, '#3f5560'); circ(-0.45, 0, 0.42, '#ff4d3a'); for (const x of [-1.6, 1.6]) { box(x - 0.12, -1, 0.24, 1, 0, '#3f5560'); g.fillStyle = '#ffffffc0'; g.beginPath(); g.ellipse(x, -1.05, 1.1 * abs(sin(e.t * 40)) + 0.2, 0.14, 0, 0, TAU); g.fill(); } }
    if (e.type === 'fighter') { poly('#4d5a2a', [1.4, -0.4], [3, -1.6], [3, 0.3]); g.fillStyle = c('#7b8c3f'); g.beginPath(); g.ellipse(0.2, 0, 2.6, 0.85, 0, 0, TAU); g.fill(); circ(-0.3, -0.6, 0.55, '#9be7f2'); poly('#4d5a2a', [-0.8, 0.1], [0.9, 0.1], [1.3, 1.4], [0.4, 1.4]); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-2.5, 0, 0.12, 1.3 * abs(sin(e.t * 45)) + 0.1, 0, 0, TAU); g.fill(); }
    if (e.type === 'flak') { box(-1.9, -0.4, 3.8, 1.3, 0.3, '#5c5148'); circ(-1.1, 1.1, 0.6, INK); circ(1.1, 1.1, 0.6, INK); g.save(); g.rotate(-2.4); box(0, -0.25, 2.4, 0.5, 0.1, '#2b2f36'); g.restore(); circ(0, -0.4, 0.75, '#8a7a5c'); }
    if (e.type === 'mine') { g.strokeStyle = c('#2b2f36'); g.lineWidth = 0.3; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + e.t * 0.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(cos(a) * 2, sin(a) * 2); g.stroke(); } circ(0, 0, 1.4, '#3a3f4a'); circ(0, 0, 0.5, sin(e.t * 8) > 0 ? '#ff4d3a' : '#7a2018'); }
    if (e.boss) this.boss(f.ai, e, { circ, box, poly, c });
    g.restore();
    if (e.hp < e.max && !e.boss) { const w = 34; g.fillStyle = INK; g.fillRect(X - w / 2, Y - e.r * s - 12, w, 6); g.fillStyle = '#ffc93c'; g.fillRect(X - w / 2 + 1, Y - e.r * s - 11, (w - 2) * max(0, e.hp / e.max), 4); }
  }
  // Four bosses, each about 14 m wide and facing left.
  boss(i, e, { circ, box, poly, c }) {
    const g = this.g, flap = sin(e.t * 6), oval = (x, y, a, b, col, r = 0) => { g.fillStyle = c(col); g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); };
    if (i === 0) { for (let k = 0; k < 4; k++) oval(6.3, -2 + k * 1.1, 3, 0.9, ['#0d6f7c', '#7a3fa0', '#ffc93c', '#0a4a55'][k], -0.7 + k * 0.2); oval(0.6, 0.4, 6, 3.9, '#c73d29'); oval(1.4, 1.5, 4.6, 2.5, '#a22c1c'); oval(-4.4, -2.8, 2.5, 2.6, '#f2543d'); for (const x of [-5.6, -4.4, -3.2]) circ(x, -5.3, 0.95, '#ffc93c'); poly('#ffb02e', [-6.6, -3.3], [-9.2, -2.4], [-6.5, -1.6]); circ(-5.3, -3.2, 0.75, '#fff'); circ(-5.5, -3.1, 0.35, INK); oval(1.8, 0.2 + flap * 0.8, 3.2, 1.6, '#ffc93c', flap * 0.3); }
    if (i === 1) { poly('#b98246', [5, 0], [9.6, -3.6 + flap], [8.4, 0], [9.6, 3 + flap], [5, 1.6]); oval(0, 0, 7.4, 4, '#d9a45c'); g.fillStyle = c('#f5dcaa'); g.beginPath(); g.ellipse(-0.6, 0.6, 6.7, 3.3, 0, 0, PI); g.fill(); circ(-4.6, -0.9, 0.8, '#fff'); circ(-4.8, -0.8, 0.4, INK); oval(0.4, 2.2, 2.6, 0.9, '#b98246', 0.4 + flap * 0.3); box(-1.5, -6, 3.4, 2.3, 0.4, '#5c5148'); box(-4, -5.3, 2.8, 0.7, 0.2, '#2b2f36'); }
    if (i === 2) { oval(1, 0, 6.8, 4.4, '#5b717c'); for (const [x, y] of [[-1, -2.8], [2.5, -3], [5, -1.5], [5, 2], [2, 3]]) circ(x, y, 0.35, '#2d3d45'); oval(-4.6, -0.6, 3.1, 3.2, '#7b929d'); circ(-5.8, -1.6, 0.6, '#ff4d3a'); oval(-6.2, 0.6, 1.9, 1.3, '#c4d2d8'); poly('#fff', [-7.1, 1.4], [-6.4, 1.4], [-7, 4.8]); poly('#fff', [-5.8, 1.4], [-5.1, 1.4], [-5.4, 4.8]); box(4.5, -5.6, 1.6, 3, 0.2, '#2d3d45'); oval(2.5, 2.4 + flap * 0.3, 2.6, 1, '#3f5560', 0.3); }
    if (i === 3) { oval(1.4, 0.8, 6.4, 3.7, '#fffaf0'); poly('#e3d9c6', [6, -0.6], [9.4, -2.4], [8, 1.6]); g.strokeStyle = c('#fffaf0'); g.lineWidth = 2; g.beginPath(); g.moveTo(-3, 0); g.quadraticCurveTo(-6.2, -1.4, -4.8, -4.6); g.stroke(); oval(-5.1, -5, 1.9, 1.5, '#fffaf0'); poly('#ff8a2b', [-6.6, -5.6], [-9.4, -4.6], [-6.5, -4]); circ(-5.4, -5.4, 0.42, '#ff2d2d'); box(-6.6, -7.2, 3.2, 0.9, 0.3, '#ffc93c'); poly('#ffc93c', [-6.6, -7], [-6.6, -8.4], [-5.8, -7.4], [-5, -8.6], [-4.2, -7.4], [-3.4, -8.4], [-3.4, -7]); oval(2.4, 0 + flap * 1.3, 4, 1.7, '#d8ccb6', flap * 0.35); circ(0, 4.3, 1, '#3f5560'); circ(3, 4.3, 1, '#3f5560'); }
  }
  effects(dt) {
    const g = this.g, s = this.cam.s;
    for (const o of this.fx) {
      o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.g) o.vy -= o.g * dt; const u = o.t / o.life; if (u >= 1) continue; const X = this.sx(o.x), Y = this.sy(o.y); g.globalAlpha = 1 - u * u;
      if (o.k === 'bit') { g.fillStyle = o.col; g.beginPath(); g.arc(X, Y, max(1.5, o.r * s * (1 - u * 0.6)), 0, TAU); g.fill(); }
      if (o.k === 'text') { g.font = `400 ${o.size}px "Lilita One",sans-serif`; g.textAlign = 'center'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = INK; g.strokeText(o.str, X, Y); g.fillStyle = o.col; g.fillText(o.str, X, Y); }
      if (o.k === 'wave') { g.strokeStyle = o.col; g.lineWidth = 5 * (1 - u); g.beginPath(); g.arc(X, Y, o.r * s * (0.3 + 0.7 * u), 0, TAU); g.stroke(); }
      if (o.k === 'bolt') { g.strokeStyle = '#d9b3ff'; g.lineWidth = 4; g.beginPath(); o.path.forEach(([x, y], i) => { const a = this.sx(x), b = this.sy(y); if (!i) return g.moveTo(a, b); const q = o.path[i - 1], n = 4; for (let j = 1; j <= n; j++) { const m = j / n, w = j < n ? (Math.random() - 0.5) * 22 : 0; g.lineTo(this.sx(q[0] + (x - q[0]) * m) + w, this.sy(q[1] + (y - q[1]) * m) + w); } }); g.stroke(); }
    }
    g.globalAlpha = 1; this.fx = this.fx.filter(o => o.t < o.life);
  }
}
export const goal = f => f.area.bossAt * OUTRUN;
