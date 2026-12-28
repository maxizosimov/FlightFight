// The flight simulation. Metres and seconds, y up. No DOM, so tests and the balance bot can run it.
// The player sets the launch, then the craft flies itself while the player aims the gun and spends trick charges.
import { AREAS, ENEMIES, WEAPONS, NODES, PLANE } from './data.js';
import { mastery } from './progress.js';
const { sin, cos, max, min, abs, hypot, atan2, PI, exp, floor, sqrt } = Math;
export const clamp = (v, a, b) => max(a, min(b, v));
export const wrap = a => atan2(sin(a), cos(a));
export const G = 12, DT = 1 / 60, CHARGE_TIME = 1.25;
export const OUTRUN = 1.5;   // pass this multiple of the boss distance to win by outrunning it
export const TRICKS = [['Loop', 1], ['Barrel roll', 1.15], ['Front flip', 1.3], ['Corkscrew', 1.5]];

export const treeLevels = lv => NODES.reduce((o, d) => (o[d.branch] = (o[d.branch] || 0) + (lv[d.id] || 0), o), {});
export function stats(lv, weapon = 'pea', plane = 'tub', skill = 0) {
  const P = PLANE[plane], k = P.rank * (1 + 0.08 * skill), F = P.line === 'guns' ? k : 0, H = P.line === 'dist' ? k : 0, A = P.line === 'tricks' ? k : 0;   // plane bonuses
  const l = k => lv[k] || 0, w = WEAPONS[weapon], T = treeLevels(lv), master = k => (1 + 0.015 * T[k]) * (1 + 0.2 * l('ace'));
  const mass = 1 + 0.22 * l('engine') + 0.012 * l('thrust') + 0.025 * l('tank') + 0.05 * l('armor') + 0.05 * l('jet') + 0.02 * l('wings') - 0.08 * l('feather');
  const push = 25 + 2.4 * l('band') + 7 * l('rato') + 1.6 * P.rank;
  const built = P.rank > 1 ? 3 + 1.6 * P.rank : 0, motor = l('engine') || built;   // planes from rank 2 bring their own engine
  return {
    plane, bombs: H, mass, v0: push / sqrt(mass), height: 7 + 6 * l('tower'),
    // the heavier the craft, the later the perfect moment
    sweet: clamp(0.58 + 0.36 * (mass - 1), 0.5, 0.86), sweetW: 0.05 + 0.013 * l('sweet'), snap: 1.1 + 0.05 * l('sweet'),
    scope: 0.25 + 0.14 * l('scope'),
    wing: (0.0065 + 0.0034 * l('wings')) * (1 + 0.08 * H) / mass,
    drag: 0.0052 * 0.91 ** l('slick') * 0.9 ** l('fusion') * 0.96 ** H / mass,
    glide: 0.19 - 0.007 * l('wings'), bounces: 1 + l('belly'), roll: 11 / (1 + 0.4 * l('belly')),
    tough: 0.13 * 0.74 ** l('armor'), shield: l('shield') ? 13 - 3 * l('shield') : 0,
    thrust: motor ? (built + 11 * l('engine') + 1.2 * l('thrust') + 2.5 * l('jet') + 2.5 * l('fusion')) / mass : 0,
    fuel: motor ? 3 + 1.1 * H + 1.1 * l('tank') + 4 * l('fusion') : 0, scrap: 0.15 * l('scrap'), nitro: l('nitro'),
    weapon, gun: w, dmg: w.dmg * (1 + 0.35 * l('calibre')) * (1 + 0.25 * max(0, l(weapon) - 1)) * (1 + 0.24 * F), strafe: 0.006 * l('strafe'),
    base: 4 * (1 + 0.35 * l('calibre')) * (1 + 0.24 * F), rate: w.rate * (1 + 0.16 * l('rate')) * (1 + 0.05 * F), crit: 0.08 * l('crit'), rockets: l('rockets'), wingman: l('wingman'),
    fans: (1 + 0.3 * l('fans')) * (1 + 0.16 * H) * master('dist'), bounty: (1 + 0.25 * l('bounty')) * (1 + 0.1 * F) * master('guns'), stunt: (1 + 0.25 * l('stunt')) * (1 + 0.18 * A) * master('tricks'),
    coin: (1 + 0.3 * l('coins')) * (1 + 0.2 * l('ace')), magnet: 4 + 3.5 * l('magnet'),
    tricks: 1 + floor(l('stunt') / 2), rhythm: 7 / (1 + 0.22 * l('rhythm') + 0.12 * A), pocket: 2 + l('pocket'), hop: 6 + 2.2 * l('hop') + 0.8 * A, trickTime: 0.85 - 0.09 * l('quick'),
    saw: l('saw'), encore: 0.12 * l('encore'), spray: l('spray'), swing: 2.2 * l('swing'), hypeAt: 4 - l('hype'), taunt: 0.02 + 0.004 * l('stunt') + 0.006 * l('saw') + 0.01 * l('encore'),
    comboTime: 4 + 0.6 * l('combo'), comboCap: 2 + 0.4 * l('combo'), crates: l('crates'), sponsor: 1 + 0.1 * l('sponsor'), fever: l('fever'),
    bull: (1 + 0.5 * l('bull')) * (1 + 0.2 * l('ace')), ringR: 7 + 1.2 * l('bull'),
  };
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// Launch speed for a power-meter reading (0..1). Letting go too late slips the band.
export function launch(S, power) {
  if (abs(power - S.sweet) <= S.sweetW) return { v: S.v0 * S.snap, grade: 'perfect' };
  if (power > S.sweet) return { v: S.v0 * 0.82, grade: 'late' };
  return { v: S.v0 * (0.45 + 0.55 * power / S.sweet), grade: power > S.sweet - 0.2 ? 'good' : 'soft' };
}
// One step of unpowered or powered flight. Shared by the real flight and the aiming preview.
export function advance(p, S, dt) {
  const v = hypot(p.vx, p.vy) || 0.01, c = p.vx / v, s = p.vy / v, ang = atan2(p.vy, p.vx);
  p.thrusting = p.fuel > 0 && (p.vy < 1 || p.lit); if (p.thrusting) p.lit = true;
  if (p.thrusting) p.fuel = max(0, p.fuel - dt);
  const trim = p.thrusting ? 0.07 : -S.glide;
  const cap = G * max(0.2, c) * (ang < trim ? 1 + clamp((trim - ang) * 3, 0, 1.2) : 0.5);
  const lift = min(S.wing * v * v, cap), push = -S.drag * (0.3 + 0.7 * exp(-p.y / 65)) * v * v;   // thin air drags less
  const T = p.thrusting ? S.thrust : 0, ta = max(ang, 0.45);                          // the engine always pulls a little upward
  const thin = p.y > 220 ? (p.y - 220) * 0.6 : 0;
  p.vx += (c * push - s * lift + cos(ta) * T) * dt; p.vy += (s * push + c * lift - G - thin + sin(ta) * T) * dt;
  p.x += p.vx * dt; p.y += p.vy * dt;
}
export function predict(S, angle, v, dt = 1 / 30, limit = 60) {
  const p = { x: 0, y: S.height, vx: cos(angle) * v, vy: sin(angle) * v, fuel: S.fuel }, out = [[p.x, p.y]];
  for (let t = 0; t < limit && p.y > 0.5; t += dt) { advance(p, S, dt); out.push([p.x, p.y]); }
  return out;
}
export const MIN_A = 0.05, MAX_A = 1.3;

export class Flight {
  constructor(save, seed = Math.random() * 2 ** 32) {
    this.S = stats(save.lv, save.weapon, save.plane, mastery(save, save.plane)); const S = this.S;
    this.ai = save.area; this.area = AREAS[save.area]; this.rnd = rng(seed);
    this.p = { x: 0, y: S.height, vx: 0, vy: 0, a: 0.6, fuel: S.fuel, nitro: S.nitro, boost: 0, inv: 0, shield: S.shield > 0, shieldT: 0, bounces: S.bounces };
    this.phase = 'aim'; this.angle = 0.6; this.power = 0; this.charging = false; this.grade = null; this.aim = 0.3;
    this.t = 0; this.enemies = []; this.shots = []; this.foe = []; this.picks = []; this.events = [];
    this.nextSpawn = 45; this.nextCoins = 30; this.gunT = 0; this.rocketT = 1; this.wingT = 0; this.bombT = 1.5; this.bombs = [];
    this.combo = 0; this.comboT = 0; this.charges = S.pocket - 1; this.beatT = 0; this.scrapped = 0; this.hype = 0; this.trickT = 0; this.trickN = 0; this.trickKind = 0;
    this.gold = { kills: 0, coins: 0, tricks: 0, ring: 0 };
    this.count = { dist: 0, maxAlt: 0, coins: 0, tricks: 0, ring: 0, topCombo: 0, smooth: 0, air: 0, kills: 0 };
    this.boss = null; this.bossHp = save.bossHp[save.area] ?? this.area.bossHp; this.bossDown = false; this.over = false; this.id = 0; this.view = 130; this.landing = null;
    // The target ring sits on a path this craft can really fly, so it is always reachable.
    const arc = predict(S, 0.35 + this.rnd() * 0.65, S.v0 * (0.88 + this.rnd() * 0.12)), at = arc[floor(arc.length * (0.42 + this.rnd() * 0.33))];
    this.ring = { x: at[0], y: max(at[1], 6), r: S.ringR, state: 0 };
  }
  ground(x) {
    if (x < 8) return 0;
    const k = clamp((x - 25) / 120, 0, 1);
    return k * this.area.ground * (1 + 0.6 * sin(x / 47) + 0.4 * sin(x / 19 + 2)) * 0.7;
  }
  slope(x) { return atan2(this.ground(x + 0.4) - this.ground(x - 0.4), 0.8); }
  emit(type, o = {}) { this.events.push({ type, ...o }); }
  get mult() { return 1 + min(this.S.comboCap - 1, this.combo * 0.1); }
  get live() { return this.phase === 'air'; }
  bump() { this.combo++; this.comboT = this.S.comboTime; this.count.topCombo = max(this.count.topCombo, this.combo); }

  // input: { angle, charge, aim, fire, trick (edge) }
  step(inp, dt = DT) {
    if (this.over) return;
    this.t += dt;
    if (this.phase === 'aim') return this.aiming(inp, dt);
    if (this.phase === 'air') this.fly(dt); else this.roll(dt);
    if (inp.trick) this.trick();
    this.world(dt);
    if (this.live) this.weapons(inp, dt);
    this.bullets(dt); this.bombing(dt);
    if (this.comboT > 0 && (this.comboT -= dt) <= 0) this.combo = 0;
    this.count.dist = max(this.count.dist, this.p.x);
  }
  aiming(inp, dt) {
    if (inp.angle != null) this.angle = clamp(inp.angle, MIN_A, MAX_A);
    this.p.a = this.angle;
    if (inp.charge) { this.charging = true; this.power = min(1, this.power + dt / CHARGE_TIME); }
    else if (this.charging) {
      if (this.power < 0.06) { this.charging = false; this.power = 0; return; }   // a stray tap does not launch
      const { v, grade } = launch(this.S, this.power);
      this.grade = grade; this.phase = 'air'; this.p.vx = cos(this.angle) * v; this.p.vy = sin(this.angle) * v;
      this.emit('launch', { v, grade });
    }
  }
  fly(dt) {
    const p = this.p, S = this.S;
    const wasLit = p.lit, hadFuel = p.fuel > 0;
    advance(p, S, dt);
    if (p.lit && !wasLit) this.emit('engine');
    if (hadFuel && !p.fuel) this.emit('dry');
    if (p.boost > 0) { p.boost -= dt; const v = hypot(p.vx, p.vy) || 1; p.vx += (14 + p.vx / v * 10) * dt; p.vy += 26 * dt; }
    if (this.trickT > 0) {
      this.trickT -= dt; const tired = 0.86 ** (this.trickN - 1) / S.trickTime * dt; p.vy += S.hop * tired; p.vx += S.swing * tired;   // a hop that fades with every trick
      if (this.trickT <= 0) this.trickDone();
    }
    p.a += wrap(atan2(p.vy, p.vx) - p.a) * min(1, 7 * dt);
    if ((this.beatT += dt) >= S.rhythm) { this.beatT = 0; this.addCharge(); }
    if (p.inv > 0) p.inv -= dt;
    if (S.shield && !p.shield && (p.shieldT -= dt) <= 0) { p.shield = true; this.emit('shield'); }
    const h = p.y - this.ground(p.x);
    this.count.air += dt; this.count.maxAlt = max(this.count.maxAlt, h);
    if (p.nitro > 0 && p.boost <= 0 && p.vy < 0 && h < 5) { p.nitro--; p.boost = 1; p.vy = max(p.vy, 0) + 5; this.emit('nitro'); }
    if (h <= 0.9 && p.vy < 0) this.touch();
    const g = this.ring;
    if (!g.state && p.x > g.x) {
      g.state = abs(p.y - g.y) < g.r ? 1 : -1;
      if (g.state > 0) {
        this.bump(); this.count.ring = 1; this.addCharge();
        const pay = Math.round((12 + g.x * 0.05) * this.area.pay * S.bull); this.gold.ring += pay;
        p.vx *= 1.12; p.vy = p.vy * 1.12 + 4; this.emit('ring', { gold: pay });
      } else this.emit('ringMiss');
    }
  }
  touch() {
    const p = this.p, S = this.S, a = this.slope(p.x), c = cos(a), s = sin(a);
    const along = p.vx * c + p.vy * s, into = p.vx * s - p.vy * c;
    p.y = this.ground(p.x) + 0.9; this.trickT = 0;
    if (p.bounces > 0 && along > 9 && into > 1.5) {
      p.bounces--; const up = min(17, into * 0.62 + 2.5), f = along * 0.88;
      p.vx = f * c - up * s; p.vy = f * s + up * c; this.emit('bounce'); return;
    }
    const steep = into / (along + 0.1);
    this.landing = steep < 0.32 ? 'Smooth' : steep < 0.7 ? 'Bumpy' : 'Belly flop';
    this.count.smooth = steep < 0.32 ? 1 : 0;
    this.speed = max(0, along); this.phase = 'ground'; this.emit('touch', { how: this.landing });
  }
  roll(dt) {
    const p = this.p, a = this.slope(p.x);
    this.speed = max(0, this.speed - (this.S.roll + G * sin(a) * 0.3) * dt);
    p.vx = this.speed * cos(a); p.vy = this.speed * sin(a); p.x += p.vx * dt; p.y = this.ground(p.x) + 0.9;
    p.a += wrap(a - p.a) * min(1, 8 * dt);
    if (this.speed < 1 && (this.endT = (this.endT || 0) + dt) > 0.5) this.over = true;
  }
  addCharge() { if (this.charges < this.S.pocket) { this.charges++; this.emit('charge'); } }
  trick() {
    if (!this.live || this.charges < 1 || this.trickT > 0) return false;
    this.charges--; this.trickT = this.S.trickTime; this.trickKind = this.trickN++ % min(TRICKS.length, this.S.tricks); this.emit('spin'); return true;
  }
  trickDone() {
    const [name, k] = TRICKS[this.trickKind], S = this.S, p = this.p, encore = this.rnd() < S.encore; this.trickT = 0; this.bump(); this.count.tricks++;
    const g = Math.round(6 * k * S.stunt * this.area.pay * this.mult * (encore ? 3 : 1));
    this.gold.tricks += g; this.emit('trick', { name: encore ? 'Encore! ' + name : name, gold: g });
    if (encore) this.addCharge();
    if (S.saw) { for (const e of this.enemies) if (!e.boss && hypot(e.x - p.x, e.y - p.y) < 12 + 2.5 * S.saw) this.damage(e, 9 * S.saw * this.area.hp); this.emit('saw', { r: 12 + 2.5 * S.saw }); }
    if (S.spray) for (let i = 0; i < 6 + 2 * S.spray; i++) this.shoot(i / (6 + 2 * S.spray) * 2 * PI, 80, S.base * (1 + 0.5 * S.spray), 0.8, { kind: 'pea' });
    if (this.boss && !this.bossDown) this.damage(this.boss, this.boss.max * S.taunt);   // bosses hate being upstaged
  }
  // Being hit never ends a flight. It costs some speed.
  hurt() {
    const p = this.p; if (p.inv > 0 || !this.live) return;
    p.inv = 1;
    if (p.shield) { p.shield = false; p.shieldT = this.S.shield; this.emit('block'); return; }
    p.vx *= 1 - this.S.tough; p.vy *= 1 - this.S.tough; this.emit('hurt');
  }

  spawn(type, x, y, extra) {
    const d = ENEMIES[type], hp = d.hp * this.area.hp;
    const e = { id: ++this.id, type, x, y, y0: y, vx: 0, hp, max: hp, r: d.r, t: this.rnd() * 6, cd: 1 + this.rnd() * 1.5, flash: 0, ...extra };
    this.enemies.push(e); return e;
  }
  world(dt) {
    const p = this.p, R = this.rnd, ahead = p.x + this.view, S = this.S;
    while (ahead > this.nextSpawn) {
      const x = this.nextSpawn, g = this.ground(x), mix = { ...this.area.mix }; mix.crate += S.crates;
      let roll = R() * Object.values(mix).reduce((a, b) => a + b), type;
      for (type in mix) if ((roll -= mix[type]) <= 0) break;
      const y = clamp(p.y + clamp(p.vy, -15, 15) + (R() - 0.5) * 50, g + 7, 225);
      if (!this.boss || this.bossDown || R() < 0.35) {
        if (type === 'flak') this.spawn('flak', x, g + 1.6);
        else if (type === 'balloon') { const n = 1 + floor(R() * 3); for (let i = 0; i < n; i++) this.spawn('balloon', x + i * 6, y + (i % 2) * 5); }
        else this.spawn(type, x, y, type === 'fighter' ? { vx: -8 } : type === 'drone' ? { vx: -4 } : {});
      }
      this.nextSpawn += (17 + R() * 22) / this.area.density * (1 + hypot(p.vx, p.vy) / 90);
    }
    while (ahead > this.nextCoins) {
      const x = this.nextCoins, y = clamp(p.y + clamp(p.vy, -15, 15) + (R() - 0.5) * 34, this.ground(x) + 4, 225), arc = (R() - 0.5) * 10;
      for (let i = 0; i < 6; i++) this.picks.push({ kind: 'coin', x: x + i * 3.2, y: y + sin(i / 5 * PI) * arc });
      this.nextCoins += 40 + R() * 50;
    }
    if (!this.boss && p.x > this.area.bossAt && this.live) {
      this.boss = { boss: true, type: 'boss', x: p.x + 95, y: p.y + 10, vx: 0, hp: this.bossHp, max: this.area.bossHp, r: 7, t: 0, cd: 2.5, flash: 0 };
      this.enemies.push(this.boss); this.emit('boss');
    }
    if (this.boss && !this.bossDown && this.live && p.x > this.area.bossAt * OUTRUN) { this.emit('outrun'); this.kill(this.boss); }
    for (const e of this.enemies) {
      e.t += dt; if (e.flash > 0) e.flash -= dt;
      if (e.boss) {
        const tx = p.x + 42 + 9 * sin(e.t * 0.7), ty = max(this.ground(e.x) + 12, p.y + 15 * sin(e.t * 0.9));
        if (this.live) { e.x += p.vx * dt + (tx - e.x) * min(1, 1.6 * dt); e.y += (ty - e.y) * min(1, 1.1 * dt); } else e.x += 40 * dt;
      } else {
        if (e.type === 'balloon') e.y = e.y0 + sin(e.t) * 1.2;
        if (e.type === 'drone' || e.type === 'mine') e.y = e.y0 + sin(e.t * 1.7) * (e.type === 'drone' ? 5 : 2);
        if (e.type === 'fighter' && e.x > p.x) e.y = max(this.ground(e.x) + 4, e.y + clamp((p.y - e.y) * 0.5, -9, 9) * dt);
        e.x += e.vx * dt;
      }
      const dx = p.x - e.x, dy = p.y - e.y, d = hypot(dx, dy);
      if ((e.cd -= dt) <= 0 && (ENEMIES[e.type]?.fire || e.boss) && this.live && d < 85 && (e.boss || dx < -8)) {
        e.cd = e.boss ? 1.8 : ENEMIES[e.type].fire;
        // shots carry the player's own motion, so they read clearly and can be shot down at any speed
        const aim = atan2(dy, dx), n = e.boss ? 3 : 1;
        for (let i = 0; i < n; i++) { const a = aim + (i - (n - 1) / 2) * 0.3; this.foe.push({ x: e.x, y: e.y, vx: cos(a) * 24 + p.vx, vy: sin(a) * 24 + p.vy * 0.7, t: 4 }); }
        this.emit('foeShot');
      }
      if (e.hp > 0 && d < e.r + 1.5 && this.live && !e.boss) { if (e.type !== 'balloon' && e.type !== 'crate') this.hurt(); this.kill(e); }
    }
    for (const b of this.foe) { b.x += b.vx * dt; b.y += b.vy * dt; b.t -= dt; if (hypot(b.x - p.x, b.y - p.y) < 1.8) { b.t = 0; this.hurt(); } }
    for (const c of this.picks) {
      const dx = p.x - c.x, dy = p.y - c.y, d = hypot(dx, dy);
      if (d < S.magnet) { const s = min(1, 9 * dt); c.x += dx * s + p.vx * dt * 0.8; c.y += dy * s + p.vy * dt * 0.8; }
      if (d < 2.8) { c.got = true; this.count.coins++; this.gold.coins += max(1, Math.round(1.2 * S.coin * this.area.pay)); this.emit('coin', { x: c.x, y: c.y }); }
    }
    const back = p.x - 60;
    this.enemies = this.enemies.filter(e => e.hp > 0 && (e.x > back || e.boss));
    this.foe = this.foe.filter(b => b.t > 0 && b.y > this.ground(b.x));
    this.picks = this.picks.filter(c => !c.got && c.x > back);
  }
  kill(e) {
    if (e.dead) return;
    e.dead = true; e.hp = 0; this.bump(); this.count.kills++;
    const key = 'k_' + e.type; this.count[key] = (this.count[key] || 0) + 1;
    let g = (e.boss ? 200 : ENEMIES[e.type].gold) * this.area.pay * this.S.bounty * this.mult;
    if (this.S.fever && this.mult >= this.S.comboCap) g *= 1.5 + 0.5 * this.S.fever;
    g = Math.round(g); this.gold.kills += g;
    if (this.S.scrap && this.scrapped < this.S.fuel * 0.6) { this.scrapped += this.S.scrap; this.p.fuel = min(this.S.fuel, this.p.fuel + this.S.scrap); }
    if (++this.hype >= this.S.hypeAt) { this.hype = 0; this.addCharge(); }
    if (e.boss) { this.bossDown = true; this.bossHp = 0; }
    this.emit('kill', { x: e.x, y: e.y, kind: e.type, gold: g, r: e.r });
  }
  damage(e, n, x = e.x, y = e.y) {
    if (e.hp <= 0) return;
    n *= 1 + this.S.strafe * hypot(this.p.vx, this.p.vy);
    const crit = this.rnd() < this.S.crit; if (crit) n *= 3;
    e.hp -= n; e.flash = 0.035;
    if (e.boss) this.bossHp = max(0, e.hp);
    this.emit('hit', { x, y, n, crit });
    if (e.hp <= 0) this.kill(e);
  }
  target(range, cone = PI, dir = 0) {
    const p = this.p; let best = null, bd = range;
    for (const e of this.enemies) {
      const dx = e.x - p.x, dy = e.y - p.y, d = hypot(dx, dy);
      if (e.hp > 0 && d < bd && (cone >= PI || abs(wrap(atan2(dy, dx) - dir)) < cone)) { best = e; bd = d; }
    }
    return best;
  }
  // Direction that hits e. Shots inherit the craft's motion, so only the relative motion matters.
  lead(e) {
    const p = this.p, sp = this.S.gun.speed || 1e6, evx = e.boss ? 0 : e.vx - p.vx, evy = e.boss ? 0 : -p.vy;
    let t = hypot(e.x - p.x, e.y - p.y) / sp;
    for (let i = 0; i < 3; i++) t = hypot(e.x + evx * t - p.x, e.y + evy * t - p.y) / sp;
    return atan2(e.y + evy * t - p.y, e.x + evx * t - p.x);
  }
  weapons(inp, dt) {
    const p = this.p, S = this.S, w = S.gun; this.beam = null; this.gunT -= dt; this.rocketT -= dt; this.wingT -= dt;
    if (inp.aim != null) this.aim = inp.aim;
    if (!inp.fire || this.trickT > 0) return;
    const t = this.target(90, 0.13, this.aim), aim = t ? this.lead(t) : this.aim;   // small aim assist
    if (w.beam) this.beam = { a: aim, len: w.beam };
    if (this.gunT <= 0) {
      this.gunT = 1 / S.rate;
      if (w.beam) {
        for (const e of this.enemies) {
          const dx = e.x - p.x, dy = e.y - p.y, f = dx * cos(aim) + dy * sin(aim);
          if (f > 0 && f < w.beam && abs(-dx * sin(aim) + dy * cos(aim)) < e.r + 1) this.damage(e, S.dmg);
        }
        this.emit('shot', { gun: 'laser' });
      } else if (w.chain) {
        let from = p; const hit = new Set(), path = [[p.x, p.y]];
        for (let i = 0; i < w.chain; i++) {
          let b = null, bd = i ? 26 : w.range;
          for (const e of this.enemies) { const d = hypot(e.x - from.x, e.y - from.y); if (e.hp > 0 && !hit.has(e) && d < bd) { b = e; bd = d; } }
          if (!b) break; hit.add(b); path.push([b.x, b.y]); from = b;
        }
        hit.forEach(e => this.damage(e, S.dmg));
        if (hit.size) this.emit('arc', { path });
      } else {
        for (let i = 0; i < w.n; i++) this.shoot(aim + (this.rnd() - 0.5) * w.spread, w.speed, S.dmg, w.life, { splash: w.splash, kind: S.weapon });
        this.emit('shot', { gun: S.weapon });
      }
    }
    if (S.rockets && this.rocketT <= 0) { this.rocketT = 2.3 - 0.25 * S.rockets; this.shoot(aim, 60, S.base * 5, 2.2, { splash: 6, kind: 'rocket', home: true }); this.emit('shot', { gun: 'rocket' }); }
    if (S.wingman && this.wingT <= 0) { this.wingT = 0.28; this.shoot(aim, 95, S.base * 0.4 * S.wingman, 1, { kind: 'pea', dx: -4, dy: 3.5 }); }
  }
  shoot(a, sp, dmg, life, o = {}) {
    const p = this.p;
    this.shots.push({ x: p.x + cos(a) * 2 + (o.dx || 0), y: p.y + sin(a) * 2 + (o.dy || 0), vx: cos(a) * sp + p.vx, vy: sin(a) * sp + p.vy, a, sp, dmg, t: life, ...o });
  }
  bullets(dt) {
    const p = this.p;
    for (const b of this.shots) {
      b.t -= dt;
      if (b.home) { const t = this.target(110); if (t) b.a += wrap(atan2(t.y - b.y, t.x - b.x) - b.a) * min(1, 8 * dt); b.vx = cos(b.a) * b.sp + p.vx; b.vy = sin(b.a) * b.sp + p.vy; }
      const ox = b.x, oy = b.y; b.x += b.vx * dt; b.y += b.vy * dt;
      for (const e of this.enemies) {
        if (e.hp <= 0 || b.t <= 0) continue;
        // closest point on this step's path, so fast shots never skip through
        const dx = b.x - ox, dy = b.y - oy, k = clamp(((e.x - ox) * dx + (e.y - oy) * dy) / (dx * dx + dy * dy || 1), 0, 1), hx = ox + dx * k, hy = oy + dy * k;
        if (hypot(e.x - hx, e.y - hy) < e.r + 0.7) {
          b.t = 0;
          if (b.splash) { this.emit('boom', { x: hx, y: hy, r: b.splash }); for (const o of this.enemies) if (hypot(o.x - hx, o.y - hy) < b.splash + o.r) this.damage(o, b.dmg); }
          else this.damage(e, b.dmg, hx, hy);
        }
      }
      if (b.y < this.ground(b.x)) b.t = 0;
    }
    this.shots = this.shots.filter(b => b.t > 0);
  }
  // Heavies drop bombs on their own. Every bomb pays a little, and flattens ground targets.
  bombing(dt) {
    const p = this.p, S = this.S;
    if (S.bombs && this.live && p.y - this.ground(p.x) > 8 && (this.bombT -= dt) <= 0) { this.bombT = 2.4 / (1 + 0.15 * S.bombs); this.bombs.push({ x: p.x, y: p.y - 1.5, vx: p.vx, vy: p.vy }); }
    for (const b of this.bombs) {
      b.vy -= G * 1.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.y > this.ground(b.x)) continue;
      b.hit = true; const r = 8 + S.bombs; this.gold.kills += max(1, Math.round(1.6 * S.bombs * this.area.pay * S.bounty)); this.emit('boom', { x: b.x, y: b.y, r });
      for (const e of this.enemies) if (!e.boss && hypot(e.x - b.x, e.y - b.y) < r + e.r) this.damage(e, S.base * 6);
    }
    this.bombs = this.bombs.filter(b => !b.hit);
  }
  get earned() { return Object.values(this.gold).reduce((a, b) => a + b, 0); }
  result() {
    const S = this.S, c = this.count, A = this.area.pay, r = Math.round, land = { Smooth: 3, Bumpy: 1.5 }[this.landing] || 0.5;
    const lines = [
      ['Distance, ' + floor(c.dist) + ' m', r(c.dist * 0.11 * A * S.fans)], ['Altitude, ' + floor(c.maxAlt) + ' m', r(c.maxAlt * 0.2 * A * S.fans)],
      ['Shot down, ' + c.kills, this.gold.kills], ['Tricks, ' + c.tricks, this.gold.tricks], ['Target ring', this.gold.ring], ['Coins, ' + c.coins, this.gold.coins],
      [(this.landing || 'Early') + ' landing', this.landing ? r((3 + c.dist * 0.01) * land * A * S.fans) : 0],
    ];
    lines.push(['Appearance fee', r(14 * A)]);
    if (S.sponsor > 1) lines.push(['Sponsors', r(lines.reduce((a, l) => a + l[1], 0) * (S.sponsor - 1))]);
    return { area: this.ai, lines: lines.filter(l => l[1] > 0), count: c, bossDown: this.bossDown, bossHp: this.boss ? this.bossHp : null };
  }
}
