import test from 'node:test';
import assert from 'node:assert/strict';
import { Flight, stats, TUNING, loadGrade, rampHeight, OUTRUN, figures } from '../js/flight.js';
import { NODES, NODE, AREAS, PLANES, ROLES, DAILIES, PERKS, LIVERY, painted } from '../js/data.js';
import { load, restart, fresh, adminSave, buy, price, settle, missing, setResearch, buyPlane, planeNeeds, mastery, researched, refreshDaily } from '../js/progress.js';
import { flyOnce } from './bot.js';

const airborne = (save = load(null), seed = 5) => { const f = new Flight(save, seed); let n = 0; while (f.phase !== 'air' && n++ < 3000) f.step({ load: f.power < f.S.sweet, y: 1 }); f.world = () => {}; return f; };
const run = (f, secs, inp = {}) => { for (let i = 0; i < secs * 60 && !f.over; i++) f.step({ ...inp }); return f; };
const cruise = (v, o = {}) => { const f = airborne(); f.pos.y = 600; f.vel.set(0, 0, -v); f.pitch = 0.05; f.head = f.bank = f.pitchV = f.rollV = 0; f.fuel = o.fuel ?? 0; f.airT = 5; return f; };
const reach = lv => { const f = airborne({ ...load(null), lv }); f.bounces = 0; let n = 0; while (f.phase === 'air' && n++ < 60 * 400) f.step({ boost: true }); return f.dist; };

test('upgrade tree is well formed and fully reachable', () => {
  assert.equal(new Set(NODES.map(n => n.id)).size, NODES.length); assert.equal(new Set(NODES.map(n => n.branch + n.col + n.row)).size, NODES.length);
  for (const n of NODES) for (const [k, v] of Object.entries(n.req)) assert.ok(NODE[k] && v <= NODE[k].max, n.id + ' needs ' + k);
  const s = load(null); s.money = 1e15; s.open = 4; for (let i = 0; i < 300; i++) NODES.forEach(n => buy(s, n.id)); for (const n of NODES) assert.equal(s.lv[n.id], n.max, n.id);
});
test('every upgrade changes a stat', () => { for (const n of NODES) assert.notDeepEqual(stats({ [n.id]: n.max }), stats({}), n.id); });
test('buying respects price, prerequisites and area gates', () => {
  const s = load(null); assert.equal(buy(s, 'band'), false); s.money = price(s, 'band'); assert.ok(buy(s, 'band')); assert.equal(s.money, 0); assert.ok(missing(s, 'burner').some(t => t.includes(AREAS[0].boss)));
});
test('launch: perfect beats good beats late, pads and W add speed, S brakes', () => {
  const S = stats({}); assert.equal(loadGrade(S, S.sweet)[0], 'perfect'); assert.ok(loadGrade(S, S.sweet)[1] > loadGrade(S, S.sweet - 0.15)[1]); assert.ok(loadGrade(S, S.sweet)[1] > loadGrade(S, 1)[1]);
  const lip = (y, pads) => { const f = new Flight(load(null), 5); if (!pads) f.pads = []; else f.pads.forEach(p => p.lane = 0); while (f.phase !== 'air') f.step({ load: f.power < 0.68, y }); return f.speed; };
  assert.ok(lip(1) > lip(0) + 3); assert.ok(lip(0) > lip(-1) + 5); assert.ok(lip(1, true) > lip(1) + 5);
  assert.ok(rampHeight(0) > rampHeight(200) && rampHeight(TUNING.ramp.length) > rampHeight(210), 'drops, then kicks up');
});
test('velocity lags behind the nose', () => { const f = cruise(75); f.step({ y: 1 }); run(f, 0.35, { y: 1 }); const path = Math.asin(f.vel.y / f.vel.length()); assert.ok(f.pitch > path + 0.05, `${f.pitch} vs ${path}`); run(f, 1.2, { y: 1 }); assert.ok(f.vel.y > 3, 'then the path follows'); });
test('turn authority grows with airspeed', () => { const turn = v => { const f = cruise(v); run(f, 0.6, { x: 1 }); return Math.abs(f.bank); }; assert.ok(turn(70) > turn(26) * 1.8, turn(70) + ' ' + turn(26)); });
test('steering turns the right way', () => { let f = cruise(80); run(f, 2.5, { x: 1 }); assert.ok(f.vel.x > 5); f = cruise(80); run(f, 2.5, { x: -1 }); assert.ok(f.vel.x < -5); });
test('pulling too slow stalls, letting go recovers', () => {
  const f = cruise(40); let stalled = false; for (let i = 0; i < 600; i++) { f.step({ y: 1 }); stalled ||= f.stalled; } assert.ok(stalled, 'stalls'); run(f, 7); assert.equal(f.stalled, false); assert.ok(f.speed > 34, 'speed back: ' + f.speed);
});
test('gliding never gains energy, even in hard turns', () => { for (const x of [0, 1]) { const f = cruise(90), E = () => f.pos.y * 9.8 + f.vel.lengthSq() / 2; let last = E(); for (let i = 0; i < 600; i++) { f.step({ x }); assert.ok(E() <= last + 0.6, 'at ' + i); last = E(); } } });
test('fuel only burns while boost is held', () => { for (const inp of [{}, { fire: true }, { load: true, fire: true, y: 1 }]) { const f = cruise(70, { fuel: 4 }); run(f, 2, inp); assert.equal(f.fuel, 4); } });
test('boost accelerates and burns fuel', () => { const a = cruise(70, { fuel: 4 }), b = cruise(70, { fuel: 4 }); run(a, 1.2); run(b, 1.2, { boost: true }); assert.ok(b.speed > a.speed + 2); assert.ok(b.fuel < a.fuel - 1); });
test('distance upgrades never shorten a hands-off flight much', () => { const base = { band: 2, wings: 2, slick: 2, tank: 2, thrust: 1 }, r0 = reach(base); for (const id of ['band', 'wings', 'slick', 'tank', 'thrust']) { const r = reach({ ...base, [id]: base[id] + 3 }); assert.ok(r > r0 * 0.97, `${id}: ${r0 | 0} to ${r | 0}`); } });
test('hits cost speed but never the flight', () => { const f = cruise(80); for (let i = 0; i < 20; i++) { f.inv = 0; f.hurt(); } assert.ok(f.speed && f.vel.length() < 80); assert.equal(f.phase, 'air'); });
test('each plane line automates its own job', () => {
  for (const [line, key] of [['tricks', 'autotrick'], ['dist', 'autopilot']]) { const on = ['autotrick', 'autopilot'].filter(k => stats({}, line + 1)[k]); assert.deepEqual(on, [key]); assert.ok(ROLES[line].easy); }
  const s = load(null); s.planes.push('guns1', 'tricks1'); s.plane = 'guns1'; for (const [pl, off, want] of [['guns1', 0.35, true], ['dist1', 0.35, false], ['dist1', 0.03, true]]) { const q = load(null); q.planes.push(pl); q.plane = pl; const g = airborne(q); g.pitch = g.head = 0; g.targets = [{ id: 1, type: 'drone', pos: g.pos.clone().add({ x: Math.sin(off) * 250, y: 0, z: -Math.cos(off) * 250 }), hp: 5, max: 5, r: 8 }]; g.guns({}, 1 / 60); assert.equal(!!g.lock, want, pl + ' at ' + off); } assert.equal(new Flight(s, 1).autofire, false, 'off by default'); s.autofire = true; let f = airborne(s); f.targets.push({ id: 9, type: 'balloon', pos: f.pos.clone().addScaledVector(f.vel, 1.5), hp: 5, max: 5, r: 9 }); run(f, 1); assert.ok(f.count.kills > 0, 'jet shoots without input');
  s.plane = 'tricks1'; f = new Flight(s, 5); while (f.phase !== 'air') f.step({ load: f.power < 0.68 }); f.rings = [{ id: 1, pos: f.pos.clone().addScaledVector(f.vel, 0.5), r: 40, state: 0 }]; run(f, 1); assert.ok(f.trick || f.count.tricks, 'turboprop tricks without input');
});
test('bosses can be shot, out-tricked or outrun', () => {
  const near = () => { const s = load(null); s.bossHp[0] = 3; const f = airborne(s, 3); delete f.world; f.pos.z = -AREAS[0].bossAt - 1; f.pos.y = 400; f.step({}); assert.ok(f.boss); return f; };
  let f = near(); f.hit(f.boss, 10); assert.ok(f.bossDown); f = near(); f.charges = 1; f.doTrick(); run(f, 1.3); assert.ok(f.bossDown);
  f = near(); f.boss.hp = f.bossHp = 500; f.pos.z = -AREAS[0].bossAt * OUTRUN - 1; f.step({}); assert.ok(f.bossDown); const s = load(null); assert.equal(settle(s, f.result()).unlocked, AREAS[1].name); assert.equal(s.open, 2);
});
test('tricks: the roll is free, others need an unlock and a charge, repeats pay less', () => {
  const pay = (f, k) => { const g = f.gold.tricks; f.combo = 0; f.doTrick(k); run(f, 1.2); return f.gold.tricks - g; }; let f = cruise(80); f.charges = 0; const first = pay(f, 0), second = pay(f, 0), third = pay(f, 0); assert.ok(first > second && second > third, [first, second, third].join()); assert.equal(f.count.tricks, 2, 'spam does not count');
  assert.equal(f.doTrick(1), false, 'cobra locked'); f = airborne({ ...load(null), lv: { stunt: 1 } }); f.charges = 0; assert.equal(f.doTrick(1), false, 'needs a charge'); f.charges = 1; assert.ok(f.doTrick(1)); assert.equal(f.charges, 0); assert.equal(stats({ stunt: 7 }).tricks, 5);
});
test('three dailies rotate by date, add up, pay once and build a streak', () => {
  const s = load(null), seen = new Set(); for (let d = 1; d < 29; d++) { refreshDaily(s, `2026-02-${String(d).padStart(2, '0')}`); assert.deepEqual(s.daily.items.map(i => i.role), Object.keys(DAILIES)); seen.add(s.daily.items.map(i => i.key).join()); } assert.ok(seen.size > 3);
  const play = day => { refreshDaily(s, day); const count = { dist: 0, kills: 0, tricks: 0 }; for (const i of s.daily.items) count[i.key] = Math.ceil(i.n / 2); const r = () => settle(s, { area: 0, lines: [], count: { ...count }, bossDown: false, bossHp: null }, day); r(); assert.ok(!s.daily.items.some(i => i.done)); assert.ok(r().total > 0); const m = s.money; r(); assert.equal(s.money, m, 'paid once'); };
  play('2026-03-01'); assert.equal(s.streak, 1); play('2026-03-02'); assert.equal(s.streak, 2); play('2026-03-05'); assert.equal(s.streak, 1);
});
test('planes: research, then buy, with line and rank gates', () => {
  const s = load(null), r = n => ({ area: 0, lines: [], count: { dist: n, kills: 0, tricks: 0 }, bossDown: false, bossHp: null }); assert.equal(setResearch(s, 'guns2'), false); assert.ok(setResearch(s, 'guns1')); s.money = 1e9; assert.equal(buyPlane(s, 'guns1'), false);
  settle(s, r(30000)); assert.ok(researched(s, 'guns1') && s.spare > 0); assert.ok(buyPlane(s, 'guns1')); s.spare = 0; setResearch(s, 'dist1'); assert.ok(settle(s, r(100)).research.half);
  s.planes.push('guns2'); assert.ok(planeNeeds(s, 'guns3').some(t => t.includes('rank 2'))); s.planes.push('dist1', 'dist2'); assert.equal(planeNeeds(s, 'guns3').length, 0); s.xp.guns1 = 1e6; assert.equal(mastery(s, 'guns1'), 5);
});
test('each plane beats the one before it at its job', () => { for (const p of PLANES.filter(p => p.prev)) { const a = stats({}, p.prev), b = stats({}, p.id), k = { guns: 'dmg', dist: 'fuel', tricks: 'stunt' }[p.line]; assert.ok(b[k] > a[k], p.id); } });
test('every new plane is an obvious step up at its own job', () => {
  for (const lv of [{}, { wings: 3, slick: 3, tank: 3, thrust: 2, calibre: 3, stunt: 3 }]) for (const [line, k, min] of [['dist', 'range', 1.1], ['guns', 'damage', 1.15], ['guns', 'aim', 1.05], ['tricks', 'trick', 1.13], ['tricks', 'ring', 1.05]]) for (let i = 1; i <= 5; i++) { const s = { ...load(null), lv }, a = figures(s, i > 1 ? line + (i - 1) : 'tub')[k], b = figures(s, line + i)[k]; assert.ok(b >= a * min, `${line}${i} ${k}: ${a.toFixed(1)} to ${b.toFixed(1)}`); }
  for (const r of Object.values(PERKS)) assert.equal(new Set(r).size, 5);
});
test('maps differ in air, weather, landmarks, props, enemies and paint', () => { for (const k of ['twist', 'weather', 'land', 'prop', 'ring', 'foe']) assert.equal(new Set(AREAS.map(a => a[k])).size, 4, k); assert.equal(new Set(LIVERY.map((_, i) => painted(PLANES[3], i).base)).size, 4); });
test('admin save opens everything', () => { const s = adminSave(null, load(null)); assert.equal(s.open, 4); assert.equal(s.planes.length, PLANES.length); assert.ok(NODES.every(n => canAll(s, n.id))); assert.equal(load(null).admin, false); });
const canAll = (s, id) => !missing(s, id).length && buy(s, id);
test('version 1 saves and damaged saves load', () => {
  let s = load({ v: 1, money: 100, lv: { band: 2, scatter: 1, spin: 2 }, weapon: 'scatter', contracts: [{}], bossHp: { 0: 9e9 }, open: 2, area: 1, planes: ['tub', 'guns1'], plane: 'guns1' }); assert.equal(s.lv.band, 2); assert.equal(s.money, 280); assert.equal(s.plane, 'guns1'); assert.equal(s.open, 2); assert.equal(s.bossHp[0], AREAS[0].bossHp); assert.equal(s.daily.items.length, 3);
  s = load({ v: 1, money: NaN, lv: { band: 99 }, area: 9, open: 7, plane: 'x', planes: ['nope'] }); assert.equal(s.money, 0); assert.equal(s.lv.band, NODE.band.max); assert.ok(s.area < AREAS.length); assert.equal(s.plane, 'tub');
});
test('restart erases progress and keeps settings', () => {
  const s = load({ v: 1, money: 900, lv: { band: 3 }, open: 3, area: 2, runs: 9, best: [9, 9, 9, 0], planes: ['tub', 'guns1'], plane: 'guns1', rp: { guns1: 50 }, xp: { guns1: 9 }, spare: 5, won: true, streak: 4, bossHp: { 1: 5 }, mute: true, wUp: true, autofire: true }), r = restart(s), { daily } = r;
  assert.deepEqual(r, load({ ...fresh(), daily, mute: true, wUp: true, autofire: true })); assert.equal(r.money + r.runs + r.streak, 0); assert.deepEqual(r.planes, ['tub']); assert.ok(daily.items.every(i => i.have === 0));
});
test('every flight ends, even with everything maxed', () => { for (const plane of ['tub', 'dist5', 'tricks5']) { const s = load(null); s.open = 4; s.area = 3; s.planes.push(plane); s.plane = plane; for (const n of NODES) s.lv[n.id] = n.max; const f = flyOnce(s, 2); assert.ok(f.over, plane + ' still flying at ' + f.t); assert.ok(f.t < 420, plane + ' ' + f.t); } });
test('even a bad, hands-off first launch affords an upgrade', () => { for (let i = 0; i < 20; i++) { const s = load(null), f = new Flight(s, i); while (f.phase === 'load') f.step({ load: f.power < 0.1 + i / 22 }); let n = 0; while (!f.over && n++ < 20000) f.step({}); settle(s, f.result()); assert.ok(s.money >= 25, `seed ${i}: ${s.money}`); } });
