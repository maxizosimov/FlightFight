// Procedural aircraft. Metres, nose along -Z, Y up. Three airframes drawn from real layouts:
//   fighter   - single-seat twin-engine jet: chined nose, cheek intakes, cropped delta, twin canted fins, all-moving tailplanes
//   strike    - twin-engine strike aircraft: deep fuselage, shoulder intakes, long moderately swept wing, big single fin
//   turboprop - tandem trainer: straight tapered wing, five-blade propeller, exhaust stubs, conventional tail
// Every control surface is its own mesh on its own hinge.
import * as THREE from '../vendor/three.module.min.js';
const { sin, cos, PI, abs, max, min, pow, sign, sqrt, atan2 } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------- painted skins: colour, bump and roughness/metalness from the same strokes ----------
function skin(P, kind, W, H) {
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, cc = mk(), cb = mk(), cr = mk(), g = cc.getContext('2d'), b = cb.getContext('2d'), r = cr.getContext('2d'), R = seeded(kind.length * 977 + P.rank * 131 + P.name.length * 17 + 5), rnd = R;
  const rm = (rough, metal) => `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`, body = kind === 'body';
  g.fillStyle = P.base; g.fillRect(0, 0, W, H); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H); r.fillStyle = rm(0.46, 0.12); r.fillRect(0, 0, W, H);
  // faded paint
  for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, s = 20 + R() * 120; g.globalAlpha = 0.035; g.fillStyle = R() > 0.5 ? '#fff' : '#000'; g.beginPath(); g.ellipse(x, y, s, s * 0.35, 0, 0, 7); g.fill(); } g.globalAlpha = 1;
  // map camouflage under the stripes
  if (P.pattern) { g.fillStyle = P.mark; for (let i = 0; i < (P.pattern === 'bolt' ? 16 : 34); i++) { const x = rnd() * W, y = rnd() * H, q = (0.5 + rnd()) * W * 0.1; g.beginPath();
    if (P.pattern === 'blotch') for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, d = q * (0.6 + 0.35 * sin(a * 2 + i) + 0.2 * sin(a * 3 + i * 2)); g.lineTo(x + cos(a) * d, y + sin(a) * d * 1.5); }
    else if (P.pattern === 'splinter') for (const [u, v] of [[-1, -0.4], [0.5, -1.6], [1.1, 0.3], [0, 0.5], [-0.6, 1.7]]) g.lineTo(x + u * q * (0.6 + rnd()), y + v * q);
    else for (const [u, v] of [[0, -3], [0.55, -0.4], [0.2, -0.35], [0.7, 3], [-0.35, 0.3], [0.05, 0.2]]) g.lineTo(x + u * q, y + v * q);
    g.closePath(); g.fill(); } }
  // livery: bold stripes, sized to read from a chase camera
  const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)); g.fill(); };
  if (body) {   // u: 0 = belly, .5 = spine; v (y): 0 = nose, 1 = tail
    g.fillStyle = 'rgba(210,216,220,.35)'; g.fillRect(0, 0, W * 0.14, H); g.fillRect(W * 0.86, 0, W * 0.14, H);
    for (const m of [0, 1]) { const f = x => m ? 1 - x : x; poly(P.stripe, [[f(0.2), 0.16], [f(0.33), 0.22], [f(0.4), 0.97], [f(0.27), 0.97]]); poly(P.trim, [[f(0.345), 0.23], [f(0.365), 0.24], [f(0.425), 0.97], [f(0.405), 0.97]]); }
    poly(P.stripe, [[0, 0.72], [1, 0.72], [1, 0.755], [0, 0.755]]); poly(P.trim, [[0, 0.763], [1, 0.763], [1, 0.775], [0, 0.775]]);
    g.fillStyle = '#1b1e21'; g.fillRect(0, 0, W, H * 0.05); poly('#1b1e21', [[0.42, 0.04], [0.58, 0.04], [0.56, 0.24], [0.44, 0.24]]); r.fillStyle = rm(0.85, 0); r.fillRect(0, 0, W, H * 0.05);
  } else {      // u: chord (0 = leading edge), v: 0 = root, 1 = tip
    poly(P.stripe, [[0, 0.74], [1, 0.74], [1, 0.93], [0, 0.93]]); poly(P.trim, [[0, 0.7], [1, 0.7], [1, 0.725], [0, 0.725]]); poly(P.trim, [[0, 0.95], [1, 0.95], [1, 1], [0, 1]]);
    const m = g.createLinearGradient(0, 0, W * 0.05, 0); m.addColorStop(0, '#b9bdc0'); m.addColorStop(1, 'rgba(185,189,192,0)'); g.fillStyle = m; g.fillRect(0, 0, W * 0.05, H);
  }
  // panels: seams, rivets, chips along the seams
  const seams = [], nx = body ? 12 : 7, ny = body ? 19 : 11;
  for (let i = 0; i <= nx; i++) seams.push([i / nx * W, 0, i / nx * W, H]); for (let j = 1; j < ny; j++) seams.push([0, (j + (R() - 0.5) * 0.35) / ny * H, W, null]);
  for (const s of seams) if (s[3] === null) s[3] = s[1];
  for (const [x0, y0, x1, y1] of seams) {
    const len = Math.hypot(x1 - x0, y1 - y0), dx = (x1 - x0) / len, dy = (y1 - y0) / len;
    for (const [c, col, w] of [[g, 'rgba(12,16,20,.55)', 1.6], [b, '#2c2c2c', 2.4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0 + 2, y0 + 2); g.lineTo(x1 + 2, y1 + 2); g.stroke();
    for (let t = 6; t < len; t += 11) for (const o of [-6, 6]) { const x = x0 + dx * t - dy * o, y = y0 + dy * t + dx * o; b.fillStyle = '#c4c4c4'; b.fillRect(x - 1, y - 1, 2.4, 2.4); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x - 0.8, y - 0.8, 1.7, 1.7); }
    for (let t = 0; t < len; t += 9) if (R() < 0.13) { const x = x0 + dx * t + (R() - 0.5) * 5, y = y0 + dy * t + (R() - 0.5) * 5, n = 5 + (R() * 3 | 0), s = 1.5 + R() * R() * 9; for (const [c, col] of [[g, '#aeb3b5'], [r, rm(0.3, 0.95)], [b, '#6a6a6a']]) { c.fillStyle = col; c.beginPath(); const q = seeded((x * 31 + y * 7 | 0) + 3); for (let k = 0; k < n; k++) { const a = k / n * 6.283, d = s * (0.4 + q() * 0.7); c.lineTo(x + cos(a) * d * 1.5, y + sin(a) * d); } c.fill(); } }
  }
  // oil and soot dragged back by the airflow
  for (let i = 0; i < (body ? 26 : 12); i++) { const x = body ? (R() < 0.6 ? R() * 0.3 + (R() < 0.5 ? 0 : 0.7) : R()) * W : (0.2 + R() * 0.5) * W, y = (body ? 0.35 + R() * 0.5 : R()) * H, L = (0.05 + R() * 0.12) * (body ? H : W), w = 2 + R() * 6, gr = body ? g.createLinearGradient(0, y, 0, y + L) : g.createLinearGradient(x, 0, x + L, 0); gr.addColorStop(0, 'rgba(28,20,12,.42)'); gr.addColorStop(1, 'rgba(28,20,12,0)'); g.fillStyle = gr; r.fillStyle = 'rgba(0,60,20,.35)'; if (body) { g.fillRect(x, y, w, L); r.fillRect(x, y, w, L * 0.6); } else { g.fillRect(x, y, L, w); r.fillRect(x, y, L * 0.6, w); } }
  // stencils
  const dark = parseInt(P.base.slice(1, 3), 16) < 110, ink = dark ? '#e9ecec' : '#20262b', say = (t, x, y, s, c = ink, a = 0) => { g.save(); g.translate(x * W, y * H); g.rotate(a); g.fillStyle = c; g.font = `700 ${s * W / 1024}px "Arial Narrow",Arial,sans-serif`; g.textAlign = 'center'; g.fillText(t, 0, 0); g.restore(); };
  const tri = (x, y, s) => { g.save(); g.translate(x * W, y * H); g.strokeStyle = '#d32518'; g.lineWidth = s * 0.16; g.beginPath(); g.moveTo(0, -s); g.lineTo(s, s * 0.8); g.lineTo(-s, s * 0.8); g.closePath(); g.stroke(); g.restore(); };
  if (body) for (const m of [0.24, 0.76]) { const a = m < 0.5 ? PI / 2 : -PI / 2; say('RESCUE', m, 0.265, 17, '#d9a300', a); say('NO STEP', m, 0.5, 13, ink, a); say('DANGER  JET INTAKE', m, 0.37, 13, '#d32518', a); say(String(100 + P.rank * 11 + P.name.length), m < 0.5 ? 0.3 : 0.7, 0.15, 44, ink, a); tri(m, 0.32, 9); }
  else { say('NO STEP', 0.55, 0.2, 20); say('NO STEP', 0.55, 0.5, 20); say('LIFT HERE', 0.35, 0.6, 15, '#d32518'); tri(0.35, 0.3, 11); }
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; return t; }, rmT = tex(cr);
  return new THREE.MeshStandardMaterial({ map: tex(cc, true), bumpMap: tex(cb), bumpScale: 1.4, roughnessMap: rmT, metalnessMap: rmT, roughness: 1, metalness: 1 });
}
function heatTint() {   // titanium colours along the nozzle: straw, purple, blue, then bare grey
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256); [[0, '#6b6a68'], [0.25, '#8f8273'], [0.42, '#a9824e'], [0.56, '#7d5568'], [0.7, '#4d5f8e'], [0.84, '#5a6068'], [1, '#2c2a29']].forEach(([s, k]) => l.addColorStop(s, k)); g.fillStyle = l; g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 2, 256); g.fillRect(0, 120, 64, 3); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.set(5, 1); t.flipY = false; return t;
}
const std = (color, rough = 0.6, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });

// ---------- geometry ----------
// Loft through super-ellipse sections: [z, y, halfWidth, halfHeight, squareness, chine]
function loft(sec, N = 36, sub = 5, cap = true) {
  const rows = [], pos = [], uv = [], idx = [], z0 = sec[0][0], z1 = sec[sec.length - 1][0];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  for (let i = 0; i < sec.length - 1; i++) for (let s = 0; s < sub; s++) { const t = s / sub, p = k => sec[max(0, min(sec.length - 1, i + k))]; rows.push(sec[0].map((_, j) => j === 0 ? p(0)[0] + (p(1)[0] - p(0)[0]) * t : cr(p(-1)[j], p(0)[j], p(1)[j], p(2)[j], t))); } rows.push(sec[sec.length - 1]);
  for (const [z, y, w, h, e, ch = 0] of rows) for (let k = 0; k <= N; k++) { const a = k / N * PI * 2 - PI / 2, c = cos(a), s = sin(a), q = 2 / e, side = pow(abs(c), 10) * ch; pos.push(sign(c) * pow(abs(c), q) * max(0, w) + sign(c) * side, y + sign(s) * pow(abs(s), q) * max(0, h), z); uv.push(k / N, (z - z0) / (z1 - z0)); }
  const n = N + 1; for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < N; k++) { const a = i * n + k, b = a + n; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  if (cap) for (const [i, f] of [[0, 1], [rows.length - 1, 0]]) { const c = pos.length / 3; pos.push(0, rows[i][1], rows[i][0]); uv.push(0.5, i ? 1 : 0); for (let k = 0; k < N; k++) f ? idx.push(c, i * n + k + 1, i * n + k) : idx.push(c, i * n + k, i * n + k + 1); }
  return finish(pos, uv, idx);
}
function finish(pos, uv, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }

// A lifting surface: root/tip chords, sweep of the leading edge, NACA-style section. w(span, chord, side) gives a point.
function surface({ root, span, cr, ct, sweep, dihedral = 0, t = 0.07, up = V(0, 1, 0), out = V(1, 0, 0) }) {
  const nrm = up.clone().multiplyScalar(cos(dihedral)).addScaledVector(out, -sin(dihedral)), dir = out.clone().multiplyScalar(cos(dihedral)).addScaledVector(up, sin(dihedral));
  const chord = s => cr + (ct - cr) * s, thick = c => 5 * t * (0.2969 * sqrt(max(c, 0)) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
  return { dir, nrm, at: (s, c, side = 0) => root.clone().addScaledVector(dir, span * s).add(V(0, 0, span * s * Math.tan(sweep) + chord(s) * c)).addScaledVector(nrm, side * (thick(c) * chord(s) * (1 - 0.25 * s) + 0.012)) };
}
// Part of a surface between span s0..s1 and chord c0..c1. With a hinge it pivots around its front (or rear) edge.
function panel(S, mat, s0, s1, c0, c1, hinge = null, flip = false) {
  const ns = 5, nc = 9, pos = [], uv = [], idx = [], origin = hinge === null ? V(0, 0, 0) : S.at((s0 + s1) / 2, hinge === 'rear' ? c1 : c0);
  for (const side of [1, -1]) for (let i = 0; i <= ns; i++) for (let j = 0; j <= nc; j++) { const s = s0 + (s1 - s0) * i / ns, u = j / nc, c = c0 + (c1 - c0) * (c0 < 0.01 ? u * u : u), p = S.at(s, c, side).sub(origin); pos.push(p.x, p.y, p.z); uv.push(c, s); }
  const w = nc + 1, B = (ns + 1) * w; for (let i = 0; i < ns; i++) for (let j = 0; j < nc; j++) { const a = i * w + j, q = [a, a + w, a + 1, a + 1, a + w, a + w + 1]; idx.push(...q); idx.push(...q.map(x => x + B).reverse()); }
  const edge = (a, b) => idx.push(a, b, a + B, b, b + B, a + B); for (let i = 0; i < ns; i++) { edge((i + 1) * w, i * w); edge(i * w + nc, (i + 1) * w + nc); } for (let j = 0; j < nc; j++) { edge(j, j + 1); edge(ns * w + j + 1, ns * w + j); }
  if (flip) idx.reverse();
  const m = new THREE.Mesh(finish(pos, uv, idx), mat); m.castShadow = m.receiveShadow = true; if (hinge === null) return m;
  const e = hinge === 'rear' ? c1 : c0; m.position.copy(origin); m.userData.axis = S.at(s1, e).sub(S.at(s0, e)).normalize(); return m;
}
const turn = (m, a) => m.quaternion.setFromAxisAngle(m.userData.axis, a);

// Afterburner plume with shock diamonds spaced along the core
export const plumeMaterial = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, power: { value: 0 } }, vertexShader: 'varying vec2 u;varying float f;void main(){u=uv;vec4 p=modelViewMatrix*vec4(position,1.);f=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 u;varying float f;uniform float t,power;void main(){float x=1.-u.y;float d=pow(max(0.,1.-abs(fract(x*5.5+.1)-.5)*2.6),2.)*exp(-x*2.2);float fl=.88+.12*sin(t*71.+x*24.);vec3 c=mix(vec3(1.,.42,.12),vec3(.45,.62,1.),exp(-x*3.));gl_FragColor=vec4((c*exp(-x*2.7)*1.3+vec3(1.,.85,.65)*d*2.6)*pow(f,1.6)*power*fl,1.);}' });

const cache = new Map();
export const discard = g => g?.traverse(o => o.geometry?.dispose());
export function buildAircraft(P) {
  const key = P.name + (P.pattern || ''); if (!cache.has(key)) { for (const [k, m] of cache) if (cache.size > 2) { for (const x of [m.body, m.wing]) for (const t of [x.map, x.bumpMap, x.roughnessMap]) t.dispose(); cache.delete(k); } cache.set(key, { body: skin(P, 'body', 1024, 2048), wing: skin(P, 'wing', 1024, 1024) }); }
  const { body, wing } = cache.get(key), root = new THREE.Group(), add = (geo, mat, parent = root) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const steel = std('#8b9094', 0.35, 0.9), black = std('#111417', 0.8), rubber = std('#17181a', 0.92), dark = std('#050607', 1, 0, { side: THREE.DoubleSide }), glass = new THREE.MeshPhysicalMaterial({ color: P.frame === 'fighter' ? '#6b5a35' : '#4d6168', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.42, envMapIntensity: 2.2, clearcoat: 1 }), trim = std(P.trim, 0.45, 0.15), stripe = std(P.stripe, 0.45, 0.1), nozzleM = new THREE.MeshStandardMaterial({ map: heatTint(), roughness: 0.38, metalness: 0.9, side: THREE.DoubleSide });
  const parts = { ail: [], flap: [], slat: [], elev: [], rud: [], brake: [], gear: [], nozzle: [], plume: [], prop: null }, mark = {}, r = P.rank, jet = P.frame !== 'turboprop';
  const both = f => { f(1); f(-1); };
  // one wing side with slat, flap and aileron cut out of it
  const wingSet = (o, { slat = true, flap = [0.06, 0.5], ail = [0.54, 0.95], te = 0.74 } = {}) => both(k => {
    const S = surface({ ...o, root: V(o.root.x * k, o.root.y, o.root.z), out: V(k, 0, 0) }), F = k < 0, le = slat ? 0.13 : 0; root.add(panel(S, wing, 0, 1, le, te, null, F)); if (slat) { root.add(panel(S, wing, 0, 0.1, 0, le, null, F)); const s = panel(S, wing, 0.1, 0.97, 0, le, 'rear', F); s.userData.k = k; root.add(s); parts.slat.push(s); }
    root.add(panel(S, wing, 0, flap[0], te, 1, null, F), panel(S, wing, ail[1], 1, te, 1, null, F));
    const f = panel(S, wing, flap[0], flap[1], te, 1, 'front', F), a = panel(S, wing, ail[0], ail[1], te, 1, 'front', F); f.userData.k = a.userData.k = k; root.add(f, a); parts.flap.push(f); parts.ail.push(a);
    if (k > 0) { mark.aileron = S.at((ail[0] + ail[1]) / 2, 0.95, 1); mark.flap = S.at((flap[0] + flap[1]) / 2, 0.95, 1); if (slat) mark.slat = S.at(0.55, 0.02, 1); mark.tip = S.at(1, 0.6); mark.pylon = s => S.at(s, 0.45, -1); }
    // navigation light
    const L = add(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: k > 0 ? '#2dff6a' : '#ff2a2a' })); L.position.copy(S.at(1, 0.3)); L.castShadow = false;
    return S;
  });
  const tailplane = (o, moving) => both(k => { const S = surface({ ...o, root: V(o.root.x * k, o.root.y, o.root.z), out: V(k, 0, 0) }), F = k < 0; let m; if (moving) { m = panel(S, wing, 0, 1, 0, 1, null, F); const pv = S.at(0.3, 0.5); m.geometry.translate(-pv.x, -pv.y, -pv.z); m.position.copy(pv); m.userData.axis = V(k, 0, 0); } else { root.add(panel(S, wing, 0, 1, 0, 0.62, null, F)); m = panel(S, wing, 0.03, 0.97, 0.62, 1, 'front', F); } m.userData.k = k; root.add(m); parts.elev.push(m); if (k > 0) mark.elevator = S.at(0.6, 0.7, 1); });
  const fin = (o, cant = 0) => { const S = surface({ ...o, out: V(sin(cant), cos(cant), 0), up: V(-cos(cant), sin(cant), 0) }); root.add(panel(S, wing, 0, 1, 0, 0.7), panel(S, wing, 0.9, 1, 0.7, 1), panel(S, wing, 0, 0.05, 0.7, 1)); const m = panel(S, wing, 0.05, 0.9, 0.7, 1, 'front'); root.add(m); parts.rud.push(m); mark.rudder = S.at(0.6, 0.95); };
  const canopy = (z, y, L, w, h, bows) => { const g = loft([[z, y, 0.05, 0.02, 2], [z + L * 0.16, y, w * 0.72, h * 0.62, 2], [z + L * 0.42, y, w, h, 2], [z + L * 0.72, y, w * 0.86, h * 0.8, 2], [z + L, y, w * 0.25, h * 0.12, 2]], 28, 6, false); const c = add(g, glass); c.castShadow = false; mark.canopy = V(0, y + h, z + L * 0.42);
    for (const b of bows) { const e = add(new THREE.TorusGeometry(1, 0.045, 6, 24, PI), trim); e.scale.set(w * b[1], h * b[1], 1); e.position.set(0, y, z + L * b[0]); } };
  const pilot = (y, z) => { add(new THREE.BoxGeometry(0.5, 0.95, 0.14), black).position.set(0, y + 0.1, z + 0.32); add(new THREE.CapsuleGeometry(0.2, 0.3, 4, 10), std('#4a5238', 0.9)).position.set(0, y - 0.05, z); add(new THREE.SphereGeometry(0.17, 16, 12), std('#e9e6dc', 0.3)).position.set(0, y + 0.4, z); const v = add(new THREE.SphereGeometry(0.172, 16, 8, PI, PI, 1, 0.8), std('#0c0f14', 0.08, 0.6)); v.position.set(0, y + 0.4, z - 0.01); };
  // gear leg: strut, oleo, wheel and door, folding on one hinge
  const leg = (x, y, z, len, rad, axis, fold, twin) => { const p = new THREE.Group(); p.position.set(x, y, z); add(new THREE.CylinderGeometry(0.075, 0.075, len * 0.62, 10), std('#e8eaea', 0.4, 0.3), p).position.y = -len * 0.31; add(new THREE.CylinderGeometry(0.045, 0.045, len * 0.5, 10), steel, p).position.y = -len * 0.74; const brace = add(new THREE.CylinderGeometry(0.03, 0.03, len * 0.6, 6), steel, p); brace.position.set(0, -len * 0.3, 0.17); brace.rotation.x = 0.55; for (const o of twin ? [-0.13, 0.13] : [0]) { const w = add(new THREE.TorusGeometry(rad * 0.7, rad * 0.32, 10, 22), rubber, p); w.rotation.y = PI / 2; w.position.set(o, -len, 0); const h = add(new THREE.CylinderGeometry(rad * 0.5, rad * 0.5, 0.12, 14), steel, p); h.rotation.z = PI / 2; h.position.copy(w.position); } add(new THREE.BoxGeometry(0.04, len * 0.6, rad * 1.7), stripe, p).position.set((x < 0 ? -1 : 1) * 0.16, -len * 0.32, 0); p.userData = { axis, fold }; root.add(p); parts.gear.push(p); return p; };
  const nozzle = (x, y, z, R) => { const n = new THREE.Group(); n.position.set(x, y, z); const pts = [[1, 0], [1.02, 0.35], [0.94, 0.75], [0.76, 1.15]].map(([a, b]) => new THREE.Vector2(a * R, b * R * 1.2)), q = add(new THREE.LatheGeometry(pts, 24), nozzleM, n); q.rotation.x = PI / 2; const inn = add(new THREE.CylinderGeometry(R * 0.72, R * 0.9, R * 1.2, 24, 1, true), dark, n); inn.rotation.x = PI / 2; inn.position.z = R * 0.55; const hot = new THREE.Mesh(new THREE.CircleGeometry(R * 0.7, 24), new THREE.MeshBasicMaterial({ color: '#200a04' })); hot.position.z = R * 0.3; n.add(hot); for (let i = 0; i < 12; i++) { const s = add(new THREE.BoxGeometry(R * 0.05, R * 0.05, R * 1.25), black, n), a = i / 12 * PI * 2; s.position.set(cos(a) * R * 0.93, sin(a) * R * 0.93, R * 0.7); s.rotation.set(sin(a) * 0.2, -cos(a) * 0.2, 0); }
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.72, R * 0.12, 8.5, 20, 12, true).rotateX(-PI / 2).translate(0, 0, 4.25 + R * 1.1), plumeMaterial()); n.add(pl); n.userData = { hot, q }; root.add(n); parts.nozzle.push(n); parts.plume.push(pl); mark.nozzle = V(x, y + R, z + R * 1.1); };
  // cheek or shoulder intake: raked lip, boundary-layer splitter, dark duct, blended back into the fuselage
  const intake = (x, y, z, w, h, L, rake) => both(k => { const g = loft([[0, 0, w, h, 5], [L * 0.25, 0, w * 1.02, h * 1.02, 4.5], [L * 0.6, 0.02, w * 0.92, h * 0.95, 3.4], [L, 0.05, w * 0.45, h * 0.7, 2.4]], 28, 5, false), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = max(0, 1 - p.getZ(i) / (L * 0.3)); p.setZ(i, p.getZ(i) - p.getY(i) * rake * f); } g.computeVertexNormals(); const m = add(g, body); m.position.set(x * k, y, z); m.rotation.y = 0.02 * k;
    const d = add(loft([[0.02, 0, w * 0.93, h * 0.94, 5], [1.1, 0, w * 0.75, h * 0.8, 4], [2.2, 0, w * 0.5, h * 0.6, 3]], 24, 3, true), dark); const dp = d.geometry.attributes.position; for (let i = 0; i < dp.count; i++) dp.setZ(i, dp.getZ(i) - dp.getY(i) * rake * max(0, 1 - dp.getZ(i))); d.position.copy(m.position); d.position.z += 0.12;
    const lip = add(new THREE.BoxGeometry(0.05, h * 1.9, 1.15), steel); lip.position.set((x - w - 0.07) * k, y, z + 0.1); lip.rotation.x = -0.12; if (k > 0) mark.intake = V(x + w * 0.5, y + h * 0.8, z); });
  const store = (s, kind) => both(k => { const p = mark.pylon(s); p.x *= k; const py = add(loft([[-0.75, 0, 0.02, 0.17, 2], [-0.3, 0, 0.06, 0.2, 2], [0.5, 0, 0.06, 0.2, 2], [0.95, 0, 0.01, 0.12, 2]], 10, 2), body); py.position.set(p.x, p.y - 0.13, p.z); const y = p.y - (kind === 'tank' ? 0.62 : 0.42);
    if (kind === 'tank') { const t = add(loft([[-2.4, 0, 0.01, 0.01, 2], [-1.6, 0, 0.27, 0.27, 2], [0.8, 0, 0.3, 0.3, 2], [2.2, 0, 0.05, 0.05, 2]], 18, 5), wing); t.position.set(p.x, y, p.z); }
    else { const m = add(new THREE.CylinderGeometry(0.1, 0.1, 2.7, 12), std('#e7e8e4', 0.5)); m.rotation.x = PI / 2; m.position.set(p.x, y, p.z); const c = add(new THREE.ConeGeometry(0.1, 0.42, 12), std('#c9b98f', 0.4)); c.rotation.x = -PI / 2; c.position.set(p.x, y, p.z - 1.55); for (const [zz, s] of [[-0.55, 0.3], [1.2, 0.36]]) for (const a of [PI / 4, -PI / 4]) { const f = add(new THREE.BoxGeometry(s * 2, 0.02, 0.3), std('#c7cac8', 0.5)); f.rotation.z = a; f.position.set(p.x, y, p.z + zz); } } });

  if (P.frame === 'fighter') {
    const sw = 0.76 + r * 0.02;
    add(loft([[-8.6, -0.12, 0.02, 0.02, 2, 0], [-7.4, -0.1, 0.3, 0.27, 2, 0.05], [-5.6, 0, 0.56, 0.55, 2.1, 0.12], [-3.6, 0.1, 0.72, 0.78, 2.3, 0.1], [-1.2, 0.08, 1.05, 0.8, 2.8, 0], [1.6, 0.02, 1.38, 0.72, 3.2, 0], [4.4, 0, 1.3, 0.62, 3.2, 0], [6.5, 0, 1.05, 0.48, 3, 0]]), body);
    intake(1.12, -0.22, -2.7, 0.42, 0.56, 6, 0.55); canopy(-5.5, 0.5, 3.9, 0.47, 0.66, [[0.27, 0.93], [0.8, 0.78]]); pilot(0.52, -4.15);
    both(k => { const S = surface({ root: V(0.6 * k, 0.2, -4), out: V(k, 0, 0), span: 0.95, cr: 5.2, ct: 2.2, sweep: 1.24, t: 0.025 }); root.add(panel(S, body, 0, 1, 0, 1, null, k < 0)); });   // leading-edge root extension
    wingSet({ root: V(1.2, 0.1, -1), span: 4.4, cr: 5, ct: 1.25, sweep: sw, dihedral: -0.05, t: 0.045 });
    tailplane({ root: V(1.15, -0.02, 4.9), span: 2.5, cr: 2.5, ct: 0.95, sweep: 0.78, dihedral: -0.03, t: 0.04 }, true);
    both(k => fin({ root: V(0.98 * k, 0.42, 3.2), span: 2.6, cr: 2.8, ct: 1.1, sweep: 0.72, t: 0.045 }, 0.42 * k)); both(k => nozzle(0.56 * k, 0, 6.3, 0.52));
    leg(0, -0.6, -4.3, 1.35, 0.27, V(1, 0, 0), -1.75, true); both(k => leg(1.15 * k, -0.45, 1.3, 1.5, 0.36, V(1, 0, 0.35 * k), 1.7)); store(0.35, 'tank'); store(0.68, 'missile'); mark.gear = V(1.15, -1.6, 1.3);
    const ab = add(new THREE.BoxGeometry(0.95, 0.05, 1.7).translate(0, 0, 0.85), body); ab.position.set(0, 0.79, 0.1); ab.userData.axis = V(-1, 0, 0); parts.brake.push(ab); mark.airbrake = V(0, 0.85, 1.2);
    both(k => { const m = add(new THREE.CylinderGeometry(0.075, 0.075, 2.6, 10), std('#e7e8e4', 0.5)); m.rotation.x = PI / 2; m.position.set(mark.tip.x * k, mark.tip.y, mark.tip.z - 0.2); });
  } else if (P.frame === 'strike') {
    add(loft([[-9.2, -0.25, 0.02, 0.02, 2], [-8, -0.2, 0.42, 0.4, 2], [-6, -0.02, 0.8, 0.8, 2.2], [-3.8, 0.12, 0.98, 1.05, 2.5], [-1, 0.12, 1.28, 1.05, 3.2], [2.2, 0.08, 1.42, 0.95, 3.6], [5, 0.12, 1.32, 0.8, 3.4], [7, 0.15, 1.08, 0.58, 3]]), body);
    intake(1.42, 0.32, -2.5, 0.5, 0.68, 7, -0.35); canopy(-6.6, 0.62, 4.4, 0.6, 0.72, [[0.22, 0.86], [0.5, 1.01], [0.78, 0.8]]); pilot(0.68, -5.35); pilot(0.74, -3.85);
    wingSet({ root: V(1.35, 0.68, -1.4), span: 6.6, cr: 3.9, ct: 1.5, sweep: 0.5 + r * 0.02, dihedral: -0.04, t: 0.075 }, { flap: [0.05, 0.62], ail: [0.66, 0.96], te: 0.72 });
    tailplane({ root: V(1.2, 0.12, 5), span: 3, cr: 2.7, ct: 1.1, sweep: 0.68, dihedral: -0.05, t: 0.05 }, true); fin({ root: V(0, 0.8, 2.9), span: 3.7, cr: 4, ct: 1.4, sweep: 0.75, t: 0.05 }); both(k => nozzle(0.62 * k, 0.12, 6.8, 0.58));
    leg(0, -0.8, -5.2, 1.4, 0.32, V(1, 0, 0), -1.7, true); both(k => leg(1.3 * k, -0.6, 1.2, 1.55, 0.44, V(1, 0, 0.3 * k), 1.7, true)); store(0.24, 'tank'); store(0.48, 'missile'); store(0.72, 'missile'); mark.gear = V(1.3, -2, 1.2);
    both(k => { const b = add(new THREE.BoxGeometry(0.05, 0.75, 1.5).translate(0, 0, 0.75), body); b.position.set(1.3 * k, 0.35, 4.2); b.userData.axis = V(0, k, 0); parts.brake.push(b); }); mark.airbrake = V(-1.45, 0.6, 5);
  } else {
    add(loft([[-5.1, 0, 0.36, 0.36, 2], [-4.6, 0, 0.52, 0.55, 2.1], [-3, -0.02, 0.56, 0.68, 2.4], [-1.4, 0, 0.58, 0.8, 2.5], [0.8, 0.02, 0.53, 0.74, 2.4], [3, 0.12, 0.32, 0.46, 2.1], [5.4, 0.25, 0.1, 0.2, 2]]), body);
    const sp = new THREE.Group(); sp.position.z = -5.1; const cone = add(new THREE.SphereGeometry(0.37, 20, 14), stripe, sp); cone.scale.z = 1.8; for (let i = 0; i < 5; i++) { const h = new THREE.Group(), pts = loft([[0, 0.3, 0.05, 0.05, 2], [0, 0.31, 0.05, 0.05, 2]], 4, 1); void pts; const bl = add(new THREE.BoxGeometry(0.2, 1.25, 0.045), black, h); bl.position.y = 0.85; bl.rotation.y = 0.55; const tip = add(new THREE.BoxGeometry(0.2, 0.13, 0.05), std('#f0c419', 0.5), h); tip.position.y = 1.42; tip.rotation.y = 0.55; h.rotation.z = i / 5 * PI * 2; sp.add(h); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 40), new THREE.MeshBasicMaterial({ color: '#c9ccca', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); disc.position.z = -0.03; sp.add(disc); root.add(sp); parts.prop = sp; parts.disc = disc; mark.prop = V(0, 1.4, -5.1);
    both(k => { const e = add(new THREE.CylinderGeometry(0.12, 0.14, 0.75, 14, 1, true), nozzleM); e.position.set(0.58 * k, 0.05, -3.6); e.rotation.set(PI / 2, 0, 0.55 * k, 'ZYX'); e.rotation.z = 0; e.rotation.y = 0; }); const ch = add(new THREE.BoxGeometry(0.55, 0.26, 0.5), body); ch.position.set(0, -0.56, -4.35); const hole = add(new THREE.BoxGeometry(0.45, 0.17, 0.02), dark); hole.position.set(0, -0.57, -4.61); mark.intake = V(0, -0.55, -4.6); mark.nozzle = V(0.65, 0.05, -3.4);
    canopy(-2.8, 0.58, 4, 0.46, 0.7, [[0.2, 0.8], [0.5, 1.01], [0.76, 0.83]]); pilot(0.6, -1.7); if (!r) pilot(0.68, -0.35);
    wingSet({ root: V(0.42, -0.42, -1.75), span: 4.7 - r * 0.06, cr: 2.3, ct: 1.15, sweep: 0.09, dihedral: 0.085, t: 0.11 }, { slat: false, te: 0.73 }); tailplane({ root: V(0.12, 0.28, 3.8), span: 1.95, cr: 1.35, ct: 0.8, sweep: 0.14, t: 0.08 }, false); fin({ root: V(0, 0.42, 3.3), span: 1.75, cr: 1.95, ct: 0.95, sweep: 0.5, t: 0.08 });
    leg(0, -0.5, -4, 1.2, 0.22, V(1, 0, 0), -1.6); both(k => leg(1.35 * k, -0.4, -0.7, 1.15, 0.27, V(0, 0, 1), -1.5 * k)); mark.gear = V(1.35, -1.4, -0.7); const ab = add(new THREE.BoxGeometry(0.6, 0.04, 0.8).translate(0, 0, 0.4), body); ab.position.set(0, -0.78, 0.1); ab.userData.axis = V(1, 0, 0); parts.brake.push(ab); mark.airbrake = V(0, -0.85, 0.6); if (r > 1) store(0.45, 'tank');
  }
  delete mark.pylon; let t = 0;
  root.userData = { parts, mark, frame: P.frame, tips: [mark.tip.clone(), V(-mark.tip.x, mark.tip.y, mark.tip.z)], tail: parts.nozzle.map(n => n.position.clone()),
    // s: aileron, elevator, rudder in -1..1; flap, slat, gear, brake in 0..1
    pose(s, throttle = 0, burn = 0, dt = 0) {
      t += dt; for (const m of parts.ail) turn(m, s.aileron * 0.42); for (const m of parts.flap) turn(m, -m.userData.k * -s.flap * 0.62); for (const m of parts.slat) turn(m, m.userData.k * -s.slat * 0.42);
      for (const m of parts.elev) turn(m, m.userData.k * (-s.elevator * 0.4 + (jet ? -s.aileron * 0.12 * m.userData.k : 0))); for (const m of parts.rud) turn(m, s.rudder * 0.42); for (const m of parts.brake) turn(m, s.brake * 0.95);
      for (const g of parts.gear) { g.quaternion.setFromAxisAngle(g.userData.axis.clone().normalize(), (1 - s.gear) * g.userData.fold); g.visible = s.gear > 0.03; }
      if (parts.prop) { parts.prop.rotation.z -= (8 + throttle * 46) * dt; parts.disc.material.opacity = 0.05 + throttle * 0.13; }
      for (const n of parts.nozzle) { n.userData.hot.material.color.setRGB(0.12 + throttle * 0.9 + burn * 3, 0.04 + throttle * 0.22 + burn * 1.4, 0.02 + burn * 0.5); n.userData.q.scale.set(1 + burn * 0.1, 1, 1 + burn * 0.1); }
      for (const p of parts.plume) { p.visible = burn > 0.02; p.material.uniforms.t.value = t; p.material.uniforms.power.value = burn * 1.5; p.scale.z = 0.55 + burn * 0.55; }
    } };
  root.userData.pose({ aileron: 0, elevator: 0, rudder: 0, flap: 0, slat: 0, gear: 1, brake: 0 }); return root;
}
