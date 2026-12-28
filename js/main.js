// Input, screens and the game loop.
import { AREAS, NODES, NODE, BRANCHES, WEAPONS, PLANES, PLANE, LINES } from './data.js';
import { Flight, DT, stats, treeLevels, clamp } from './sim.js';
import { load, level, price, missing, canBuy, buy, affordable, contractText, settle, fresh, owns, planeNeeds, researched, setResearch, canBuyPlane, buyPlane, mastery } from './progress.js';
import { View, goal, paint } from './render.js';
import { play, wake, sound } from './audio.js';

const $ = id => document.getElementById(id), KEY = 'flight-fight', esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const num = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.round(n).toLocaleString('en-US');
let save, flight, mode = 'hangar', tab = 'planes', sel = 'band', pick = 'tub', acc = 0, prev = 0, toastT = 0, hintT = 0;
const view = new View($('view'));
const inp = { angle: null, charge: false, aim: null, fire: false, trick: false }, keys = {}, ptr = { x: 0, y: 0, down: false, touch: false, id: null };

const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} };
const local = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

// ---------- hangar ----------
function style() {
  const T = treeLevels(save.lv), top = BRANCHES.filter(b => b.style && T[b.id]).sort((a, b) => T[b.id] - T[a.id]);
  if (!top.length) return 'Rookie';
  if (top.length === 3 && T[top[2].id] > T[top[0].id] * 0.7) return 'All-rounder';
  return top[1] && T[top[1].id] > T[top[0].id] * 0.6 ? top[0].style + ' and ' + top[1].style.toLowerCase() : top[0].style;
}
function hangar() {
  mode = 'hangar'; document.body.className = 'hangar'; $('sheet').hidden = true; $('contracts').hidden = true; $('contractsBtn').setAttribute('aria-expanded', 'false');
  flight = new Flight(save); view.reset(); shop();
}
function shop() {
  $('money').textContent = num(save.money);
  $('areas').innerHTML = AREAS.map((a, i) => `<button id="area-${i}" data-area="${i}" aria-pressed="${i === save.area}" ${i >= save.open ? 'disabled' : ''}>${esc(a.name)}<small>${i >= save.open ? 'Beat ' + esc(AREAS[i - 1].boss) : 'Best ' + save.best[i] + ' m'}</small></button>`).join('');
  const ready = PLANES.filter(p => canBuyPlane(save, p.id)).length + (!save.research && PLANES.some(p => !owns(save, p.id) && !researched(save, p.id) && !planeNeeds(save, p.id).length) ? 1 : 0);
  $('tabs').innerHTML = `<button id="tab-planes" role="tab" data-tab="planes" aria-selected="${tab === 'planes'}" style="--c:var(--deep)">Planes${ready ? `<em>${ready}</em>` : ''}</button>` + BRANCHES.map(b => { const n = affordable(save, b.id); return `<button id="tab-${b.id}" role="tab" data-tab="${b.id}" aria-selected="${b.id === tab}" style="--c:var(--${b.id})">${b.name}${n ? `<em aria-label="${n} you can afford">${n}</em>` : ''}</button>`; }).join('');
  if (tab === 'planes') return hangarTree();
  const list = NODES.filter(n => n.branch === tab), cols = Math.max(...list.map(n => n.col)) + 1, grid = $('grid');
  grid.style.setProperty('--c', `var(--${tab})`); grid.style.gridTemplateColumns = `repeat(${cols},minmax(128px,1fr))`; grid.style.gridTemplateRows = 'repeat(3,minmax(78px,1fr))';
  grid.innerHTML = '<svg aria-hidden="true"></svg>' + list.map(n => {
    const lv = level(save, n.id), full = lv >= n.max, lock = missing(save, n.id).length;
    return `<button id="node-${n.id}" class="node ${full ? 'max' : lock ? 'locked' : canBuy(save, n.id) ? 'can' : ''} ${sel === n.id ? 'sel' : ''}" data-node="${n.id}" style="grid-area:${n.row + 1}/${n.col + 1}">${n.name}<span class="${full || lock ? '' : 'coin'}">${full ? 'Maxed' : lock ? 'Locked' : num(price(save, n.id))}</span><span class="pips" aria-label="Level ${lv} of ${n.max}">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(n.max - lv)}</span></button>`;
  }).join('');
  detail(); wires();
}
const wire = (a, b, on) => { const x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + a.offsetHeight / 2, x2 = b.offsetLeft, y2 = b.offsetTop + b.offsetHeight / 2; return `<path class="${on ? 'on' : ''}" d="M${x1} ${y1}H${x2 - 13}V${y2}H${x2}"/>`; };
function hangarTree() {
  const grid = $('grid'), rows = Object.keys(LINES);
  grid.style.setProperty('--c', 'var(--deep)'); grid.style.gridTemplateColumns = 'repeat(6,minmax(136px,1fr))'; grid.style.gridTemplateRows = 'repeat(3,minmax(116px,1fr))';
  grid.innerHTML = '<svg aria-hidden="true"></svg>' + PLANES.map(p => {
    const own = owns(save, p.id), lock = planeNeeds(save, p.id).length, done = researched(save, p.id), rp = save.rp[p.id] || 0, m = mastery(save, p.id);
    const state = own ? (save.plane === p.id ? 'Flying now' : 'Owned') : lock ? 'Locked' : done ? num(p.cost) : save.research === p.id ? `Research ${rp}/${p.rp}` : rp ? `Paused ${rp}/${p.rp}` : 'Research ' + num(p.rp);
    return `<button id="plane-${p.id}" class="node plane ${save.plane === p.id ? 'max' : lock ? 'locked' : canBuyPlane(save, p.id) || save.research === p.id ? 'can' : ''} ${pick === p.id ? 'sel' : ''}" data-plane="${p.id}" style="--c:var(--${p.line || 'deep'});grid-area:${p.line ? rows.indexOf(p.line) + 1 : 2}/${p.rank + 1}"><canvas width="220" height="96" aria-hidden="true"></canvas>${p.name}<span class="${done && !own && !lock ? 'coin' : ''}">${state}</span>${own ? `<span class="pips" aria-label="Mastery ${m} of 5">${'<i class="on"></i>'.repeat(m)}${'<i></i>'.repeat(5 - m)}</span>` : `<span class="pips bar"><i style="width:${rp / (p.rp || 1) * 100}%"></i></span>`}</button>`;
  }).join('');
  for (const p of PLANES) { const g = $('plane-' + p.id).querySelector('canvas').getContext('2d'); g.translate(108, 58); g.scale(24, 24); if (planeNeeds(save, p.id).length) g.globalAlpha = 0.5; paint(g, p.id, {}, 0, false, true); }
  planeDetail(); wires();
}
function planeDetail() {
  const p = PLANE[pick], own = owns(save, pick), need = planeNeeds(save, pick), done = researched(save, pick), m = mastery(save, pick), aim = PLANE[save.research];
  const about = p.line ? `Rank ${p.rank} ${LINES[p.line].name.toLowerCase()}: ${LINES[p.line].trait}.` : 'Where every career starts. No bonuses, but it floats.';
  const info = own ? (m < 5 ? `Mastery ${m} of 5. Fly it to improve its bonuses.` : 'Fully mastered.') : done ? 'Researched and ready to buy.' : save.research === pick ? 'Every flight adds research. Planes from the same line, and the Bathtub, count in full. Others count half.' : aim ? `You are researching ${aim.name}.` : save.spare ? `${num(save.spare)} saved research points go to the plane you pick.` : 'Pick a plane, then fly to research it.';
  $('detail').innerHTML = `<div><h2>${p.name}</h2><p>${esc(about)}</p>${!own && need.length ? `<p class="need">First ${esc(need.join(' and '))}</p>` : `<p>${esc(info)}</p>`}</div>`
    + (own ? (save.plane === pick ? '' : '<button id="usePlane" class="go">Choose</button>') : need.length ? '' : done ? `<button id="buyPlane" class="go coin" ${canBuyPlane(save, pick) ? '' : 'disabled'}>${num(p.cost)}</button>` : save.research === pick ? '' : '<button id="research" class="go">Research</button>');
}
function planeAction(id) {
  if (id === 'research') { if (!setResearch(save, pick)) return play('no'); play('charge'); }
  if (id === 'usePlane') { save.plane = pick; play('charge'); }
  if (id === 'buyPlane') { if (!buyPlane(save, pick)) return play('no'); play('win'); }
  store(); flight = new Flight(save); if (id !== 'research') view.burst(0, flight.S.height, ['#ffc93c', '#fff', '#f2543d'], 26, 11, 0.4); shop(); $('plane-' + pick).focus({ preventScroll: true });
}
function wires() {
  const grid = $('grid'), svg = grid.querySelector('svg'); if (!svg) return;
  if (tab === 'planes') { svg.innerHTML = PLANES.filter(p => p.prev).map(p => wire($('plane-' + p.prev), $('plane-' + p.id), owns(save, p.prev))).join(''); return; }
  svg.innerHTML = NODES.filter(n => n.branch === tab).flatMap(n => Object.entries(n.req).filter(([k]) => NODE[k].branch === tab).map(([k, v]) => {
    const a = $('node-' + k), b = $('node-' + n.id), x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + a.offsetHeight / 2, x2 = b.offsetLeft, y2 = b.offsetTop + b.offsetHeight / 2;
    // same-column links run between top and bottom edges
    if (x2 < x1) { const x = a.offsetLeft + a.offsetWidth / 2, down = y2 > y1; return `<path class="${level(save, k) >= v ? 'on' : ''}" d="M${x} ${down ? y1 + 39 : y1 - 39}V${down ? y2 - 39 : y2 + 39}"/>`; }
    const m = x2 - 13; return `<path class="${level(save, k) >= v ? 'on' : ''}" d="M${x1} ${y1}H${m}V${y2}H${x2}"/>`;
  })).join('');
}
function detail() {
  const n = NODE[sel], lv = level(save, sel), need = missing(save, sel), full = lv >= n.max, gun = WEAPONS[sel];
  const S = stats(save.lv, save.weapon, save.plane, mastery(save, save.plane)), info = tab === 'dist' ? `Launch speed ${Math.round(S.v0 * 3.6)} km/h, weight ${Math.round(S.mass * 100)} kg` : tab === 'guns' ? `Equipped: ${WEAPONS[save.weapon].name}` : tab === 'tricks' ? `Holds ${S.pocket} trick charges` : 'Style: ' + style();
  $('detail').innerHTML = `<div><h2>${n.name}${n.max > 1 ? ` <small>${lv}/${n.max}</small>` : ''}</h2><p>${esc(n.text)}</p>${need.length && !full ? `<p class="need">Needs ${esc(need.join(', '))}</p>` : `<p>${esc(info)}</p>`}</div>`
    + (gun && lv ? `<button id="equip" class="small">${save.weapon === sel ? 'Unequip' : 'Equip'}</button>` : '')
    + (full ? '' : `<button id="buy" class="go coin" ${canBuy(save, sel) ? '' : 'disabled'}>${num(price(save, sel))}</button>`);
}
function purchase(id) {
  if (!buy(save, id)) return play('no');
  if (WEAPONS[id] && level(save, id) === 1) save.weapon = id;
  play('buy'); store(); const p = flight.p.y; flight = new Flight(save); view.burst(0, flight.S.height, ['#ffc93c', '#fff', '#f2543d'], 16, 9, 0.4); shop(); $('node-' + id)?.focus({ preventScroll: true });
}
function contracts() {
  $('contracts').innerHTML = `<ul>${save.contracts.map(c => `<li><span>${esc(contractText(c))}</span><b class="coin">${num(c.pay)}</b></li>`).join('')}</ul><button id="wipe" class="small">Start over</button>`;
}
$('shop').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; wake(); const d = b.dataset;
  if (d.area) { save.area = +d.area; store(); flight = new Flight(save); shop(); }
  else if (d.tab) { tab = d.tab; if (tab !== 'planes') sel = (NODES.find(n => n.branch === tab && canBuy(save, n.id)) || NODES.find(n => n.branch === tab)).id; $('tree').scrollTo(0, 0); shop(); $('tab-' + tab).focus({ preventScroll: true }); }
  else if (d.node) { if (sel === d.node && canBuy(save, sel)) purchase(sel); else { sel = d.node; document.querySelectorAll('.node').forEach(n => n.classList.toggle('sel', n === b)); detail(); } }
  else if (d.plane) { pick = d.plane; document.querySelectorAll('.node').forEach(n => n.classList.toggle('sel', n === b)); planeDetail(); }
  else if (['research', 'usePlane', 'buyPlane'].includes(b.id)) planeAction(b.id);
  else if (b.id === 'buy') purchase(sel);
  else if (b.id === 'equip') { save.weapon = save.weapon === sel ? 'pea' : sel; store(); flight = new Flight(save); detail(); }
  else if (b.id === 'fly') takeoff();
  else if (b.id === 'soundBtn') { save.mute = !save.mute; mute(); store(); }
  else if (b.id === 'contractsBtn') { const h = $('contracts'); h.hidden = !h.hidden; b.setAttribute('aria-expanded', !h.hidden); contracts(); }
  else if (b.id === 'wipe') { if (b.dataset.sure) { save = load(fresh()); mute(); store(); tab = 'planes'; sel = 'band'; pick = 'tub'; hangar(); } else { b.dataset.sure = 1; b.textContent = 'Erase all progress? Press again'; } }
});
const mute = () => { sound.muted = save.mute; $('soundBtn').textContent = save.mute ? 'Sound off' : 'Sound on'; };

// ---------- flight ----------
function takeoff() {
  wake(); mode = 'fly'; document.body.className = 'aiming'; $('sheet').hidden = true; flight = new Flight(save); view.reset(); view.best = save.best[save.area]; acc = 0;
  Object.assign(inp, { angle: null, charge: false, aim: null, fire: false, trick: false }); ptr.down = false; for (const k in keys) keys[k] = false;
  $('fuelBox').hidden = !flight.S.fuel; $('toast').textContent = ''; document.activeElement?.blur();
  hint(ptr.touch || matchMedia('(pointer:coarse)').matches ? 'Press and hold. Drag to aim, let go in the yellow zone.' : 'Aim with the mouse, hold to charge, let go in the yellow zone.', 99);
}
const hint = (t, s) => { $('hint').textContent = t; hintT = s; }, toast = (t, s = 1.3) => { $('toast').textContent = t; toastT = s; };
function finish() {
  const r = flight.result(), res = settle(save, r); store(); mode = 'result'; ptr.down = false; $('hint').textContent = ''; $('toast').textContent = '';
  const q = res.research; if (q.done) { tab = 'planes'; pick = q.target.id; }
  const study = `<p class="${q.done ? 'new' : ''}">${q.done ? esc(q.target.name) + ' is researched. You can buy it now.' : `+${num(q.gained)} research${q.half ? ' (half, other plane line)' : ''}${q.target ? ', ' + esc(q.target.name) + ' ' + q.have + '/' + q.target.rp : ', saved until you pick a plane'}`}</p>${q.mastered ? `<p>${esc(PLANE[save.plane].name)} reached mastery ${q.mastered}.</p>` : ''}`;
  const bossLeft = flight.boss && !r.bossDown ? `<p class="new">${esc(flight.area.boss)} has ${Math.max(1, Math.ceil(r.bossHp / flight.area.bossHp * 100))}% health left. The damage stays for your next flight.</p>` : '';
  $('sheet').innerHTML = `<h2 id="sheetTitle">${r.bossDown ? esc(flight.area.boss) + ' is beaten!' : res.record ? 'New best, ' + Math.floor(r.count.dist) + ' m' : 'Flew ' + Math.floor(r.count.dist) + ' m'}</h2>
    ${res.unlocked ? `<p class="new">${esc(res.unlocked)} is open, with better pay and new upgrades.</p>` : save.won && r.bossDown && r.area === 3 ? '<p class="new">You beat the whole game. Keep flying to max out every tree.</p>' : ''}${bossLeft}
    <dl>${res.lines.map(l => `<dt>${esc(l[0])}</dt><dd>${num(l[1])}</dd>`).join('')}<dt class="sum">Earned</dt><dd class="sum">${num(res.total)}</dd></dl>${study}
    <div class="row"><button id="again" class="small">Fly again</button><button id="toShop" class="go">Upgrade</button></div>`;
  $('sheet').hidden = false; $('toShop').focus(); if (r.bossDown || res.record) play('win');
}
function pause() {
  if (mode !== 'fly') return; mode = 'pause'; ptr.down = false; for (const k in keys) keys[k] = false;
  $('sheet').innerHTML = `<h2 id="sheetTitle">Paused</h2><p>Hold the mouse button or a finger to shoot where you point.</p><p>Space or the Trick button does a trick. You earn charges over time and from kills.</p><p>Keyboard: up and down aim the launch, hold Space to charge. In the air, F shoots at the nearest target.</p><div class="row"><button id="quit" class="small">Back to hangar</button><button id="resume" class="go">Resume</button></div>`;
  $('sheet').hidden = false; $('resume').focus();
}
$('sheet').addEventListener('click', e => {
  const id = e.target.closest('button')?.id;
  if (id === 'again') takeoff();
  if (id === 'toShop' || id === 'quit') { if (mode === 'pause' && flight.phase !== 'aim') { finish(); } else hangar(); }
  if (id === 'resume') { mode = 'fly'; $('sheet').hidden = true; }
});
$('pause').addEventListener('click', pause);
$('trick').addEventListener('pointerdown', e => { e.preventDefault(); inp.trick = true; });
addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

const canvas = $('view');
canvas.addEventListener('pointerdown', e => {
  if (e.button === 2) { inp.trick = true; return; }
  if (mode !== 'fly' || ptr.down) return; wake(); try { canvas.setPointerCapture(e.pointerId); } catch {}
  Object.assign(ptr, { x: e.clientX, y: e.clientY, down: true, touch: e.pointerType === 'touch', id: e.pointerId, moved: true });
});
canvas.addEventListener('pointermove', e => { if (ptr.down && e.pointerId !== ptr.id) return; Object.assign(ptr, { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch', moved: true }); });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (e.pointerId === ptr.id) ptr.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (mode !== 'fly' || e.ctrlKey || e.metaKey) { if (mode === 'pause' && e.code === 'Escape') $('resume').click(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'Space' && flight.phase === 'air') inp.trick = true;
  if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
addEventListener('keyup', e => { keys[e.code] = false; });

function controls(dt) {
  if (!view.cam) view.follow(flight, mode, 0);
  const f = flight, p = f.p, up = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
  const dx = ptr.x - view.sx(p.x), dy = view.sy(p.y) - ptr.y;
  if (f.phase === 'aim') {
    if (up) { inp.angle = clamp((inp.angle ?? f.angle) + up * dt * 0.8, 0.05, 1.3); ptr.moved = false; }
    else if (ptr.moved && Math.hypot(dx, dy) > 12) inp.angle = dx > 0 ? Math.atan2(dy, dx) : 1.3;
    inp.charge = ptr.down || !!keys.Space; inp.fire = false; return;
  }
  const near = keys.KeyF && f.target(85);
  if (near) { inp.aim = f.lead(near); inp.fire = true; }
  else { inp.fire = ptr.down || !!keys.KeyF; if (ptr.down || !ptr.touch) inp.aim = Math.atan2(dy, dx); }
}
function events() {
  const f = flight, p = f.p, V = view, y = p.y + 4;
  for (const e of f.events) {
    switch (e.type) {
      case 'launch': document.body.className = 'flying'; ptr.down = false; play('launch'); if (e.grade === 'perfect') { play('perfect'); V.shake = 9; } toast({ perfect: 'Perfect launch!', good: 'Good launch', soft: 'Soft launch', late: 'Too late, the band slipped' }[e.grade]); V.burst(0, f.S.height, ['#fff', '#ffc93c'], 18, 16);
        hint(save.runs < 4 ? (ptr.touch ? 'Hold a finger on targets to shoot. Tap Trick for a bonus.' : 'Hold the mouse button to shoot. Space does a trick.') : '', 6); break;
      case 'shot': play(e.gun); break;
      case 'arc': play('arc'); V.add({ k: 'bolt', x: p.x, y: p.y, path: e.path, life: 0.13 }); break;
      case 'hit': play('hit'); if (e.crit) V.text(e.x, e.y + 2, 'Lucky!', '#ffc93c', 17); V.burst(e.x, e.y, ['#fff'], 2, 8, 0.4); break;
      case 'boom': play('boom'); V.add({ k: 'wave', x: e.x, y: e.y, r: e.r, col: '#ffb84d', life: 0.35 }); break;
      case 'kill': play('kill'); V.burst(e.x, e.y, e.kind === 'balloon' ? ['#f2543d', '#ffc93c', '#fff'] : ['#ff9a3d', '#3f5560', '#ffd95c'], e.kind === 'boss' ? 70 : 13, e.kind === 'boss' ? 34 : 15); V.text(e.x, e.y + 2, '+' + num(e.gold), '#ffd95c', 22); if (e.kind === 'boss') { V.shake = 24; toast(f.area.boss + ' is beaten!', 2.6); play('win'); } break;
      case 'trick': play('trick'); V.text(p.x, y, e.name + ' +' + num(e.gold), '#ffd95c', 25); break;
      case 'saw': V.add({ k: 'wave', x: p.x, y: p.y, r: e.r, col: '#e4eef0', life: 0.3 }); break;
      case 'spin': play('spin'); break;
      case 'charge': play('charge'); break;
      case 'coin': play('coin'); break;
      case 'ring': play('ring'); toast('Bullseye! +' + num(e.gold)); V.burst(p.x, p.y, ['#ffc93c', '#fff'], 30, 24); break;
      case 'bounce': play('bounce'); V.burst(p.x, p.y - 1, [f.area.pal.near, '#fff'], 10, 10); break;
      case 'touch': toast(e.how === 'Belly flop' ? 'Belly flop' : e.how + ' landing'); play('bounce'); V.burst(p.x, p.y - 1, [f.area.pal.near, f.area.pal.soil], 16, 13); break;
      case 'hurt': play('hurt'); V.shake = 9; V.text(p.x, y, 'Slowed', '#ff9a8a', 20); break;
      case 'block': play('charge'); V.text(p.x, y, 'Blocked', '#a7f3ff', 20); break;
      case 'engine': play('engine'); V.text(p.x, y, 'Engine on', '#fff', 20); break;
      case 'dry': V.text(p.x, y, 'Out of fuel', '#fff', 20); break;
      case 'nitro': play('nitro'); V.shake = 8; V.text(p.x, y, 'Panic nitro!', '#8ff0ff', 24); break;
      case 'boss': play('boss'); toast(f.area.boss, 2.2); hint('Shoot it, out-trick it, or outrun it by reaching ' + goal(f) + ' m.', 7); break;
      case 'outrun': V.text(p.x, y + 4, 'Outrun!', '#ffd95c', 30); break;
    }
  }
  f.events.length = 0;
}
let shown = {};
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } };
function hud(dt) {
  const f = flight, S = f.S; put('earned', num(f.earned)); put('combo', f.combo > 1 ? 'x' + f.mult.toFixed(1) + ' combo ' + f.combo : '');
  if (f.boss && !f.bossDown) { put('trackText', f.area.boss + ' ' + Math.ceil(f.boss.hp / f.boss.max * 100) + '%'); $('trackFill').style.width = Math.max(0, f.boss.hp / f.boss.max * 100) + '%'; }
  else { put('trackText', f.bossDown ? Math.floor(f.count.dist) + ' m' : Math.floor(f.count.dist) + ' of ' + f.area.bossAt + ' m to boss'); $('trackFill').style.width = Math.min(100, f.count.dist / f.area.bossAt * 100) + '%'; }
  if (S.fuel) $('fuel').style.width = f.p.fuel / S.fuel * 100 + '%';
  const pip = f.charges + '/' + S.pocket; if (shown.pip !== pip) { shown.pip = pip; $('pips').innerHTML = '<b class="on"></b>'.repeat(f.charges) + '<b></b>'.repeat(S.pocket - f.charges); $('trick').classList.toggle('empty', !f.charges); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').textContent = '';
  if (hintT > 0 && (hintT -= dt) <= 0) $('hint').textContent = '';
}
function frame(now) {
  const dt = Math.min(0.05, (now - prev) / 1000 || 0); prev = now;
  if (mode === 'fly') {
    controls(dt); acc += dt;
    while (acc >= DT) { acc -= DT; flight.step(inp); inp.trick = false; }
    events(); hud(dt); if (flight.over) finish();
  }
  view.draw(flight, save, mode, mode === 'pause' ? 0 : dt, mode === 'fly' ? ptr : null);
  requestAnimationFrame(frame);
}
function start(d) {
  save = load(d && d.v === 1 ? d : local()); pick = save.research || save.plane; mute(); hangar();
  new ResizeObserver(wires).observe($('grid')); document.fonts?.ready.then(wires); requestAnimationFrame(frame);
  if (location.hash === '#debug') window.game = { get save() { return save; }, set save(s) { save = load(s); hangar(); }, get flight() { return flight; }, view };
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => save);
if (hot?.ready) hot.ready(start); else start(hot?.data);
