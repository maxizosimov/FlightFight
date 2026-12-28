// Save data, shop rules and daily challenges. No DOM.
import { NODES, NODE, AREAS, DAILIES, PLANES, PLANE } from './data.js';
export const fresh = () => ({ v: 1, money: 0, lv: {}, area: 0, open: 1, bossHp: {}, best: [0, 0, 0, 0], runs: 0, daily: null, streak: 0, wUp: false, autofire: false, admin: false, mute: false, won: false, plane: 'tub', planes: ['tub'], research: null, rp: {}, spare: 0, xp: {} });

// A new game. Sound and control choices stay, everything earned goes.
export const restart = s => load({ ...fresh(), mute: s.mute, wUp: s.wUp, autofire: s.autofire });

// Admin mode is a separate save with everything open, for trying things out.
export const GOLD_MODE = 1e12;
export const adminSave = (raw, from) => load({ ...fresh(), ...(raw?.v === 1 ? raw : {}), admin: true, money: GOLD_MODE, open: AREAS.length, planes: PLANES.map(p => p.id), research: null, mute: from.mute, wUp: from.wUp, autofire: from.autofire });

export function load(raw) {
  const s = fresh();
  if (raw && raw.v === 1) {
    Object.assign(s, raw);
    s.lv = Object.fromEntries(Object.entries(raw.lv || {}).filter(([k]) => NODE[k]).map(([k, v]) => [k, Math.min(v | 0, NODE[k].max)]));
    if (!Number.isFinite(s.money)) s.money = 0;
    // upgrades that no longer exist are refunded
    for (const [k, v] of Object.entries(raw.lv || {})) if (!NODE[k]) s.money += 60 * Math.max(0, Math.min(10, v | 0));
    s.planes = [...new Set(['tub', ...(raw.planes || [])])].filter(id => PLANE[id]);
    if (!s.planes.includes(s.plane)) s.plane = 'tub';
    if (!PLANE[s.research] || s.planes.includes(s.research)) s.research = null;
    s.open = Math.max(1, Math.min(AREAS.length, s.open | 0));
    s.area = Math.max(0, Math.min(s.open - 1, s.area | 0));
  }
  s.bossHp = Object.fromEntries(Object.entries(s.bossHp || {}).filter(([k, v]) => AREAS[k] && v > 0).map(([k, v]) => [k, Math.min(v, AREAS[k].bossHp)]));
  delete s.invert; delete s.contracts; delete s.weapon;
  refreshDaily(s);
  return s;
}
export const level = (s, id) => s.lv[id] || 0;
export const price = (s, id) => Math.round(NODE[id].cost * NODE[id].grow ** level(s, id) / 5) * 5;
export function missing(s, id) {
  if (s.admin) return [];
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

// Three challenges a day, one per playstyle, the same for the whole local day.
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function refreshDaily(s, day = today()) {
  if (s.daily?.day === day && s.daily.items?.length === 3) return false;
  const last = s.daily, before = new Date(day + 'T12:00'); before.setDate(before.getDate() - 1);
  if (!last || !last.items?.every(i => i.done) || last.day !== today(before)) s.streak = 0;
  let h = 7; for (const c of day) h = Math.imul(h, 31) + c.charCodeAt(0) >>> 0;
  s.daily = { day, items: Object.entries(DAILIES).map(([role, pool], i) => { const [text, key, n] = pool[Math.floor((h >>> 3) + i * 7) % pool.length]; return { role, text, key, n, have: 0, done: false, pay: Math.round(90 * AREAS[s.open - 1].pay ** 2 * s.open / 5) * 5 }; }) };
  return true;
}
export const dailyText = i => i.text.replace('{n}', i.n.toLocaleString('en-US'));
function playDaily(s, count, lines) {
  let done = 0;
  for (const i of s.daily.items) if (!i.done) { i.have = Math.min(i.n, i.have + Math.floor(count[i.key] || 0)); if (i.have >= i.n) { i.done = true; done++; lines.push(['Daily: ' + dailyText(i), i.pay]); } }
  if (done && s.daily.items.every(i => i.done)) { s.streak++; lines.push([`All three dailies, day ${s.streak}`, Math.round(s.daily.items[0].pay * (1 + 0.25 * Math.min(8, s.streak)))]); }
}

// Applies a finished flight to the save and returns the receipt.
export function settle(s, r, day) {
  refreshDaily(s, day);
  const lines = r.lines.slice();
  playDaily(s, r.count, lines);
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
  const base = Math.round((8 + c.dist * 0.006 + c.kills * 1.2 + c.tricks * 1.4 + (c.rings || 0)) * [1, 1.6, 2.6, 4][r.area]), gained = Math.round(base * (aim && flown.line && flown.line !== aim.line ? 0.5 : 1));
  s.xp[s.plane] = (s.xp[s.plane] || 0) + base; addResearch(s, gained);
  const research = { gained, half: gained < base, target: aim, done: aim && !s.research, have: aim ? s.rp[aim.id] : s.spare, mastered: mastery(s, s.plane) > before ? mastery(s, s.plane) : 0 };
  return { lines, total, record, unlocked, research };
}
