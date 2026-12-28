// Turnaround sheet: 3/4 view with callouts of the moving parts, plus front, side and top at one scale.
import * as THREE from '../vendor/three.module.min.js';
import { PLANE, painted } from './data.js';
import { buildAircraft, discard } from './aircraft.js';
const NAMES = { slat: 'Slats', flap: 'Flaps', aileron: 'Ailerons', elevator: 'Tailplane', rudder: 'Rudder', airbrake: 'Airbrake', gear: 'Landing gear', nozzle: 'Nozzle', prop: 'Propeller', intake: 'Intake', canopy: 'Canopy' };
export function studioEnv(renderer) {
  const s = new THREE.Scene(), box = (c, k, x, y, z, w, h, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
  s.background = new THREE.Color('#8fa3b3'); box('#ffffff', 2.6, 0, 12, 0, 14, 0.5, 14); box('#ffe9cc', 5, 14, 4, -6, 0.5, 7, 10); box('#cfe2ff', 3, -14, 3, 4, 0.5, 7, 12); box('#4a4640', 1, 0, -10, 0, 40, 0.5, 40);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}
export class Sheet {
  constructor(renderer, el) { this.r = renderer; this.el = el; this.scene = new THREE.Scene(); this.scene.background = new THREE.Color('#dfe3e2'); this.sun = new THREE.DirectionalLight('#fff3e0', 1.25); this.sun.position.set(9, 16, -10); this.scene.add(this.sun, new THREE.HemisphereLight('#ffffff', '#8b8f8c', 0.7)); this.persp = new THREE.PerspectiveCamera(24, 1, 1, 200); this.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 120); this.moving = true; this.t = 0; }
  show(id, area = 0) { this.scene.environment ||= studioEnv(this.r); if (this.model) { this.scene.remove(this.model); discard(this.model); } this.model = buildAircraft(painted(PLANE[id], area)); this.scene.add(this.model); this.frame = PLANE[id].frame; }
  draw(dt) {
    const { r, model: m, persp: c, ortho: o } = this, u = m.userData, W = innerWidth, H = innerHeight, tall = W < 760, top = 64, h1 = Math.round((H - top) * (tall ? 0.52 : 0.56)), h2 = H - top - h1; this.t += this.moving ? dt : 0;
    const w = this.moving ? Math.sin(this.t * 1.5) : 0, a = this.moving ? 0.5 - 0.5 * Math.cos(this.t * 0.9) : 0; u.pose({ aileron: w, elevator: w, rudder: w, flap: a, slat: a, gear: this.moving ? 1 - Math.max(0, Math.sin(this.t * 0.45)) : 1, brake: a }, 0.4, this.moving ? Math.max(0, w) * 0.8 : 0, dt);
    r.setRenderTarget(null); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1; r.setScissorTest(true);
    const view = (x, y, w2, h, cam) => { r.setViewport(x, H - y - h, w2, h); r.setScissor(x, H - y - h, w2, h); r.render(this.scene, cam); }, small = u.frame === 'turboprop' ? 0.76 : 1;
    c.aspect = W / h1; const d = 33 * small * Math.max(1, 1.45 / c.aspect); c.position.set(-0.62 * d, 0.36 * d, -0.7 * d); c.lookAt(0, -0.2, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); view(0, top, W, h1, c);
    const cw = W / 3, views = [['Front', [0, 0, -50], [0, 1, 0]], ['Side', [-50, 0, 0], [0, 1, 0]], ['Top', [0, 50, 0], [-1, 0, 0]]];
    views.forEach(([, p, up], i) => { const half = Math.max(9.2 * cw / h2, 9.8) * small; o.left = -half; o.right = half; o.top = half * h2 / cw; o.bottom = -o.top; o.position.set(...p); o.up.set(...up); o.lookAt(0, 0, 0); o.updateProjectionMatrix(); view(Math.floor(i * cw), top + h1, Math.ceil(cw) + 1, h2, o); });
    r.setScissorTest(false); r.setViewport(0, 0, W, H); r.toneMapping = THREE.NoToneMapping; this.labels(W, top, h1, h2, cw);
  }
  labels(W, top, h1, h2, cw) {
    const pts = Object.entries(this.model.userData.mark).filter(([k]) => NAMES[k]).map(([k, p]) => { const v = p.clone(); if (k !== 'nozzle' && k !== 'rudder' && k !== 'prop' && k !== 'canopy' && k !== 'airbrake' ) v.x = -Math.abs(v.x); if (k === 'elevator' || k === 'aileron') v.x = Math.abs(v.x) * (k === 'aileron' ? -1 : -1); v.project(this.persp); return { k, x: (v.x + 1) / 2 * W, y: top + (1 - v.y) / 2 * h1 }; });
    const narrow = W < 760, put = (list, left) => { list.sort((a, b) => a.y - b.y); const gap = (h1 - 50) / list.length; list.forEach((p, i) => { p.ly = top + 30 + gap * (i + 0.5); p.lx = left ? (narrow ? 10 : W * 0.07) : W - (narrow ? 10 : W * 0.07); p.left = left; }); }; pts.sort((a, b) => a.x - b.x); const half = Math.ceil(pts.length / 2); put(pts.slice(0, half), true); put(pts.slice(half), false);
    if (!this.dom || this.dom.key !== this.frame + W) { this.el.innerHTML = `<svg>${pts.map(p => `<path data-k="${p.k}"/><circle data-c="${p.k}" r="4"/>`).join('')}</svg>` + pts.map(p => `<b data-l="${p.k}">${p.k === 'nozzle' && this.frame === 'turboprop' ? 'Exhaust' : NAMES[p.k]}</b>`).join('') + ['Front', 'Side', 'Top'].map((n, i) => `<i style="left:${i * cw + cw / 2}px;top:${top + h1 + h2 - 30}px">${n}</i>`).join(''); this.dom = { key: this.frame + W }; }
    for (const p of pts) { const l = this.el.querySelector(`[data-l=${p.k}]`); l.style.cssText = `top:${p.ly}px;${p.left ? `left:${p.lx}px` : `right:${W - p.lx}px`}`; const lw = l.offsetWidth + 6, x0 = p.left ? p.lx + lw : p.lx - lw; this.el.querySelector(`[data-k=${p.k}]`).setAttribute('d', `M${x0} ${p.ly}H${x0 + (p.left ? 14 : -14)}L${p.x} ${p.y}`); const c = this.el.querySelector(`[data-c=${p.k}]`); c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); }
  }
}
