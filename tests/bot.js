// An average player (imprecise aim and timing) plus a cheapest-first shopper. Used for tests and for tuning the economy.
import { Flight, rng, predict, wrap } from '../js/sim.js';
import { NODES, AREAS, PLANES, PLANE } from '../js/data.js';
import { load, settle, buy, planeNeeds, setResearch, buyPlane, owns, researched, missing, price, level } from '../js/progress.js';

export function bestAngle(S) {
  let best = 0, at = 0;
  for (let a = 0.1; a <= 1.2; a += 0.05) { const arc = predict(S, a, S.v0), x = arc[arc.length - 1][0]; if (x > best) { best = x; at = a; } }
  return { angle: at, reach: best };
}
export function flyOnce(save, seed, { fire = true, tricks = true, skill = 0.6 } = {}) {
  const f = new Flight(save, seed), R = rng(seed ^ 77), a = bestAngle(f.S).angle + (R() - 0.5) * 0.3, stop = f.S.sweet + (R() - 0.7) * 0.2;
  let n = 0, wob = 0;
  while (!f.over && n++ < 60 * 600) {
    if (n % 20 === 0) wob = (R() - 0.5) * 0.35 * (1.4 - skill);
    const t = f.phase === 'air' && f.target(75), shooting = fire && !!t && Math.floor(n / 30) % 10 < 10 * skill + 2;
    f.step({ angle: a, charge: f.power < stop, aim: t ? wrap(f.lead(t) + wob) : 0, fire: shooting, trick: tricks && f.charges > 0 && n % 20 === 0 });
    f.events.length = 0;
  }
  return f;
}
export function campaign(seed = 1, opt = {}, maxRuns = 400, log) {
  const R = rng(seed), s = load(null); s.contracts = []; const beat = []; let time = 0;
  while (!s.won && s.runs < maxRuns) {
    const f = flyOnce(s, R() * 2 ** 32, opt), open = s.open, a = s.area, r = settle(s, f.result(), R); time += f.t;
    if (log) log(s, f, r, a);
    if (s.open > open || s.won) beat.push({ area: AREAS[a].name, run: s.runs, min: +(time / 60).toFixed(1) });
    // research own line first, otherwise whatever is cheapest, and fly the highest rank
    const open_ = PLANES.filter(p => !owns(s, p.id) && !planeNeeds(s, p.id).length), mine = p => (opt.style && p.line === opt.style ? 0 : 10);
    for (const p of open_) if (researched(s, p.id)) buyPlane(s, p.id);
    if (!s.research) { const t = open_.filter(p => !researched(s, p.id)).sort((a, b) => mine(a) + a.rank - mine(b) - b.rank)[0]; if (t) setResearch(s, t.id); }
    s.plane = s.planes.slice().sort((a, b) => (PLANE[b].rank + (PLANE[b].line === opt.style ? 1.5 : 0)) - (PLANE[a].rank + (PLANE[a].line === opt.style ? 1.5 : 0)))[0];
    for (;;) {
      // a focused player saves up: off-style upgrades only when they are cheap
      const pay = d => price(s, d.id) * (!opt.style || d.branch === opt.style || d.branch === 'mix' ? 1 : 4);
      const o = NODES.filter(d => level(s, d.id) < d.max && !missing(s, d.id).length).sort((x, y) => pay(x) - pay(y));
      if (!o.length || !buy(s, o[0].id)) break;
    }
    s.weapon = ['laser', 'arc', 'cannon', 'scatter'].find(g => level(s, g)) || 'pea';
  }
  return { save: s, beat, minutes: time / 60 };
}
if (process.argv[1]?.endsWith('bot.js')) {
  const all = NODES.reduce((a, d) => a + d.max, 0);
  for (const [name, o] of [['balanced', {}], ['distance', { style: 'dist', fire: false }], ['shooting', { style: 'guns' , tricks: false }], ['tricks', { style: 'tricks', fire: false }]]) {
    const r = campaign(1, o, 250, name === 'balanced' && process.argv[2] ? (s, f, r, a) => { if (s.runs < 10 || s.runs % 5 === 0) console.log(s.runs, 'A' + (a + 1), Math.round(f.count.dist) + 'm', Math.round(f.t) + 's alt', Math.round(f.count.maxAlt), '$' + r.total, JSON.stringify(f.gold), f.landing, f.boss ? 'boss ' + Math.round(f.bossHp) : '', 'best angle', Math.round(bestAngle(f.S).angle * 57), 'mass', f.S.mass.toFixed(2)); } : null);
    console.log(name, r.beat.map(b => `${b.area} @${b.run} (${b.min} min)`).join(', '), '| levels', Object.values(r.save.lv).reduce((a, b) => a + b, 0), '/', all, 'planes', r.save.planes.length - 1, r.save.plane);
  }
}
