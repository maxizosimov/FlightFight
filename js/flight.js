// Every number that shapes how flying looks, feels and sounds is in this one object.
export const TUNING = {
  aero: {
    gravity: 9.8,
    wing: 0.0091,            // lift and drag scale; sets the stall speed together with maxLift
    maxLift: 1.2,            // lift coefficient at the stall angle
    stallAngle: 0.262,       // radians between nose and airflow where the wing lets go (15 degrees)
    stallLift: 0.45,         // share of lift left once stalled
    drag: 0.05, inducedDrag: 0.075, stallDrag: 0.16, brakeDrag: 0.11,
    sideGrip: 0.012,         // how fast sideways slip is turned into forward flight
    turnGain: 1.7,           // above 1 turns tighter than real life
    ceiling: 900,
  },
  control: {
    pitchRate: 0.95, rollRate: 3.4, maxBank: 1.12, response: 7,
    fullAuthority: 62,       // airspeed (m/s) where the controls reach full strength
    minAuthority: 0.14, stallAuthority: 0.35, highSpeed: 190,   // controls stiffen above this
    stallNoseDrop: 0.75, stallShake: 0.5, homing: 0.14, maxHeading: 1.15,
  },
  engine: { thrust: 3.1, burnerThrust: 1.25, burnerFuel: 1, idle: 0.3, spool: 5 },
  ramp: { length: 280, width: 22, drop: 58, lip: 13, height: 46, accel: 5, brake: 16, steer: 15, pad: 5.5, lanes: 3, rows: 5, loadTime: 1.35 },
  ground: { bounce: 0.42, roll: 0.8, belly: 11, scrape: 0.3 },
  camera: { fov: 60, speedFov: 12, burnerFov: 13, topSpeed: 230, distance: 21, height: 5.6, lag: 5, lookAhead: 34, bank: 0.32, shake: 0.35 },
  contrails: { minG: 1.7, minAltitude: 380, length: 70, width: 0.3 },
  audio: { engineIdle: 62, enginePitch: 210, burnerGain: 0.4, windFrom: 25, windFull: 210, windGain: 0.5 },
};

import { Vector3, Quaternion, Euler } from '../vendor/three.module.min.js';
import { AREAS, ENEMIES, NODES, PLANE } from './data.js';
import { height, course } from './terrain.js';
import { mastery } from './progress.js';
const { sin, cos, max, min, abs, hypot, atan2, PI, exp, floor, sqrt, asin, sign } = Math;
export const clamp = (v, a, b) => max(a, min(b, v)), DT = 1 / 60;
const ease = (r, dt) => 1 - exp(-r * dt);
// [name, worth, key, Stunt school level that unlocks it]. The barrel roll is free; the others use a charge.
export const TRICKS = [['Barrel roll', 0.7, 'E', 0], ['Cobra', 1.3, 'T', 1], ['Loop', 1.5, 'B', 3], ['Kulbit', 1.8, 'G', 5], ['Tumble', 2.1, 'V', 7]];
const REPEAT = { pay: 0.55, recover: 5 };   // the same trick again pays 55%, then 30%...; one step recovers every 5 seconds
export const OUTRUN = 1.25;
export const treeLevels = lv => NODES.reduce((o, d) => (o[d.branch] = (o[d.branch] || 0) + (lv[d.id] || 0), o), {});

export function stats(lv, plane = 'tub', skill = 0) {
  const l = k => lv[k] || 0, P = PLANE[plane], T = treeLevels(lv), k = P.rank * (1 + 0.08 * skill), own = r => P.line === r ? k : 0;
  const F = own('guns'), H = own('dist'), A = own('tricks'), all = 1 + 0.2 * l('ace'), master = r => (1 + 0.008 * T[r]) * all;
  const rk = r => P.line === r ? P.rank : 0, dR = rk('dist'), gR = rk('guns'), tR = rk('tricks'), school = max(l('stunt'), tR >= 2 ? 1 : 0);
  return {
    plane, role: P.line, autopilot: P.line === 'dist', autotrick: P.line === 'tricks',
    catapult: 24 + 2.6 * l('band') + 1.5 * P.rank, sweet: 0.68, sweetW: 0.06 + 0.014 * l('sweet'), pad: TUNING.ramp.pad * (1 + 0.25 * l('pads')) * (dR >= 3 ? 1.5 : 1),
    lift: (1 + 0.055 * l('wings')) * (1 + 0.05 * H) * (dR >= 5 ? 1.08 : 1), drag: 0.945 ** l('slick') * 0.93 ** H * (dR >= 5 ? 0.9 : 1) * 0.985 ** P.rank,
    thrust: TUNING.engine.thrust + 0.6 * l('thrust') + 0.55 * P.rank + 0.25 * H, burner: (TUNING.engine.burnerThrust + 0.18 * l('burner')) * (dR >= 4 ? 1.4 : 1),
    fuel: 4 + 1.8 * l('tank') + 0.7 * P.rank + 1.6 * H + (dR >= 2 ? 4 : 0), thermal: 1 + 0.25 * l('thermal') + 0.12 * H,
    agility: 1 + 0.05 * P.rank + 0.05 * A, dmg: 4.2 * (1 + 0.3 * l('calibre')) * (1 + 0.5 * F), rate: 6 * (1 + 0.16 * l('rate')) * (gR >= 2 ? 1.35 : 1),
    lockRange: 340 + 55 * l('lock') + 55 * F, lockCone: P.line === 'guns' ? 0.38 + 0.035 * l('lock') + 0.04 * F : 0.09 + 0.012 * l('lock'), crit: 0.08 * l('crit') + (gR >= 5 ? 0.15 : 0), blast: l('blast') + (gR >= 4 ? 1 : 0), rockets: l('rockets') + (gR >= 3 ? 1 : 0), twin: gR >= 2, strafe: 0.0022 * l('strafe'),
    tough: 0.1 * 0.75 ** l('armor'), crates: l('crates'), fever: l('fever'),
    fans: (1 + 0.3 * l('fans')) * master('dist') * (1 + 0.22 * H), bounty: (1 + 0.25 * l('bounty')) * master('guns') * (1 + 0.14 * F), stunt: (1 + 0.25 * l('stunt')) * master('tricks') * (1 + 0.3 * A),
    ringR: 15 + 1.6 * l('ringer') + 1.5 * A, ringPay: (1 + 0.3 * l('ringer')) * (1 + 0.14 * A) * all, magnet: 13 + 7 * l('magnet'), coin: (1 + 0.3 * l('coins')) * all,
    tricks: TRICKS.filter(t => school >= t[3]).length, rhythm: 8 / (1 + 0.2 * l('rhythm') + 0.15 * A), pocket: 2 + l('pocket') + (tR >= 3 ? 1 : 0), trickTime: 1.05 - 0.03 * A, hop: 2 + 1.6 * l('hop') + 0.5 * A, encore: 0.12 * l('encore') + (tR >= 5 ? 0.15 : 0), spray: l('spray') + (tR >= 4 ? 1 : 0), swing: 0.35 * l('swing'),
    comboTime: 5 + 0.7 * l('combo'), comboCap: 2 + 0.25 * l('combo'), sponsor: 1 + 0.1 * l('sponsor'), taunt: 0.03 + 0.005 * l('stunt') + 0.008 * A,
  };
}
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Ramp profile. s runs from 0 at the top to length at the lip; the lip is at z = 0.
export function rampHeight(s) {
  const R = TUNING.ramp, L = R.length, kick = 70, d = clamp(s / (L - kick), 0, 1), e = clamp((s - (L - kick)) / kick, 0, 1);
  return R.height + R.drop * (1 - d * d * (3 - 2 * d)) + R.lip * e * e;
}
export function loadGrade(S, power) {
  if (abs(power - S.sweet) <= S.sweetW) return ['perfect', 1.12];
  return power > S.sweet ? ['late', 0.85] : [power > S.sweet - 0.22 ? 'good' : 'soft', 0.55 + 0.45 * power / S.sweet];
}

export class Flight {
  constructor(save, seed = Math.random() * 2 ** 32) {
    this.S = stats(save.lv, save.plane, mastery(save, save.plane)); this.autofire = this.S.role === 'guns' && !!save.autofire; this.stale = TRICKS.map(() => 0); this.ai = save.area; this.area = AREAS[save.area]; this.T = this.area.T; this.rnd = rng(seed);
    const R = TUNING.ramp;
    this.pos = new Vector3(0, rampHeight(0) + 1.9, R.length); this.vel = new Vector3(); this.q = new Quaternion(); this.e = new Euler(0, 0, 0, 'YXZ');
    this.pitch = 0; this.bank = 0; this.head = 0; this.pitchV = 0; this.rollV = 0; this.speed = 0; this.aoa = 0; this.slip = 0; this.g = 1; this.stalled = false; this.buffet = 0; this.authority = 0;
    this.phase = 'load'; this.power = 0; this.loading = false; this.s = 0; this.throttle = 0.15; this.burning = false; this.fuel = this.S.fuel;
    this.surf = { aileron: 0, elevator: 0, rudder: 0, flap: 1, slat: 1, gear: 1, brake: 0 };
    this.t = 0; this.airT = 0; this.events = []; this.targets = []; this.rings = []; this.coins = []; this.thermals = []; this.foe = []; this.shots = []; this.id = 0;
    this.combo = 0; this.comboT = 0; this.charges = 1; this.beat = 0; this.trick = null; this.trickN = 0; this.gunT = 0; this.rocketT = 1; this.lock = null; this.firing = false; this.inv = 0; this.bounces = 3; this.endT = 0;
    this.next = { target: 420, ring: 330, thermal: 900 };
    this.gold = { kills: 0, tricks: 0, rings: 0, coins: 0 };
    this.count = { dist: 0, maxAlt: 0, coins: 0, tricks: 0, lowTricks: 0, rings: 0, kills: 0, thermals: 0, pads: 0, perfect: 0, smooth: 0, topCombo: 0 };
    this.boss = null; this.bossHp = save.bossHp[save.area] ?? this.area.bossHp; this.bossDown = false; this.over = false; this.landing = null;
    this.pads = Array.from({ length: R.rows }, (_, i) => ({ s: 62 + i * 38, lane: floor(this.rnd() * R.lanes) - 1, hit: false }));
    this.place();
  }
  ground(x, z) { return height(x, z, this.T); }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  get dist() { return max(0, -this.pos.z); }
  get alt() { return this.pos.y - this.ground(this.pos.x, this.pos.z); }
  get mult() { return 1 + min(this.S.comboCap - 1, this.combo * 0.1); }
  get live() { return this.phase === 'air'; }
  get earned() { const G = this.gold; return G.kills + G.tricks + G.rings + G.coins; }
  bump() { this.combo++; this.comboT = this.S.comboTime; this.count.topCombo = max(this.count.topCombo, this.combo); }
  place() { this.q.setFromEuler(this.e.set(this.pitch, -this.head, -this.bank)); }

  // input: { load, x: -1..1 steer, y: -1..1 (1 = up / accelerate), fire, boost, brake, trick (edge) }
  step(inp, dt = DT) {
    if (this.over) return; this.t += dt;
    if (this.phase === 'load') this.load(inp, dt);
    else if (this.phase === 'ramp') this.ramp(inp, dt);
    else {
      if (this.phase === 'air') this.fly(inp, dt); else this.roll(inp, dt);
      if (inp.trick !== false && inp.trick != null) this.doTrick(inp.trick);
      this.world(dt); this.guns(inp, dt); this.count.dist = max(this.count.dist, this.dist);
      if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    }
    this.place();
  }
  load(inp, dt) {
    this.throttle = 0.15 + this.power * 0.85;
    const s = 0; this.pitch = atan2(rampHeight(s + 1) - rampHeight(s), 1);
    if (inp.load) { this.loading = true; this.power = min(1, this.power + dt / TUNING.ramp.loadTime); }
    else if (this.loading) {
      if (this.power < 0.06) { this.loading = false; this.power = 0; return; }
      const [grade, k] = loadGrade(this.S, this.power); this.speed = this.S.catapult * k; this.phase = 'ramp'; if (grade === 'perfect') this.count.perfect = 1;
      this.emit('release', { grade });
    }
  }
  ramp(inp, dt) {
    const R = TUNING.ramp, p = this.pos, slope = atan2(rampHeight(this.s + 1) - rampHeight(this.s - 1), 2);
    this.throttle = 1; this.speed += (-TUNING.aero.gravity * sin(slope) + (inp.y > 0 ? R.accel : 0) - (inp.y < 0 || inp.brake ? R.brake : 0) - 0.0009 * this.speed ** 2) * dt; this.speed = max(9, this.speed);
    this.rollV += ((inp.x || 0) * R.steer - this.rollV) * ease(8, dt); p.x += this.rollV * dt;
    const edge = R.width / 2 - 2.5; if (abs(p.x) > edge) { p.x = sign(p.x) * edge; this.speed -= 9 * dt; this.rollV = 0; }
    this.head = atan2(this.rollV, this.speed) * 0.8; this.bank = this.rollV * 0.006; this.s += this.speed * cos(slope) * dt; p.z = R.length - this.s; p.y = rampHeight(this.s) + 1.9; this.pitch = slope;
    this.surf.rudder = inp.x || 0; this.surf.brake = inp.y < 0 ? 1 : 0;
    for (const d of this.pads) if (!d.hit && this.s > d.s) { d.hit = true; if (abs(p.x - d.lane * R.width / R.lanes) < R.width / R.lanes * 0.62) { this.speed += this.S.pad; this.count.pads++; d.on = true; this.emit('pad'); } }
    if (this.s >= R.length) {
      this.phase = 'air'; this.vel.set(this.rollV, this.speed * sin(slope), -this.speed * cos(slope)); this.rollV = 0; this.pitch = slope + 0.04; this.emit('launch', { v: this.speed });
    }
  }

  // Velocity and nose heading are separate. The wing only turns the velocity through lift, which needs airspeed.
  fly(inp, dt) {
    const A = TUNING.aero, C = TUNING.control, S = this.S, p = this.pos, v = this.vel, spd = max(1, v.length()); this.airT += dt; this.speed = spd;
    const path = asin(clamp(v.y / spd, -1, 1)), track = atan2(v.x, -v.z), held = this.trick && this.trick.kind, turn = held ? 0 : clamp(inp.x || 0, -1, 1), pull = held ? 0 : clamp(inp.y || 0, -1, 1);
    const k = A.wing * S.lift * this.area.air, slopeCL = A.maxLift / A.stallAngle;

    // airspeed-dependent authority
    let auth = clamp((spd / C.fullAuthority) ** 1.5, C.minAuthority, 1) * (spd > C.highSpeed ? C.highSpeed / spd : 1); if (this.stalled) auth *= C.stallAuthority; this.authority = auth;
    const level = clamp(A.gravity / (k * spd * spd * max(0.35, cos(this.bank))) / slopeCL, 0, A.stallAngle * 1.25);   // angle of attack that holds the current path

    // roll towards the wanted bank, nose leads the turn
    const wantBank = turn * C.maxBank; this.rollV += (clamp((wantBank - this.bank) * 4, -1, 1) * C.rollRate * auth * S.agility - this.rollV) * ease(C.response, dt); this.bank += this.rollV * dt;
    let wantHead = track + level * sin(this.bank) * 1.4; if (!turn) wantHead -= clamp(track, -0.5, 0.5) * C.homing;
    this.head += (wantHead - this.head) * ease(5 * auth, dt); this.head = clamp(this.head, -C.maxHeading - 0.2, C.maxHeading + 0.2);
    // pitch: player input, or trim that holds the path and lowers the nose when slow
    const best = sqrt(A.gravity / (k * 0.55)); let want = 0;
    if (pull) { const room = clamp((A.stallAngle * 0.92 - this.aoa) / 0.06, 0, 1); want = pull * C.pitchRate * S.agility * auth * (pull > 0 && spd > best * 0.85 ? room : 1); }
    else {
      const powered = this.burning, aim = S.autopilot ? (powered ? clamp((260 - this.alt) * 0.002, -0.08, 0.16) - clamp((best * 0.95 - spd) * 0.012, 0, 0.35) : clamp((spd - best) * 0.012, -0.32, 0.12) - 0.09) : path - clamp((best - spd) * 0.02, 0, 0.3) - (path > 0.12 ? (path - 0.12) * 0.5 : 0);
      want = clamp((aim + level - this.pitch) * 3, -1, 1) * C.pitchRate * auth;
    }
    if (this.stalled) want -= C.stallNoseDrop * clamp(this.pitch - path + 0.5, 0, 1);
    this.pitchV += (want - this.pitchV) * ease(C.response, dt); this.pitch = clamp(this.pitch + this.pitchV * dt, -1.25, 1.2);
    this.place();

    // airflow relative to the airframe
    const f = _f.set(0, 0, -1).applyQuaternion(this.q), up = _u.set(0, 1, 0).applyQuaternion(this.q), right = _r.set(1, 0, 0).applyQuaternion(this.q), vf = v.dot(f), vu = v.dot(up), vr = v.dot(right);
    this.aoa = atan2(-vu, max(1, vf)); this.slip = atan2(vr, max(1, vf));
    const was = this.stalled, over = abs(this.aoa) > A.stallAngle; this.stalled = over || (was && abs(this.aoa) > A.stallAngle * 0.8); if (this.stalled && !was && this.airT > 0.5) this.emit('stall');
    this.buffet += ((this.stalled ? 1 : clamp((abs(this.aoa) - A.stallAngle * 0.8) / (A.stallAngle * 0.2), 0, 0.5)) - this.buffet) * ease(6, dt);
    const CL = this.stalled ? sign(this.aoa) * A.maxLift * A.stallLift : slopeCL * this.aoa, q = k * spd * spd, brake = inp.brake ? 1 : 0;
    const CD = (A.drag * S.drag + A.inducedDrag * CL * CL + (this.stalled ? A.stallDrag : 0) + brake * A.brakeDrag) / S.lift;
    this.g = CL * q / A.gravity;

    // engine
    // the engine only pushes, and only uses fuel, while boost is held
    const powered = this.burning = this.fuel > 0 && !!inp.boost, want2 = powered ? 1 : TUNING.engine.idle; this.throttle += (want2 - this.throttle) * ease(TUNING.engine.spool, dt);
    if (powered) { this.fuel = max(0, this.fuel - dt * TUNING.engine.burnerFuel); if (!this.fuel) this.emit('dry'); }
    const thrust = powered ? S.thrust * this.throttle * S.burner : 0;

    // lift is square to the airflow; its sideways part is boosted for tighter arcade turns
    const lift = _l.crossVectors(right, _d.copy(v).multiplyScalar(1 / spd)).normalize().multiplyScalar(CL * q); lift.x *= A.turnGain; lift.z *= A.turnGain; lift.addScaledVector(_d, -lift.dot(_d));   // the boost must not add energy
    v.addScaledVector(lift, dt); v.addScaledVector(_d, -CD * q * dt); v.addScaledVector(f, thrust * dt); v.addScaledVector(right, -vr * min(1, A.sideGrip * spd * dt)); v.y -= A.gravity * dt;
    if (this.area.sway && this.alt > 20) v.x += this.area.sway * sin(this.airT * 0.9) * sin(this.airT * 0.37 + 1) * dt;
    if (p.y > A.ceiling) v.y -= (p.y - A.ceiling) * 0.1 * dt;
    if (this.trick) { const h = S.hop * this.trick.fresh * 0.9 ** this.trickN / S.trickTime * dt; v.y += h * 0.8; v.addScaledVector(f, h * 0.6); if (this.trick.kind === 1) v.multiplyScalar(1 - 0.05 * dt / S.trickTime); }   // a cobra bleeds a little speed
    p.addScaledVector(v, dt);

    const s = this.surf, m = ease(9, dt); s.aileron += (clamp((wantBank - this.bank) * 1.5, -1, 1) - s.aileron) * m; s.elevator += (clamp(want * 1.4, -1, 1) - s.elevator) * m; s.rudder += (clamp(-this.slip * 6 + turn * 0.3, -1, 1) - s.rudder) * m; s.brake += (brake - s.brake) * m;
    const slow = clamp((58 - spd) / 18, 0, 1), low = this.alt < 45 && v.y < 0 && !powered ? 1 : 0; s.flap += (max(slow, low) - s.flap) * ease(2, dt); s.slat += (clamp((this.aoa - 0.1) / 0.08, slow, 1) - s.slat) * ease(5, dt); s.gear += ((this.airT < 1.2 || low ? 1 : 0) - s.gear) * ease(1.8, dt);

    if (this.inv > 0) this.inv -= dt; if ((this.beat += dt) >= S.rhythm) { this.beat = 0; this.charge(); }
    for (let i = 0; i < this.stale.length; i++) this.stale[i] = max(0, this.stale[i] - dt / REPEAT.recover);
    if (this.trick && (this.trick.t += dt) >= S.trickTime) this.trickDone();
    const h = this.alt; this.count.maxAlt = max(this.count.maxAlt, h); if (h < 2) this.touch();
  }
  normal(x, z) { const e = 3; return _n.set(this.ground(x - e, z) - this.ground(x + e, z), 2 * e, this.ground(x, z - e) - this.ground(x, z + e)).normalize(); }
  // Touching the ground never punishes: bounce while there is speed, then roll out.
  touch() {
    const G = TUNING.ground, p = this.pos, v = this.vel, n = this.normal(p.x, p.z), into = -v.dot(n); p.y = this.ground(p.x, p.z) + 2; if (into <= 0) return;
    const soft = into < 7.5; v.addScaledVector(n, into);
    if (this.trick) this.trick = null;
    if (this.bounces > 0 && v.length() > 30 && !(soft && this.fuel <= 0)) { this.bounces--; v.multiplyScalar(1 - G.scrape * clamp(into / 45, 0.12, 1)); v.addScaledVector(n, max(6, into * G.bounce)); this.pitch = max(this.pitch, asin(clamp(v.y / v.length(), -1, 1))); this.emit('bounce'); return; }
    this.landing = soft ? 'Smooth' : into < 16 ? 'Bumpy' : 'Rough'; this.count.smooth = soft ? 1 : 0; this.phase = 'ground'; this.emit('touch', { how: this.landing });
  }
  roll(inp, dt) {
    const p = this.p2 = this.pos, v = this.vel, G = TUNING.ground, n = this.normal(p.x, p.z), spd = v.length(); this.burning = false; this.throttle *= 1 - ease(2, dt);
    v.addScaledVector(n, -v.dot(n)); const dec = (this.landing === 'Smooth' ? G.roll * 9 : G.belly) + (inp.brake || inp.y < 0 ? 5 : 0); v.multiplyScalar(max(0, 1 - dec * dt / max(1, spd))); v.x += (inp.x || 0) * min(9, spd * 0.2) * dt;
    p.addScaledVector(v, dt); p.y = this.ground(p.x, p.z) + 2; this.speed = spd; this.stalled = false; this.buffet = min(0.4, spd / 200); this.g = 1;
    const m = ease(6, dt); this.pitch += (asin(clamp(v.y / max(1, spd), -1, 1)) - this.pitch) * m; this.bank += (0 - this.bank) * m; this.head += (atan2(v.x, -v.z) - this.head) * m; this.surf.gear = 1; this.surf.flap = 1; this.surf.brake += (1 - this.surf.brake) * m;
    if (spd < 7 && (this.endT += dt) > 0.4) this.finish();
  }
  finish() { this.over = true; }

  charge() { if (this.charges < this.S.pocket) { this.charges++; this.emit('charge'); } }
  // kind: index in TRICKS, or anything else for the freshest one you can do now
  doTrick(kind, free) {
    if (!this.live || this.trick) return false; const open = this.S.tricks;
    if (!Number.isInteger(kind)) { kind = 0; if (free || this.charges > 0) for (let i = 1; i < open; i++) if (this.stale[i] <= this.stale[kind]) kind = i; }
    if (kind >= open) { this.emit('locked', { kind }); return false; }
    if (kind && !free) { if (this.charges < 1) { this.emit('empty'); return false; } this.charges--; }
    const fresh = REPEAT.pay ** this.stale[kind]; this.stale[kind]++; this.trickN++;
    this.trick = { kind, fresh, good: fresh > 0.45, t: 0, dir: this.bank < 0 ? -1 : 1, low: this.alt < 40 }; this.emit('spin'); return true;
  }
  trickDone() {
    const S = this.S, { kind, fresh, good, low } = this.trick, [name, w] = TRICKS[kind], encore = good && this.rnd() < S.encore; this.trick = null; if (good) { this.bump(); this.count.tricks++; if (low) this.count.lowTricks++; }
    const g = Math.round(6.5 * w * fresh * S.stunt * this.area.pay * this.mult * (encore ? 3 : 1) * (low ? 1.5 : 1)); this.gold.tricks += g; this.emit('trick', { name: (encore ? 'Encore! ' : low ? 'Low ' : '') + (low ? name.toLowerCase() : name), gold: g, repeat: !good });
    if (encore) this.charge(); if (S.swing) this.fuel = min(S.fuel, this.fuel + S.swing * fresh * 0.93 ** this.trickN);
    if (S.spray) { for (const e of this.targets) if (e.pos.distanceTo(this.pos) < 90 + 20 * S.spray) this.hit(e, S.dmg * 2 * S.spray * fresh); this.emit('spray'); }
    if (this.boss && !this.bossDown) this.hit(this.boss, this.boss.max * S.taunt * fresh * (kind ? 1 : 0.5), true);
  }
  // A hit costs speed, never the flight.
  hurt() { if (this.inv > 0 || this.trick?.good || !this.live) return; this.inv = 1.2; this.vel.multiplyScalar(1 - this.S.tough); this.emit('hurt'); }

  world(dt) {
    const p = this.pos, v = this.vel, R = this.rnd, S = this.S, sees = this.dist + 1050;
    const spot = (d, spread, rise) => { const t = (d - this.dist) / max(35, -v.z), z = -d, x = clamp(p.x + v.x * t * 0.35, course(z) - 260, course(z) + 260) + (R() - 0.5) * spread, g = this.ground(x, z); return new Vector3(x, clamp(p.y + clamp(v.y, -9, 9) * min(t, 7) * 0.7 + (R() - 0.5) * rise, g + 28, 880), z); };
    if (this.live) {
      while (sees > this.next.target) {
        const mix = { ...this.area.mix }; mix.crate += S.crates; let r = R() * Object.values(mix).reduce((a, b) => a + b), type; for (type in mix) if ((r -= mix[type]) <= 0) break;
        const at = spot(this.next.target, 210, 90), many = type === 'balloon' ? 1 + floor(R() * 3) : 1;
        for (let i = 0; i < many; i++) { const d = ENEMIES[type], q = at.clone(); q.x += i * 24; q.y += (i % 2) * 14; if (type === 'sam') q.y = this.ground(q.x, q.z) + 3; this.targets.push({ id: ++this.id, type, pos: q, y0: q.y, vel: new Vector3(0, 0, type === 'jet' ? 14 : type === 'drone' ? -12 : 0), hp: d.hp * this.area.hp, max: d.hp * this.area.hp, r: d.r, t: R() * 6, cd: 1 + R() * 2, flash: 0 }); }
        this.next.target += (this.boss && !this.bossDown ? 420 : 120) + R() * 120;
      }
      while (sees > this.next.ring) {
        const at = spot(this.next.ring, 90, 44); this.rings.push({ id: ++this.id, pos: at, r: S.ringR, state: 0 });
        const from = p.clone().lerp(at, 0.55); for (let i = 0; i < 6; i++) { const c = at.clone(); c.z += (i + 1) * 17; c.y = max(this.ground(c.x, c.z) + 8, c.y - (i + 1) * 0.6); this.coins.push({ id: ++this.id, pos: c }); } void from;
        this.next.ring += 330 + R() * 170;
      }
      while (sees > this.next.thermal) { const at = spot(this.next.thermal, 200, 0); at.y = this.ground(at.x, at.z); this.thermals.push({ id: ++this.id, pos: at, r: 42 + 5 * S.thermal, used: false }); this.next.thermal += (1000 + R() * 700) / S.thermal / this.area.rise; }
      if (!this.boss && this.dist > this.area.bossAt) { this.boss = { boss: true, id: ++this.id, type: 'boss', pos: p.clone().add(_d.set(0, 30, -520)), vel: new Vector3(), hp: this.bossHp, max: this.area.bossHp, r: 34, t: 0, cd: 3, flash: 0 }; this.targets.push(this.boss); this.emit('boss'); }
      if (this.boss && !this.bossDown && this.dist > this.area.bossAt * OUTRUN) { this.emit('outrun'); this.kill(this.boss); }
    }
    for (const e of this.targets) {
      e.t += dt; e.flash = max(0, e.flash - dt);
      if (e.boss) { const want = _d.set(p.x + 70 * sin(e.t * 0.35), max(this.ground(e.pos.x, e.pos.z) + 60, p.y + 26 * sin(e.t * 0.5) + 8), p.z - 270); if (this.live) { e.pos.addScaledVector(v, dt); e.pos.lerp(want, ease(0.9, dt)); } else e.pos.z -= 90 * dt; }
      else { e.pos.addScaledVector(e.vel, dt); if (e.type !== 'sam') e.pos.y = e.y0 + sin(e.t * (e.type === 'drone' ? 1.6 : 0.8)) * (e.type === 'drone' ? 9 : 3); }
      const d = e.pos.distanceTo(p), fire = e.boss ? 1.9 : ENEMIES[e.type].fire;
      if (fire && this.live && (e.cd -= dt) <= 0 && d < 420 && e.pos.z < p.z - 60) { e.cd = fire; const aim = p.clone().sub(e.pos).normalize(); for (let i = 0; i < (e.boss ? 3 : 1); i++) this.foe.push({ id: ++this.id, pos: e.pos.clone(), vel: aim.clone().add(_n.set((i - (e.boss ? 1 : 0)) * 0.1, 0, 0)).multiplyScalar(85).add(v), t: 5 }); this.emit('foeShot'); }
      if (!e.boss && e.hp > 0 && d < e.r + 4 && this.live) { if (e.type === 'jet' || e.type === 'drone') this.hurt(); this.kill(e); }
    }
    for (const b of this.foe) { b.pos.addScaledVector(b.vel, dt); b.t -= dt; if (b.pos.distanceTo(p) < 4.5) { b.t = 0; this.hurt(); } }
    for (const r of this.rings) if (!r.state && p.z < r.pos.z) {
      r.state = hypot(p.x - r.pos.x, p.y - r.pos.y) < r.r + 2 ? 1 : -1;
      if (r.state > 0) { this.count.rings++; this.bump(); this.charge(); const g = Math.round(5 * S.ringPay * this.area.pay * this.mult); this.gold.rings += g; v.multiplyScalar(1 + 2.2 * 0.94 ** this.count.rings / max(30, v.length())); if (this.area.sway && this.fuel < S.fuel) this.fuel = min(S.fuel, this.fuel + 0.9 * 0.7 ** this.count.rings); this.emit('ring', { gold: g }); if (S.autotrick) this.doTrick('next', true); }
    }
    for (const c of this.coins) { const d = c.pos.distanceTo(p); if (d < S.magnet * 2.2) { c.pos.lerp(p, ease(d < S.magnet ? 14 : 3, dt)); c.pos.addScaledVector(v, dt * 0.8); } if (d < 7) { c.got = true; this.count.coins++; this.gold.coins += max(1, Math.round(1.1 * S.coin * this.area.pay)); this.emit('coin'); } }
    for (const h of this.thermals) if (this.live && hypot(h.pos.x - p.x, h.pos.z - p.z) < h.r && p.y - h.pos.y < 520) { v.y += 11 * S.thermal * 0.8 ** this.count.thermals * dt; if (!h.used) { h.used = true; this.count.thermals++; this.emit('thermal'); } }
    const back = p.z + 60, keep = a => a.filter(o => o.pos.z < back);
    this.targets = this.targets.filter(e => e.hp > 0 && (e.boss || e.pos.z < back)); this.foe = this.foe.filter(b => b.t > 0 && b.pos.z < back); this.rings = keep(this.rings); this.coins = keep(this.coins).filter(c => !c.got); this.thermals = this.thermals.filter(h => h.pos.z < back + 80);
  }
  // Guns lock the best target near the nose. No aiming needed beyond pointing the plane.
  guns(inp, dt) {
    const S = this.S, p = this.pos; this.gunT -= dt; this.rocketT -= dt;
    for (const s of this.shots) { s.t -= dt; if (s.t <= 0) { if (s.e && s.e.hp > 0) this.hit(s.e, s.dmg); } } this.shots = this.shots.filter(s => s.t > 0);
    if (!this.live) { this.lock = null; this.firing = false; return; }
    const f = _f.set(sin(this.head) * cos(this.pitch), sin(this.pitch), -cos(this.head) * cos(this.pitch)); let best = null, score = 1e9;
    for (const e of this.targets) { const d = e.pos.distanceTo(p); if (e.hp <= 0 || d > S.lockRange * (e.boss ? 2 : 1)) continue; const off = Math.acos(clamp(_d.copy(e.pos).sub(p).dot(f) / d, -1, 1)); if (off > S.lockCone + e.r / d) continue; const sc = off * 500 + d * 0.6 - (e === this.lock ? 40 : 0) + (e.boss ? 60 : 0); if (sc < score) { score = sc; best = e; } }
    if (best && best !== this.lock) this.emit('lock'); this.lock = best; this.firing = !!inp.fire || (this.autofire && !!best);
    if (!this.firing) return;
    if (this.gunT <= 0) { this.gunT = 1 / S.rate; const to = best ? best.pos.clone() : p.clone().addScaledVector(f, S.lockRange), d = to.distanceTo(p); this.shots.push({ e: best, t: d / 1100, dmg: S.dmg }); this.emit('shot', { to, d }); }
    if (S.rockets && best && this.rocketT <= 0) { this.rocketT = 3 - 0.35 * S.rockets; const d = best.pos.distanceTo(p); this.shots.push({ e: best, t: d / 380, dmg: S.dmg * 6, rocket: true }); this.emit('missile', { e: best, t: d / 380 }); }
  }
  hit(e, n, plain) {
    if (e.hp <= 0) return; if (!plain) n *= 1 + this.S.strafe * this.speed; const crit = !plain && this.rnd() < this.S.crit; if (crit) n *= 3;
    e.hp -= n; e.flash = 0.06; if (e.boss) this.bossHp = max(0, e.hp); this.emit('hit', { pos: e.pos, crit });
    if (this.S.blast && !plain) for (const o of this.targets) if (o !== e && !o.boss && o.hp > 0 && o.pos.distanceTo(e.pos) < 34) { o.hp -= n * 0.14 * this.S.blast; if (o.hp <= 0) this.kill(o); }
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    if (e.dead) return; e.dead = true; e.hp = 0; this.bump(); this.count.kills++; this.count['k_' + e.type] = (this.count['k_' + e.type] || 0) + 1;
    let g = (e.boss ? 220 : ENEMIES[e.type].gold) * this.area.pay * this.S.bounty * this.mult; if (this.S.fever && this.mult >= this.S.comboCap) g *= 1.5 + 0.5 * this.S.fever; g = Math.round(g); this.gold.kills += g;
    if (e.boss) { this.bossDown = true; this.bossHp = 0; } this.emit('kill', { pos: e.pos.clone(), kind: e.type, gold: g });
  }
  result() {
    const S = this.S, c = this.count, A = this.area.pay, r = Math.round, land = { Smooth: 3, Bumpy: 1.5, Rough: 0.7 }[this.landing] || 0;
    const lines = [['Distance, ' + floor(c.dist).toLocaleString('en-US') + ' m', r(c.dist * 0.06 * A * S.fans)], ['Shot down, ' + c.kills, this.gold.kills], ['Tricks, ' + c.tricks, this.gold.tricks], ['Rings, ' + c.rings, this.gold.rings], ['Coins, ' + c.coins, this.gold.coins], [(this.landing || '') + ' landing', r((5 + c.dist * 0.001) * land * A * S.fans)], ['Appearance fee', r(12 * A)]];
    if (S.sponsor > 1) lines.push(['Sponsors', r(lines.reduce((a, l) => a + l[1], 0) * (S.sponsor - 1))]);
    return { area: this.ai, lines: lines.filter(l => l[1] > 0), count: c, bossDown: this.bossDown, bossHp: this.boss ? this.bossHp : null };
  }
}
// What a plane can do with your current upgrades, for comparing planes. Range is a perfect launch, then boost until empty and glide, over flat ground.
const ranges = new Map();
export function figures(save, id) {
  const m = mastery(save, id), S = stats(save.lv, id, m), key = JSON.stringify([id, m, save.area, save.lv]);
  if (!ranges.has(key)) {
    const f = new Flight({ ...save, plane: id }, 1); f.world = f.guns = () => {}; f.ground = () => 0; f.pads = []; f.bounces = 0; let n = 0;
    while (f.phase !== 'ground' && n++ < 20000) f.step({ load: f.power < f.S.sweet, y: f.phase === 'ramp' ? 1 : 0, boost: true }, 1 / 40);
    if (ranges.size > 60) ranges.clear(); ranges.set(key, f.dist);
  }
  return { range: ranges.get(key), damage: S.dmg * S.rate * (1 + 2 * S.crit), aim: S.lockCone * 360 / PI, trick: S.stunt, ring: S.ringR * 2 };
}
const _f = new Vector3(), _u = new Vector3(), _r = new Vector3(), _d = new Vector3(), _l = new Vector3(), _n = new Vector3();
