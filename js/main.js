// Input, screens and the game loop.
import { AREAS, NODES, NODE, ROLES, PLANES, PLANE, PERKS, painted } from './data.js';
import { Flight, DT, TUNING, OUTRUN, TRICKS, clamp, figures } from './flight.js';
import { load, level, price, missing, canBuy, buy, affordable, dailyText, refreshDaily, settle, restart, adminSave, GOLD_MODE, owns, planeNeeds, researched, setResearch, canBuyPlane, buyPlane, mastery } from './progress.js';
import { World } from './scene.js';
import { Sheet } from './sheet.js';
import { play, wake, sound, flightSound } from './audio.js';

const $ = id => document.getElementById(id), KEY = 'flight-fight', esc = s => String(s).replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const num = n => n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.round(n).toLocaleString('en-US');
const TABS = [['planes', 'Planes', 'dark'], ['dist', 'Distance', 'dist'], ['guns', 'Shooting', 'guns'], ['tricks', 'Tricks', 'tricks'], ['mix', 'Combos', 'mix'], ['daily', 'Daily', 'dark']];
let save, flight, world, turn, mode = 'hangar', tab = 'planes', sel = 'band', pick = 'tub', acc = 0, prev = 0, toastT = 0, hintT = 0, told = {};
const keys = {}, touch = { x: 0, y: 0, fire: false, boost: false, on: matchMedia('(pointer:coarse)').matches }; let trickTap = null;
let real = null;   // the player's own save while admin mode is on
const ADMIN = KEY + '-admin';
const store = () => { try { localStorage.setItem(save.admin ? ADMIN : KEY, JSON.stringify(save)); } catch {} };
const local = (key = KEY) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

// ---------- hangar ----------
function hangar() {
  if (save.admin) save.money = GOLD_MODE;
  mode = 'hangar'; document.body.className = 'hangar'; $('sheet').hidden = $('turn').hidden = true; if (refreshDaily(save)) store();
  flight = new Flight(save); world.start(flight); shop();
}
const pips = (n, m, name) => `<span class="pips" aria-label="${name} ${n} of ${m}">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(m - n)}</span>`;
const SHAPES = { fighter: 'M50 2L54 26 58 40 88 60V67L59 64 60 76 74 86V91L54 87H46L26 91V86L40 76 41 64 12 67V60L42 40 46 26Z', strike: 'M50 2L55 20 60 34 97 48V57L60 56 59 74 76 86V92L54 88H46L24 92V86L41 74 40 56 3 57V48L40 34 45 20Z', turboprop: 'M36 6H64V9H54L55 32 96 34V45L55 48 52 78 68 81V88L50 90 32 88V81L48 78 45 48 4 45V34L45 32 46 9H36Z' };
const BANDS = { fighter: 'M76 52L88 60V67L76 66ZM24 52L12 60V67L24 66Z', strike: 'M84 43L97 48V57H84ZM16 43L3 48V57H16Z', turboprop: 'M82 33L96 34V45L82 46ZM18 33L4 34V45L18 46Z' };
const icon = p => `<svg viewBox="0 0 100 94" aria-hidden="true"><path d="${SHAPES[p.frame]}" fill="${p.base}" stroke="#17232b" stroke-width="2.5"/><path d="${BANDS[p.frame]}" fill="${p.stripe}"/><path d="M48 24H52V80H48Z" fill="${p.stripe}"/></svg>`;
function shop() {
  if (save.admin) save.money = GOLD_MODE; $('money').textContent = save.admin ? 'Unlimited' : num(save.money); $('adminBtn').hidden = !save.admin; $('twist').textContent = AREAS[save.area].twist;
  $('areas').innerHTML = AREAS.map((a, i) => `<button id="area-${i}" data-area="${i}" aria-pressed="${i === save.area}" ${i >= save.open ? 'disabled' : ''}>${a.name}<small>${i >= save.open ? 'Beat ' + AREAS[i - 1].boss : 'Best ' + num(save.best[i]) + ' m'}</small></button>`).join('');
  const count = { planes: PLANES.filter(p => canBuyPlane(save, p.id)).length + (!save.research && PLANES.some(p => !owns(save, p.id) && !researched(save, p.id) && !planeNeeds(save, p.id).length) ? 1 : 0), daily: 0 };
  $('tabs').innerHTML = TABS.map(([id, name, c]) => { const n = count[id] ?? affordable(save, id); return `<button id="tab-${id}" role="tab" data-tab="${id}" aria-selected="${id === tab}" style="--c:var(--${c})">${name}${n ? `<em aria-label="${n} ready">${n}</em>` : ''}</button>`; }).join('');
  const grid = $('grid'); grid.className = tab === 'planes' || tab === 'daily' ? 'list' : ''; grid.style.cssText = '';
  if (tab === 'planes') return planes(grid); if (tab === 'daily') return daily(grid);
  const list = NODES.filter(n => n.branch === tab), cols = Math.max(...list.map(n => n.col)) + 1;
  grid.style.cssText = `--c:var(--${tab});grid-template-columns:repeat(${cols},minmax(124px,1fr));grid-template-rows:repeat(3,minmax(76px,1fr))`;
  grid.innerHTML = '<svg class="wires" aria-hidden="true"></svg>' + list.map(n => {
    const lv = level(save, n.id), full = lv >= n.max, lock = missing(save, n.id).length;
    return `<button id="node-${n.id}" class="node ${full ? 'max' : lock ? 'locked' : canBuy(save, n.id) ? 'can' : ''} ${sel === n.id ? 'sel' : ''}" data-node="${n.id}" style="grid-area:${n.row + 1}/${n.col + 1};align-self:center"><b>${n.name}</b><span class="${full || lock ? '' : 'coin'}">${full ? 'Maxed' : lock ? 'Locked' : num(price(save, n.id))}</span>${pips(lv, n.max, 'Level')}</button>`;
  }).join('');
  detail(); wires();
}
function card(p) {
  const own = owns(save, p.id), lock = planeNeeds(save, p.id).length, done = researched(save, p.id), rp = save.rp[p.id] || 0, on = save.plane === p.id;
  const state = own ? (on ? 'Flying now' : 'Owned') : lock ? 'Locked' : done ? num(p.cost) : (rp || save.research === p.id) ? `${save.research === p.id ? 'Research' : 'Paused'} ${rp}/${p.rp}` : `Research ${num(p.rp)}`;
  return `<button id="plane-${p.id}" class="node ${on ? 'max' : lock ? 'locked' : canBuyPlane(save, p.id) || save.research === p.id ? 'can' : ''} ${pick === p.id ? 'sel' : ''}" data-plane="${p.id}">${icon(painted(p, save.area))}<b>${p.name}</b><small>${p.line ? perk(p).split(':')[0] : 'All by hand'}</small><span class="${done && !own && !lock ? 'coin' : ''}">${state}</span>${own ? pips(mastery(save, p.id), 5, 'Mastery') : `<span class="bar"><i style="width:${rp / (p.rp || 1) * 100}%"></i></span>`}</button>`;
}
function planes(grid) {
  grid.innerHTML = ['guns', 'tricks', 'dist'].map(r => { const R = ROLES[r]; return `<section class="line" style="--c:var(--${r})"><h2>${R.planes}: easy ${R.name.toLowerCase()}</h2><p>${R.easy} Pays more for ${R.pays}.</p><div class="cards">${PLANES.filter(p => p.line === r).map(card).join('')}</div></section>`; }).join('') + `<section class="line" style="--c:var(--dark)"><h2>Trainer</h2><p>No help and no bonuses. You do all three jobs yourself.</p><div class="cards">${card(PLANE.tub)}</div></section>`;
  planeDetail();
}
const STATS = [['range', 'Range', v => (v / 1000).toFixed(1) + ' km', 'dist'], ['damage', 'Damage a second', v => num(v), 'guns'], ['aim', 'Auto-aim width', v => Math.round(v) + '\u00b0', 'guns'], ['trick', 'Trick gold', v => 'x' + v.toFixed(1), 'tricks'], ['ring', 'Ring size', v => Math.round(v) + ' m', 'tricks']];
// Side-by-side numbers for two planes with the upgrades you have now
function compare(from, to) {
  const a = figures(save, from), b = figures(save, to), line = PLANE[to].line;
  return `<ul class="stats">${STATS.map(([k, name, show, role]) => { const x = show(a[k]), y = show(b[k]), up = Math.round((b[k] / a[k] - 1) * 100), own = role === line; return `<li class="${own ? 'key' : ''}"><span>${name}</span><b>${x === y ? y : x + ' \u2192 ' + y}</b>${x === y || from === to ? '' : `<i class="${up < 0 ? 'down' : ''}">${up > 0 ? '+' : ''}${up}%</i>`}</li>`; }).join('')}</ul>`;
}
const reachNote = (from, to) => { const A = AREAS[save.area], a = figures(save, from).range, b = figures(save, to).range; return b >= A.bossAt && a < A.bossAt ? `Far enough to reach ${A.boss}, which ${PLANE[from].name} can't do without help.` : ''; };
const perk = p => p.line ? PERKS[p.line][p.rank - 1] : 'No built-in help';
function planeDetail() {
  const p = PLANE[pick], own = owns(save, pick), need = planeNeeds(save, pick), done = researched(save, pick), m = mastery(save, pick), aim = PLANE[save.research];
  const info = own ? (m < 5 ? `Mastery ${m} of 5. Fly it to improve its bonuses.` : 'Fully mastered.') : done ? 'Researched and ready to buy.' : save.research === pick ? 'Every flight adds research. Planes from another line add half.' : aim ? `You are researching ${aim.name} now.` : save.spare ? `${num(save.spare)} saved research points go to the plane you pick.` : 'Pick a plane to research, then fly.';
  $('detail').innerHTML = `<div><h2>${p.name}${save.plane === pick ? '' : ` <small>compared with ${PLANE[save.plane].name}</small>`}</h2><p><strong class="perk">${perk(p)}</strong></p>${compare(save.plane, pick)}<p class="${!own && need.length ? 'need' : ''}">${esc(!own && need.length ? 'First ' + need.join(' and ') : reachNote(save.plane, pick) || info)}</p></div><span class="acts"><button id="inspect" class="small">Inspect</button>`
    + (own ? (save.plane === pick ? '' : '<button id="usePlane" class="go">Choose</button>') : need.length ? '' : done ? `<button id="buyPlane" class="go coin" ${canBuyPlane(save, pick) ? '' : 'disabled'}>${num(p.cost)}</button>` : save.research === pick ? '' : '<button id="research" class="go">Research</button>') + '</span>';
}
function reveal(from) {
  const p = PLANE[pick]; $('sheet').innerHTML = `<h2 id="sheetTitle">${p.name} is yours</h2><p>${ROLES[p.line].planes}, rank ${p.rank}. New: <strong class="perk">${perk(p)}</strong></p>${compare(from, pick)}<p>${reachNote(from, pick)}</p><div class="row"><button id="shut">Back to hangar</button><button id="again" class="go">Fly it</button></div>`; $('sheet').hidden = false; $('again').focus();
}
function daily(grid) {
  grid.innerHTML = save.daily.items.map(i => `<div class="daily" style="--c:var(--${i.role})"><div><small>${ROLES[i.role].name}</small><br>${dailyText(i)}</div><b class="coin">${num(i.pay)}</b><span class="bar"><i style="width:${i.have / i.n * 100}%"></i></span><span>${i.done ? 'Done, paid out' : `${num(i.have)} of ${num(i.n)}`}</span></div>`).join('');
  const now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0); const min = Math.ceil((end - now) / 6e4);
  $('detail').innerHTML = `<div><h2>New challenges in ${Math.floor(min / 60)} h ${min % 60} min</h2><p>Progress adds up over all of today's flights. Finish all three for a bonus that grows each day in a row.</p><p>${save.streak ? `Streak: ${save.streak} day${save.streak > 1 ? 's' : ''}` : 'No streak yet.'}</p></div>`;
}
function wires() {
  const svg = $('grid').querySelector('svg.wires'); if (!svg) return;
  svg.innerHTML = NODES.filter(n => n.branch === tab).flatMap(n => Object.entries(n.req).filter(([k]) => NODE[k].branch === tab).map(([k, v]) => { const a = $('node-' + k), b = $('node-' + n.id), x1 = a.offsetLeft + a.offsetWidth, y1 = a.offsetTop + a.offsetHeight / 2, x2 = b.offsetLeft, y2 = b.offsetTop + b.offsetHeight / 2; return `<path class="${level(save, k) >= v ? 'on' : ''}" d="M${x1} ${y1}H${x2 - 13}V${y2}H${x2}"/>`; })).join('');
}
function detail() {
  const n = NODE[sel], lv = level(save, sel), need = missing(save, sel), full = lv >= n.max;
  $('detail').innerHTML = `<div><h2>${n.name} ${lv}/${n.max}</h2><p>${esc(n.text)}</p>${need.length && !full ? `<p class="need">Needs ${esc(need.join(', '))}</p>` : ''}</div>` + (save.admin && lv ? '<button id="lvDown" class="small">Lower</button>' : '') + (full ? '' : `<button id="buy" class="go coin" ${canBuy(save, sel) ? '' : 'disabled'}>${save.admin ? 'Raise' : num(price(save, sel))}</button>`);
}
const mark = b => document.querySelectorAll('.node').forEach(n => n.classList.toggle('sel', n === b));
$('shop').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; wake(); const d = b.dataset;
  if (d.area) { save.area = +d.area; store(); hangar(); $('area-' + save.area).focus({ preventScroll: true }); }
  else if (d.tab) { tab = d.tab; if (NODES.some(n => n.branch === tab)) sel = (NODES.find(n => n.branch === tab && canBuy(save, n.id)) || NODES.find(n => n.branch === tab)).id; $('tree').scrollTo(0, 0); shop(); $('tab-' + tab).focus({ preventScroll: true }); }
  else if (d.node) { sel = d.node; mark(b); detail(); }
  else if (d.plane) { pick = d.plane; mark(b); planeDetail(); world.setPlane(pick); }
  else if (b.id === 'buy') { if (!buy(save, sel)) return play('no'); play('buy'); store(); shop(); $('node-' + sel).focus({ preventScroll: true }); }
  else if (b.id === 'research' || b.id === 'usePlane' || b.id === 'buyPlane') {
    const from = save.plane; if (b.id === 'research' ? !setResearch(save, pick) : b.id === 'buyPlane' ? !buyPlane(save, pick) : false) return play('no'); if (b.id === 'usePlane') save.plane = pick;
    play(b.id === 'buyPlane' ? 'win' : 'charge'); store(); const top = $('tree').scrollTop; shop(); $('tree').scrollTop = top; $('plane-' + pick).focus({ preventScroll: true }); world.setPlane(pick); if (b.id === 'buyPlane') reveal(from);
  }
  else if (b.id === 'inspect') inspect(); else if (b.id === 'fly') takeoff(); else if (b.id === 'settings') settings(); else if (b.id === 'adminBtn') adminPanel(); else if (b.id === 'lvDown') { save.lv[sel] = Math.max(0, level(save, sel) - 1); store(); shop(); }
});
function inspect() { mode = 'turn'; document.body.className = ''; turn ||= new Sheet(world.r, $('callouts')); turn.dom = null; turn.show(pick, save.area); $('turn').hidden = false; $('turnName').textContent = PLANE[pick].name; $('turnClose').focus(); }
$('turnClose').addEventListener('click', () => { hangar(); world.setPlane(pick); });
$('moveBtn').addEventListener('click', () => { turn.moving = !turn.moving; $('moveBtn').textContent = turn.moving ? 'Hold still' : 'Move parts'; });
const KEYHELP = () => `<div class="keys"><b>A D or arrows</b><span>Steer</span><b>W S or arrows</b><span>${save.wUp ? 'W nose up, S nose down' : 'S nose up, W nose down'}</span><b>Space</b><span>Load the launch, then hold it to accelerate down the ramp (S brakes). In the air it fires</span><b>E</b><span>Barrel roll, always free</span>${TRICKS.slice(1).map(t => `<b>${t[2]}</b><span>${t[0]}${TRICKS.indexOf(t) < flight.S.tricks ? '' : ', unlocks at Stunt school level ' + t[3]}</span>`).join('')}<b>Shift</b><span>Boost: faster while you hold it. Fuel only burns while you hold it</span><b>Q</b><span>Airbrake</span><b>Esc</b><span>Pause</span></div>`;
function settings() {
  $('sheet').innerHTML = `<h2 id="sheetTitle">Settings</h2>${KEYHELP()}<div class="stack"><button id="soundBtn">${save.mute ? 'Sound is off' : 'Sound is on'}</button><button id="invBtn">${save.wUp ? 'W is nose up, S is nose down' : 'S is nose up, W is nose down'}</button><button id="autoBtn">Fighter jet auto-fire is ${save.autofire ? 'on' : 'off'}</button>${save.admin ? '' : '<button id="restart">Restart game</button>'}<button id="shut" class="go">Done</button></div>`;
  $('sheet').hidden = false; $('shut').focus();
}

// ---------- admin mode: a separate save with everything open ----------
function setAdmin(on) {
  if (on === save.admin) return; if (on) { store(); real = save; save = adminSave(local(ADMIN), real); } else { store(); save = load(real || local()); real = null; }
  store(); tab = 'planes'; pick = save.plane; play('win'); hangar(); if (on) adminPanel();
}
function adminPanel() {
  $('sheet').innerHTML = `<h2 id="sheetTitle">Admin mode</h2><p>Unlimited gold, every plane, every map and every upgrade. This is a separate save, so your real progress is untouched.</p><div class="stack"><button id="maxAll">Max all upgrades</button><button id="noneAll">Remove all upgrades</button><button id="healAll">Give all bosses full health</button><button id="adminOff">Leave admin mode</button><button id="shut" class="go">Done</button></div>`;
  $('sheet').hidden = false; $('shut').focus();
}
let typed = '', taps = 0;
addEventListener('keydown', e => { if (mode !== 'hangar' || e.key.length > 1) return; typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'admin') { typed = ''; setAdmin(true); } });
$('sheet').addEventListener('click', e => { if (e.target.id !== 'sheetTitle' || e.target.textContent !== 'Settings') { taps = 0; return; } if (++taps >= 5) { taps = 0; setAdmin(true); } });

function askRestart() {
  $('sheet').innerHTML = `<h2 id="sheetTitle">Restart the whole game?</h2><p>You start again from the first flight. Your gold, upgrades, planes, research, areas, records and daily streak are erased. This can't be undone.</p><p>Your sound and control settings stay.</p><div class="row"><button id="restartNo">Keep playing</button><button id="restartYes" class="go">Restart</button></div>`;
  $('sheet').hidden = false; $('restartNo').focus();
}

// ---------- flight ----------
function takeoff() {
  wake(); mode = 'fly'; document.body.className = 'flying loading' + (touch.on ? ' touch' : ''); $('sheet').hidden = true; flight = new Flight(save); world.start(flight); acc = 0; told = {}; shown = {}; trickTap = null; for (const k in keys) keys[k] = false; Object.assign(touch, { x: 0, y: 0, fire: false, boost: false });
  const S = flight.S; $('zone').style.cssText = `left:${(S.sweet - S.sweetW) * 100}%;width:${S.sweetW * 200}%`; $('auto').textContent = S.role ? (flight.autofire ? 'Auto-fire' : ROLES[S.role].key) + ' on' : ''; $('moves').innerHTML = TRICKS.slice(0, S.tricks).map(t => `<span><kbd>${t[2]}</kbd> ${t[0]}</span>`).join(''); $('charges').classList.toggle('solo', S.tricks < 2); $('toast').textContent = ''; $('pops').innerHTML = ''; document.activeElement?.blur();
  hint(touch.on ? 'Hold Fire to load the launch. Let go in the yellow zone.' : 'Hold <kbd>Space</kbd> to load the launch. Let go in the yellow zone.', 99);
}
const hint = (t, s) => { $('hint').innerHTML = t; hintT = s; }, toast = (t, s = 1.3) => { $('toast').textContent = t; toastT = s; };
const teach = (k, max, keyText, touchText) => { if (told[k] || save.runs >= max || hintT > 0) return; told[k] = 1; hint(touch.on ? touchText : keyText, 5); };
function pop(p, t) { const q = world.project(p); if (!q.ok || $('pops').childElementCount > 9) return; const s = document.createElement('span'); s.textContent = t; $('pops').append(s); s.animate([{ transform: `translate(${q.x}px,${q.y}px)`, opacity: 1 }, { transform: `translate(${q.x}px,${q.y - 60}px)`, opacity: 0 }], { duration: 1000, easing: 'ease-out' }).onfinish = () => s.remove(); }
function finish() {
  const r = flight.result(), res = settle(save, r); store(); mode = 'result'; document.body.className = '';
  const q = res.research; if (q.done) { tab = 'planes'; pick = q.target.id; }
  const study = `<p class="${q.done ? 'new' : ''}">${q.done ? q.target.name + ' is researched. You can buy it now. New: ' + perk(q.target) + '.' : `+${num(q.gained)} research${q.half ? ' (half, other plane line)' : ''}${q.target ? ', ' + q.target.name + ' ' + q.have + '/' + q.target.rp : ', saved until you pick a plane'}`}</p>${q.mastered ? `<p>${PLANE[save.plane].name} reached mastery ${q.mastered}.</p>` : ''}`;
  const left = flight.boss && !r.bossDown ? `<p class="new">${flight.area.boss} has ${Math.max(1, Math.ceil(r.bossHp / flight.area.bossHp * 100))}% health left. The damage stays for your next flight.</p>` : '';
  $('sheet').innerHTML = `<h2 id="sheetTitle">${r.bossDown ? flight.area.boss + ' is beaten' : (res.record ? 'New best, ' : 'Flew ') + num(Math.floor(r.count.dist)) + ' m'}</h2>${res.unlocked ? `<p class="new">${res.unlocked} is open, with better pay and new upgrades.</p>` : save.won && r.bossDown && r.area === 3 ? '<p class="new">You beat the whole game. Keep flying to max out every tree, or start over.</p><div class="stack"><button id="restart">Restart game</button></div>' : ''}${left}<dl>${res.lines.map(l => `<dt>${esc(l[0])}</dt><dd>${num(l[1])}</dd>`).join('')}<dt class="sum">Earned</dt><dd class="sum">${num(res.total)}</dd></dl>${study}<div class="row"><button id="again">Fly again</button><button id="toShop" class="go">Upgrade</button></div>`;
  $('sheet').hidden = false; $('toShop').focus(); if (r.bossDown || res.record) play('win');
}
function pause() {
  if (mode !== 'fly') return; mode = 'pause'; for (const k in keys) keys[k] = false; touch.fire = touch.boost = false;
  $('sheet').innerHTML = `<h2 id="sheetTitle">Paused</h2>${KEYHELP()}<div class="row"><button id="quit">End flight</button><button id="resume" class="go">Resume</button></div>${save.admin ? '' : '<div class="stack"><button id="restart">Restart game</button></div>'}`; $('sheet').hidden = false; $('resume').focus();
}
$('sheet').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const id = b.id;
  if (id === 'again') takeoff(); if (id === 'toShop') hangar(); if (id === 'quit') flight.phase === 'load' || flight.phase === 'ramp' ? hangar() : finish();
  if (id === 'resume') { mode = 'fly'; $('sheet').hidden = true; b.blur(); } if (id === 'shut') { $('sheet').hidden = true; if (mode === 'hangar') { world.setPlane(pick); $('settings').focus(); } }
  if (id === 'soundBtn') { save.mute = sound.muted = !save.mute; store(); settings(); } if (id === 'invBtn') { save.wUp = !save.wUp; store(); settings(); } if (id === 'autoBtn') { save.autofire = !save.autofire; store(); settings(); }
  if (id === 'maxAll' || id === 'noneAll') { for (const n of NODES) save.lv[n.id] = id === 'maxAll' ? n.max : 0; store(); shop(); b.textContent = 'Done'; }
  if (id === 'healAll') { save.bossHp = {}; store(); b.textContent = 'Done'; } if (id === 'adminOff') setAdmin(false);
  if (id === 'restart') askRestart(); if (id === 'restartNo') { if (mode === 'pause') { mode = 'fly'; pause(); } else if (mode === 'result') hangar(); else settings(); }
  if (id === 'restartYes') { save = restart(save); store(); tab = 'planes'; sel = 'band'; pick = 'tub'; hangar(); $('tree').scrollTo(0, 0); $('fly').focus(); }
});
$('pause').addEventListener('click', pause); addEventListener('blur', pause); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('keydown', e => {
  if (e.code === 'Escape' && mode === 'turn') return $('turnClose').click(); if (e.code === 'Escape' && $('restartNo') && !$('sheet').hidden) return $('restartNo').click(); if (e.code === 'Escape' && mode === 'pause') return $('resume').click();
  if (mode !== 'fly' || e.ctrlKey || e.metaKey) return; if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault(); if (e.repeat) return;
  keys[e.code] = true; const tr = TRICKS.findIndex(t => e.code === 'Key' + t[2]); if (tr >= 0) trickTap = tr; if (e.code === 'Escape' || e.code === 'KeyP') pause();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touch.on) { touch.on = true; if (mode === 'fly') document.body.classList.add('touch'); } });
const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); wake(); try { b.setPointerCapture(e.pointerId); } catch {} if (k) touch[k] = true; else trickTap = 'next'; }); if (k) for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { touch[k] = false; }); };
hold('tFire', 'fire'); hold('tBoost', 'boost'); hold('tTrick');
{ const s = $('stick'), nub = s.firstElementChild; let id = null; const set = (x, y) => { const l = Math.max(1, Math.hypot(x, y)); touch.x = x / l; touch.y = y / l; nub.style.transform = `translate(${touch.x * 42}px,${-touch.y * 42}px)`; }, at = e => { const r = s.getBoundingClientRect(); set((e.clientX - r.left - r.width / 2) / 52, -(e.clientY - r.top - r.height / 2) / 52); };
  s.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { s.setPointerCapture(id); } catch {} at(e); }); s.addEventListener('pointermove', e => { if (e.pointerId === id) at(e); }); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, e => { if (e.pointerId === id) { id = null; set(0, 0); } }); }

function input() {
  const k = (...a) => a.some(c => keys[c]) ? 1 : 0, dz = v => Math.abs(v) < 0.14 ? 0 : v, air = flight.phase !== 'ramp', space = !!(keys.Space || touch.fire);
  const w = k('KeyW', 'ArrowUp'), s = k('KeyS', 'ArrowDown');
  // ramp: Space goes, S brakes. Air: S pulls the nose up like a flight stick, unless swapped in Settings.
  const y = air ? (save.wUp ? w - s : s - w) || dz(touch.y) : s ? -1 : space || w ? 1 : dz(touch.y);
  const trick = trickTap; trickTap = null; return { x: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') || dz(touch.x), y: touch.on && !air && !y ? 1 : y, load: space, fire: space, boost: !!(k('ShiftLeft', 'ShiftRight') || touch.boost), brake: !!keys.KeyQ, trick };
}
function events() {
  const f = flight, p = f.pos, W = world;
  for (const e of f.events) switch (e.type) {
    case 'release': document.body.classList.remove('loading'); play(e.grade === 'perfect' ? 'perfect' : 'launch'); toast({ perfect: 'Perfect launch', good: 'Good launch', soft: 'Soft launch', late: 'Held too long' }[e.grade]); hint(touch.on ? 'Steer onto the blue boost pads.' : 'Hold <kbd>Space</kbd> to accelerate. Steer onto the blue pads with <kbd>A</kbd> <kbd>D</kbd>.', 4); break;
    case 'pad': play('nitro'); W.shake = 1; break;
    case 'launch': play('launch'); W.shake = 1.4; toast(Math.round(e.v * 3.6) + ' km/h', 1.2); hintT = 0; $('hint').textContent = ''; teach('steer', 3, `Fly through the rings. <kbd>A</kbd> <kbd>D</kbd> turn, <kbd>${save.wUp ? 'W' : 'S'}</kbd> climbs, <kbd>${save.wUp ? 'S' : 'W'}</kbd> dives.`, 'Fly through the rings with the stick.'); break;
    case 'shot': play('pea'); W.tracer(e.to, f.S.twin); break;
    case 'missile': play('rocket'); W.missile(e.e, e.t); break;
    case 'hit': play('hit'); W.puff(e.pos, 2, ['#fff', '#ffcf70'], 14, 1.4, 0.35); if (e.crit) pop(e.pos, 'Weak spot'); break;
    case 'kill': play('kill'); W.puff(e.pos, e.kind === 'boss' ? 90 : 20, e.kind === 'balloon' ? ['#e2382a', '#f4b81c', '#f7f4ea'] : ['#ffb050', '#ff7a2e', '#5b5752', '#38383a'], e.kind === 'boss' ? 60 : 26, e.kind === 'boss' ? 14 : 5); pop(e.pos, '+' + num(e.gold)); if (e.kind === 'boss') { W.shake = 3; toast(f.area.boss + ' is beaten', 2.6); play('win'); } break;
    case 'trick': play('trick'); pop(p, e.name + (e.repeat ? ' again +' : ' +') + num(e.gold)); break;
    case 'locked': play('no'); toast(TRICKS[e.kind][0] + ' unlocks at Stunt school level ' + TRICKS[e.kind][3]); break;
    case 'empty': play('no'); pop(p, 'No charge left'); break;
    case 'spin': play('spin'); break; case 'charge': play('charge'); break; case 'coin': play('coin'); break;
    case 'spray': W.puff(p, 16, ['#fff', '#ffd35a'], 60, 2, 0.5); break;
    case 'ring': play('ring'); pop(p, '+' + num(e.gold)); break;
    case 'thermal': play('charge'); pop(p, 'Rising air'); break;
    case 'bounce': play('bounce'); W.shake = 1.6; W.puff(p, 18, [f.area.pal.low, f.area.pal.alt], 16, 3); break;
    case 'touch': play('bounce'); toast(e.how + ' landing'); W.shake = 1.2; W.puff(p, 24, [f.area.pal.low, f.area.pal.alt], 16, 3.5); break;
    case 'hurt': play('hurt'); W.shake = 2; pop(p, 'Slowed'); break;
    case 'stall': play('no'); break; case 'dry': toast('Out of fuel, glide'); break;
    case 'boss': play('boss'); toast(f.area.boss, 2.2); hint(`Shoot it, do tricks near it, or outrun it by reaching ${num(f.area.bossAt * OUTRUN)} m.`, 7); break;
    case 'outrun': toast('Outrun', 2); break;
  }
  f.events.length = 0;
}
let shown = {};
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(id).textContent = v; } }, css = (id, k, v) => { if (shown[id + k] !== v) { shown[id + k] = v; $(id).style[k] = v; } };
function marker(id, p, edge) {
  if (!p) return css(id, 'display', 'none'); const q = world.project(p); if (!q.ok || (!edge && (q.x < 0 || q.x > innerWidth || q.y < 0 || q.y > innerHeight))) return css(id, 'display', 'none');
  const x = clamp(q.x, 40, innerWidth - 40), y = clamp(q.y, 90, innerHeight - 90); if (edge && x === q.x && y === q.y) return css(id, 'display', 'none'); css(id, 'display', 'block'); $(id).style.transform = `translate(${x | 0}px,${y | 0}px)`;
}
function hud(dt) {
  const f = flight, S = f.S; put('earned', num(f.earned)); put('combo', f.combo > 1 ? 'x' + f.mult.toFixed(1) : ''); put('speed', Math.round(f.speed * 3.6)); put('alt', Math.max(0, Math.round(f.alt - 2)));
  const boss = f.boss && !f.bossDown; put('trackText', boss ? `${f.area.boss} ${Math.ceil(f.boss.hp / f.boss.max * 100)}%` : f.bossDown || f.dist > f.area.bossAt ? num(Math.floor(f.count.dist)) + ' m' : `${num(Math.floor(f.count.dist))} of ${num(f.area.bossAt)} m to boss`); css('trackFill', 'width', clamp(boss ? f.boss.hp / f.boss.max : f.count.dist / f.area.bossAt, 0, 1) * 100 + '%');
  css('fuel', 'width', f.fuel / S.fuel * 100 + '%'); if (f.phase === 'load') css('needle', 'left', f.power * 100 + '%');
  if (shown.st !== f.stalled) { shown.st = f.stalled; $('stall').classList.toggle('on', f.stalled && f.live); }
  const pip = f.charges + '/' + S.pocket; if (shown.pip !== pip) { shown.pip = pip; $('pips').innerHTML = '<b class="on"></b>'.repeat(f.charges) + '<b></b>'.repeat(S.pocket - f.charges); }
  marker('lock', f.lock?.pos); marker('ringMark', f.live && f.rings.find(r => !r.state && r.pos.z < f.pos.z - 40)?.pos, true);
  // one lesson at a time, only on the first flights
  if (f.live) { if (f.fuel > 1 && !f.burning && f.airT > 1) teach('burn', 4, 'Hold <kbd>Shift</kbd> to go faster. Fuel only burns while you hold it.', 'Hold Boost to go faster. Fuel only burns while you hold it.'); if (f.lock && !f.autofire) teach('gun', 4, 'Locked on. Hold <kbd>Space</kbd> to fire.', 'Locked on. Hold Fire.'); else if (save.runs > 0 && f.airT > 9 && !f.lock) teach('trick', 5, S.tricks > 1 ? 'Mix <kbd>E</kbd> and <kbd>T</kbd>. The same trick twice in a row pays less.' : 'Press <kbd>E</kbd> to barrel roll for trick gold.', 'Tap Trick when there is nothing to shoot.'); }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').textContent = ''; if (hintT > 0 && (hintT -= dt) <= 0) $('hint').textContent = '';
}
function frame(now) {
  const ms = now - prev, dt = Math.min(0.05, ms / 1000 || 0); prev = now; requestAnimationFrame(frame);
  if (mode === 'turn') return turn.draw(dt);
  if (mode === 'fly') {
    acc += dt; if (acc >= DT) { const i = input(); while (acc >= DT) { acc -= DT; flight.step(i); i.trick = null; } } events(); hud(dt);
    if (ms < 250) world.govern(ms); if (flight.over) finish();
  }
  flightSound(TUNING.audio, { on: mode === 'fly', speed: flight.speed, throttle: flight.throttle, burn: world.burn, stall: flight.buffet, prop: PLANE[flight.S.plane].frame === 'turboprop' });
  if (world.thunder > 0 && (world.thunder -= dt) <= 0 && mode === 'fly') play('thunder');
  world.draw(flight, mode, mode === 'pause' ? 0 : dt);
}
function start(d) {
  save = load(d && d.v === 1 ? d : local()); pick = save.research || save.plane; sound.muted = save.mute;
  try { world = new World($('view')); } catch (e) { console.error(e); $('shop').innerHTML = '<h1>Flight Fight needs WebGL 2</h1><p>Turn on hardware acceleration in your browser settings, or open the game in a current version of Chrome, Edge, Firefox or Safari.</p>'; return; }
  hangar(); new ResizeObserver(wires).observe($('grid')); requestAnimationFrame(frame);
  if (location.hash === '#debug') window.game = { get save() { return save; }, set save(s) { save = load(s); hangar(); }, get flight() { return flight; }, get mode() { return mode; }, world, keys };
}
const hot = window.claude?.hot; hot?.snapshot?.(() => save); if (hot?.ready) hot.ready(start); else start(hot?.data);
