import test from 'node:test';
import assert from 'node:assert/strict';
import { Flight, stats, launch, predict } from '../js/sim.js';
import { NODES, NODE, AREAS, BRANCHES, PLANES } from '../js/data.js';
import { load, buy, price, canBuy, settle, missing, setResearch, buyPlane, planeNeeds, mastery, researched } from '../js/progress.js';
import { campaign, bestAngle, flyOnce } from './bot.js';

test('upgrade tree is well formed and fully reachable', () => {
  assert.equal(new Set(NODES.map(n => n.id)).size, NODES.length);
  assert.equal(new Set(NODES.map(n => n.branch + n.col + n.row)).size, NODES.length, 'no two nodes share a slot');
  for (const n of NODES) { assert.ok(BRANCHES.some(b => b.id === n.branch)); for (const [k, v] of Object.entries(n.req)) assert.ok(NODE[k] && v <= NODE[k].max, n.id + ' needs ' + k); }
  const s = load(null); s.money = 1e15; s.open = 4;
  for (let i = 0; i < 400; i++) NODES.forEach(n => buy(s, n.id));
  for (const n of NODES) assert.equal(s.lv[n.id], n.max, n.id);
});
test('every upgrade changes at least one stat', () => {
  for (const n of NODES) { const a = stats({}, n.id in { scatter: 1, cannon: 1, arc: 1, laser: 1 } ? n.id : 'pea'); const b = stats({ engine: 1, [n.id]: n.max }, a.weapon); assert.notDeepEqual(b, n.id === 'engine' ? a : stats({ engine: 1 }, a.weapon), n.id); }
});
test('buying respects price, prerequisites and area gates', () => {
  const s = load(null); assert.equal(buy(s, 'band'), false);
  s.money = price(s, 'band'); assert.ok(buy(s, 'band')); assert.equal(s.money, 0);
  s.money = 1e9; assert.equal(canBuy(s, 'engine'), false); assert.ok(missing(s, 'rato').some(t => t.includes(AREAS[0].boss)));
});
test('power meter: perfect beats good beats late', () => {
  const S = stats({}); const v = p => launch(S, p).v;
  assert.equal(launch(S, S.sweet).grade, 'perfect'); assert.equal(launch(S, 1).grade, 'late');
  assert.ok(v(S.sweet) > v(S.sweet - 0.1) && v(S.sweet - 0.1) > v(0.2) && v(S.sweet) > v(1));
});
test('the best launch changes with the build', () => {
  const builds = [{}, { wings: 4 }, { wings: 4, slick: 4, engine: 1, thrust: 4, tank: 6 }].map(l => stats(l)), angles = builds.map(S => bestAngle(S).angle);
  assert.ok(Math.max(...angles) - Math.min(...angles) > 0.09, angles.join()); assert.ok(builds[2].sweet > builds[0].sweet + 0.05);
});
test('distance upgrades never shorten the best flight', () => {
  const bases = [{}, { band: 3, wings: 2, slick: 2 }, { band: 4, wings: 4, slick: 4, engine: 1, thrust: 2, tank: 2 }, { band: 8, wings: 8, slick: 8, engine: 1, thrust: 6, tank: 5, rato: 2, jet: 2 }];
  for (const b of bases) for (const id of ['band', 'wings', 'slick', 'tower', 'engine', 'thrust', 'tank', 'feather', 'rato', 'jet', 'fusion']) {
    if (id !== 'engine' && ['thrust', 'tank', 'jet', 'fusion'].includes(id) && !b.engine) continue;
    const before = bestAngle(stats(b)).reach, after = bestAngle(stats({ ...b, [id]: Math.min(NODE[id].max, (b[id] || 0) + 1) })).reach;
    assert.ok(after >= before * 0.985, `${id} on ${JSON.stringify(b)}: ${before | 0} to ${after | 0}`);
  }
});
test('flight matches the aiming preview', () => {
  const f = new Flight(load(null), 5); f.enemies = []; f.world = () => {}; f.ring.state = -1;
  while (f.phase === 'aim') f.step({ angle: 0.6, charge: f.power < f.S.sweet });
  const arc = predict(f.S, 0.6, f.S.v0 * f.S.snap); const end = arc[arc.length - 1][0];
  while (f.p.bounces === f.S.bounces && f.phase === 'air') f.step({});
  assert.ok(Math.abs(f.p.x - end) < end * 0.12, `${f.p.x} vs ${end}`);
});
test('hits slow you down but never end the flight', () => {
  const f = new Flight(load(null), 5); while (f.phase === 'aim') f.step({ angle: 0.7, charge: f.power < 0.5 });
  const v = f.p.vx; for (let i = 0; i < 20; i++) { f.p.inv = 0; f.hurt(); } assert.ok(f.p.vx < v); assert.equal(f.phase, 'air'); assert.equal(f.over, false);
});
test('tricks spend charges and pay out', () => {
  const f = new Flight(load(null), 5); assert.equal(f.trick(), false);
  while (f.phase === 'aim') f.step({ angle: 0.9, charge: f.power < 0.5 });
  const c = f.charges; f.step({ trick: true }); assert.equal(f.charges, c - 1); for (let i = 0; i < 70; i++) f.step({}); assert.ok(f.gold.tricks > 0);
});
test('bosses can be shot, out-tricked or outrun', () => {
  const near = () => { const s = load(null); s.bossHp[0] = 3; const f = new Flight(s, 3); while (f.phase === 'aim') f.step({ angle: 0.7, charge: f.power < 0.5 }); f.p.x = f.area.bossAt + 1; f.p.y = 100; f.step({}); assert.ok(f.boss); return f; };
  let f = near(); f.damage(f.boss, 10); assert.ok(f.bossDown);
  f = near(); f.trick(); for (let i = 0; i < 70; i++) f.step({}); assert.ok(f.bossDown);
  f = near(); f.bossHp = f.boss.hp = 200; f.p.x = f.area.bossAt * 1.5 + 1; f.step({}); assert.ok(f.bossDown);
  const s = load(null), r = settle(s, f.result()); assert.equal(s.open, 2); assert.equal(r.unlocked, AREAS[1].name);
});
test('damaged saves load safely', () => {
  const s = load({ v: 1, money: NaN, lv: { band: 99, nope: 3 }, weapon: 'laser', area: 9, open: 7 });
  assert.equal(s.money, 0); assert.equal(s.lv.band, NODE.band.max); assert.equal(s.lv.nope, undefined); assert.equal(s.weapon, 'pea'); assert.ok(s.area < AREAS.length); assert.equal(s.contracts.length, 3);
});
test('every flight ends', () => {
  const s = load(null); s.open = 4; s.area = 3; for (const n of NODES) s.lv[n.id] = n.max; s.weapon = 'laser';
  for (let i = 0; i < 3; i++) { const f = flyOnce(s, i); assert.ok(f.over, 'still flying after ' + f.t); assert.ok(f.t < 420, 'took ' + f.t); }
});
test('each playstyle can finish the game', () => {
  for (const o of [{}, { style: 'dist', fire: false }, { style: 'guns', tricks: false }, { style: 'tricks', fire: false }]) assert.ok(campaign(4, o, 250).save.won, JSON.stringify(o));
});
test('even a badly timed first launch affords an upgrade', () => {
  for (let i = 0; i < 40; i++) {
    const s = load(null); s.contracts = []; const f = new Flight(s, i); while (f.phase === 'aim') f.step({ angle: 0.05 + i / 32, charge: f.power < 1 }); while (!f.over) f.step({ trick: f.t > 1.5 });
    settle(s, f.result()); assert.ok(s.money >= 20, `seed ${i} earned ${s.money}`);
  }
});
test('planes: research, then buy, with line and rank gates', () => {
  const s = load(null), r = n => ({ area: 0, lines: [], count: { dist: n, kills: 0, tricks: 0 }, bossDown: false, bossHp: null });
  assert.equal(setResearch(s, 'guns2'), false); assert.ok(setResearch(s, 'guns1'));
  s.money = 1e9; assert.equal(buyPlane(s, 'guns1'), false);
  settle(s, r(3000)); assert.ok(researched(s, 'guns1')); assert.ok(s.spare > 0, 'extra points are kept');
  assert.ok(buyPlane(s, 'guns1')); assert.equal(s.plane, 'guns1');
  s.spare = 0; setResearch(s, 'dist1'); assert.ok(settle(s, r(100)).research.half);
  s.planes.push('guns2'); assert.ok(planeNeeds(s, 'guns3').some(t => t.includes('rank 2'))); s.planes.push('dist1', 'dist2'); assert.equal(planeNeeds(s, 'guns3').length, 0);
  s.xp.guns1 = 1e6; assert.equal(mastery(s, 'guns1'), 5);
});
test('each plane beats the one before it in its own line', () => {
  for (const p of PLANES.filter(p => p.prev)) { const a = stats({}, 'pea', p.prev), b = stats({}, 'pea', p.id), k = { guns: 'dmg', dist: 'fans', tricks: 'stunt' }[p.line]; assert.ok(b[k] > a[k], p.id); assert.ok(bestAngle(b).reach > bestAngle(a).reach, p.id + ' reach'); }
});
test('saves from before planes existed still load', () => {
  const s = load({ v: 1, money: 50, lv: { band: 2 }, open: 1, area: 0, runs: 4 }); assert.equal(s.plane, 'tub'); assert.deepEqual(s.planes, ['tub']); assert.equal(s.lv.band, 2);
  assert.equal(load({ v: 1, plane: 'guns5', planes: ['nope'], research: 'x' }).plane, 'tub');
});
