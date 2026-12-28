// An average pilot (late, imprecise steering) plus a cheapest-first shopper. For tests and for tuning the economy.
import { Flight, rng, clamp } from '../js/flight.js';
import { NODES, AREAS, PLANES, PLANE } from '../js/data.js';
import { load, settle, buy, missing, price, level, planeNeeds, setResearch, buyPlane, owns, researched } from '../js/progress.js';
export function flyOnce(save, seed, { fire = true, tricks = true, chase = 'all', skill = 0.7, idle = false } = {}) {
  const f = new Flight(save, seed), R = rng(seed ^ 77), stop = f.S.sweet + (R() - 0.6) * 0.2; let n = 0, inp = {}, wob = 0;
  while (!f.over && n++ < 60 * 600) {
    if (n % 9 === 0) {
      if (n % 45 === 0) wob = (R() - 0.5) * (1.3 - skill);
      const p = f.pos, v = f.vel; inp = { fire: false };
      if (f.phase === 'load') inp.load = f.power < stop;
      else if (f.phase === 'ramp') { inp.y = 1; const d = f.pads.find(d => !d.hit); inp.x = d ? clamp((d.lane * 7.33 - p.x) * 0.5, -1, 1) : 0; }
      else if (!idle) {
        const ring = f.rings.find(r => !r.state && r.pos.z < p.z - 30), foe = f.targets.find(e => !e.boss && e.pos.z < p.z - 80), goal = chase === 'none' ? null : chase === 'guns' ? foe || ring : ring || foe;
        const slow = f.speed < 46, low = f.alt < 30;
        if (goal && !slow) { const d = Math.max(60, p.z - goal.pos.z); inp.x = clamp(((goal.pos.x - p.x) / d - v.x / -v.z) * 4 + wob, -1, 1); if (chase !== 'none') inp.y = clamp(((goal.pos.y - p.y) / d - v.y / -v.z) * 4 + wob, -1, 1); if (!f.fuel && inp.y > 0) inp.y = 0; }
        if (Math.abs(inp.x || 0) < 0.12) inp.x = 0; if (Math.abs(inp.y || 0) < 0.12) inp.y = 0;
        if (low && !slow) inp.y = Math.max(inp.y || 0, 0.4); if (slow) inp.y = 0;
        inp.fire = fire && !!f.lock; inp.boost = f.fuel > 0 && f.alt < 60; inp.trick = tricks && n % 27 === 0 && (f.charges > 0 || f.stale[0] < 0.5) ? 'next' : false;
      }
    }
    f.step(inp); inp.trick = false; f.events.length = 0;
  }
  return f;
}
export function campaign(seed = 1, opt = {}, maxRuns = 300, log) {
  const R = rng(seed), s = load(null), beat = []; let time = 0;
  while (!s.won && s.runs < maxRuns) {
    const day = `2026-01-${String(1 + Math.floor(s.runs / 25) % 28).padStart(2, '0')}`, f = flyOnce(s, R() * 2 ** 32, opt), open = s.open, a = s.area, r = settle(s, f.result(), day); time += f.t; if (log) log(s, f, r, a);
    if (s.open > open || s.won) beat.push(`${AREAS[a].name} @${s.runs} (${(time / 60).toFixed(0)} min)`);
    const free = PLANES.filter(p => !owns(s, p.id) && !planeNeeds(s, p.id).length), mine = p => opt.style && p.line === opt.style ? 0 : 10; for (const p of free) if (researched(s, p.id)) buyPlane(s, p.id);
    if (!s.research) { const t = free.filter(p => !researched(s, p.id)).sort((x, y) => mine(x) + x.rank - mine(y) - y.rank)[0]; if (t) setResearch(s, t.id); }
    const val = id => PLANE[id].rank + (PLANE[id].line === opt.style ? 1.5 : 0); s.plane = s.planes.slice().sort((x, y) => val(y) - val(x))[0];
    for (;;) { const pay = d => price(s, d.id) * (!opt.style || d.branch === opt.style ? 1 : 3), o = NODES.filter(d => level(s, d.id) < d.max && !missing(s, d.id).length).sort((x, y) => pay(x) - pay(y)); if (!o.length || !buy(s, o[0].id)) break; }
  }
  return { save: s, beat, minutes: time / 60 };
}
export const STYLES = { balanced: {}, distance: { style: 'dist', fire: false, tricks: false }, shooting: { style: 'guns', chase: 'guns', tricks: false }, tricks: { style: 'tricks', fire: false } };
if (process.argv[1]?.endsWith('bot.js')) for (const [name, o] of Object.entries(STYLES)) {
  const r = campaign(1, o, 160, name === 'balanced' || process.argv[2] === name ? (s, f, r, a) => { if (s.runs < 8 || s.runs % 6 === 0) console.log(s.runs, 'A' + (a + 1), (f.count.dist | 0) + 'm', (f.t | 0) + 's alt', f.count.maxAlt | 0, '$' + r.total, JSON.stringify(f.gold), 'rings', f.count.rings, 'kills', f.count.kills, f.landing, f.S.plane, f.boss ? 'boss ' + (f.bossHp | 0) : ''); } : null);
  console.log(name, r.beat.join(', '), '| runs', r.save.runs, 'levels', Object.values(r.save.lv).reduce((a, b) => a + b, 0), '/', NODES.reduce((a, d) => a + d.max, 0), 'planes', r.save.planes.length - 1);
}
