// Save data, shop rules and contracts. No DOM.
import { NODES, NODE, AREAS, CONTRACTS, PLANES, PLANE } from './data.js';
export const fresh = () => ({ v: 1, money: 0, lv: {}, weapon: 'pea', area: 0, open: 1, bossHp: {}, best: [0, 0, 0, 0], runs: 0, contracts: [], tier: 0, done: 0, mute: false, won: false, plane: 'tub', planes: ['tub'], research: null, rp: {}, spare: 0, xp: {} });

export function load(raw) {
  const s = fresh();
  if (raw && raw.v === 1) {
    Object.assign(s, raw);
    s.lv = Object.fromEntries(Object.entries(raw.lv || {}).filter(([k]) => NODE[k]).map(([k, v]) => [k, Math.min(v | 0, NODE[k].max)]));
    s.contracts = (raw.contracts || []).filter(c => CONTRACTS.some(d => d.id === c.id));
    if (!Number.isFinite(s.money)) s.money = 0;
    s.planes = [...new Set(['tub', ...(raw.planes || [])])].filter(id => PLANE[id]);
    if (!s.planes.includes(s.plane)) s.plane = 'tub';
    if (!PLANE[s.research] || s.planes.includes(s.research)) s.research = null;
    s.open = Math.max(1, Math.min(AREAS.length, s.open | 0));
    s.area = Math.max(0, Math.min(s.open - 1, s.area | 0));
    if (s.weapon !== 'pea' && !s.lv[s.weapon]) s.weapon = 'pea';
  }
  fillContracts(s);
  return s;
}
export const level = (s, id) => s.lv[id] || 0;
export const price = (s, id) => Math.round(NODE[id].cost * NODE[id].grow ** level(s, id) / 5) * 5;
export function missing(s, id) {
  const d = NODE[id], out = Object.entries(d.req).filter(([k, v]) => level(s, k) < v).map(([k, v]) => NODE[k].name + (NODE[k].max > 1 ? ' level ' + v : ''));
  if (s.open <= d.area) out.push('beat ' + AREAS[d.area - 1].boss);
  return out;
}
export const canBuy = (s, id) => level(s, id) < NODE[id].max && !missing(s, id).length && s.money >= price(s, id);
export function buy(s, id) {
  if (!canBuy(s, id)) return false;
  s.money -= price(s, id);
  s.lv[id] = level(s, id) + 1;
  return true;
}
// ---- planes ----
export const owns = (s, id) => s.planes.includes(id);
export const RANK_NEEDS = 2;
export function planeNeeds(s, id) {
  const p = PLANE[id], out = [];
  if (p.prev && !owns(s, p.prev)) out.push('own ' + PLANE[p.prev].name);
  const have = PLANES.filter(q => q.rank === p.rank - 1 && owns(s, q.id)).length;
  if (p.rank > 2 && have < RANK_NEEDS) out.push(`own ${RANK_NEEDS} rank ${p.rank - 1} planes (${have} of ${RANK_NEEDS})`);
  return out;
}
export const researched = (s, id) => (s.rp[id] || 0) >= PLANE[id].rp;
// Points go to the chosen plane; anything left over is kept for the next choice.
function addResearch(s, n) {
  s.spare += n; const id = s.research; if (!id) return;
  const add = Math.min(s.spare, PLANE[id].rp - (s.rp[id] || 0)); s.rp[id] = (s.rp[id] || 0) + add; s.spare -= add;
  if (researched(s, id)) s.research = null;
}
export function setResearch(s, id) {
  if (owns(s, id) || researched(s, id) || planeNeeds(s, id).length) return false;
  s.research = id; addResearch(s, 0); return true;
}
export const canBuyPlane = (s, id) => !owns(s, id) && researched(s, id) && !planeNeeds(s, id).length && s.money >= PLANE[id].cost;
export function buyPlane(s, id) { if (!canBuyPlane(s, id)) return false; s.money -= PLANE[id].cost; s.planes.push(id); s.plane = id; return true; }
// Mastery: flying a plane improves its own bonuses, up to level 5.
const XP = [30, 90, 200, 400, 800];
export const mastery = (s, id) => XP.filter(x => (s.xp[id] || 0) >= x * (1 + PLANE[id].rank * 0.5)).length;
export const affordable = (s, branch) => NODES.filter(d => d.branch === branch && canBuy(s, d.id)).length;

export function fillContracts(s, rnd = Math.random) {
  while (s.contracts.length < 3) {
    const pool = CONTRACTS.filter(c => !s.contracts.some(x => x.id === c.id) && c.id !== s.lastContract);
    const c = pool[Math.floor(rnd() * pool.length)], t = Math.min(2, Math.floor(s.done / 5));
    s.contracts.push({ id: c.id, n: c.n[t], pay: Math.round(25 * AREAS[s.open - 1].pay * (1 + t * 0.6) * (1 + s.done * 0.03) / 5) * 5 });
  }
}
export const contractText = c => CONTRACTS.find(d => d.id === c.id).text.replace('{n}', c.n);

// Applies a finished flight to the save and returns the receipt.
export function settle(s, r, rnd) {
  const lines = r.lines.slice();
  const done = s.contracts.filter(c => (r.count[CONTRACTS.find(d => d.id === c.id).key] || 0) >= c.n);
  done.forEach(c => { lines.push(['Contract: ' + contractText(c), c.pay]); s.lastContract = c.id; });
  s.contracts = s.contracts.filter(c => !done.includes(c));
  s.done += done.length;
  const total = lines.reduce((a, l) => a + l[1], 0);
  s.money += total;
  s.runs++;
  const record = r.count.dist > s.best[r.area];
  if (record) s.best[r.area] = Math.floor(r.count.dist);
  let unlocked = null;
  if (r.bossDown) {
    delete s.bossHp[r.area];
    if (s.open === r.area + 1) {
      if (s.open < AREAS.length) { s.open++; s.area = s.open - 1; unlocked = AREAS[s.area].name; }
      else s.won = true;
    }
  } else if (r.bossHp != null) s.bossHp[r.area] = r.bossHp;
  // Flying a plane from another line than the one you research counts half, as mixed crews learn slower.
  const c = r.count, flown = PLANE[s.plane], aim = PLANE[s.research], before = mastery(s, s.plane);
  const base = Math.round((6 + c.dist * 0.04 + c.kills * 1.2 + c.tricks * 1.6) * [1, 1.6, 2.6, 4][r.area]), gained = Math.round(base * (aim && flown.line && flown.line !== aim.line ? 0.5 : 1));
  s.xp[s.plane] = (s.xp[s.plane] || 0) + base; addResearch(s, gained);
  const research = { gained, half: gained < base, target: aim, done: aim && !s.research, have: aim ? s.rp[aim.id] : s.spare, mastered: mastery(s, s.plane) > before ? mastery(s, s.plane) : 0 };
  fillContracts(s, rnd);
  return { lines, total, record, unlocked, research };
}
