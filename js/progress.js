// Save data, shop rules and contracts. No DOM.
import { NODES, NODE, AREAS, CONTRACTS } from './data.js';
export const fresh = () => ({ v: 1, money: 0, lv: {}, weapon: 'pea', area: 0, open: 1, bossHp: {}, best: [0, 0, 0, 0], runs: 0, contracts: [], tier: 0, done: 0, mute: false, won: false });

export function load(raw) {
  const s = fresh();
  if (raw && raw.v === 1) {
    Object.assign(s, raw);
    s.lv = Object.fromEntries(Object.entries(raw.lv || {}).filter(([k]) => NODE[k]).map(([k, v]) => [k, Math.min(v | 0, NODE[k].max)]));
    s.contracts = (raw.contracts || []).filter(c => CONTRACTS.some(d => d.id === c.id));
    if (!Number.isFinite(s.money)) s.money = 0;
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
  fillContracts(s, rnd);
  return { lines, total, record, unlocked };
}
