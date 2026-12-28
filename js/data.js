// Content and prices. Flight feel lives in TUNING at the top of flight.js.
export const AREAS = [
  { name: 'Green Valley', twist: 'Calm air. A good place to learn.', sway: 0, air: 1, rise: 1, weather: 'pollen', land: 'village', ring: '#ffb52e', balloons: ['#e2382a', '#f4b81c', '#1c78c0', '#e9e6dc'], foe: '#59323a', boss: 'Iron Baron', bossAt: 2800, bossHp: 700, hp: 1, pay: 1, T: [16, 420, -7, 0], cloud: [430, 0.46], prop: 'pine',
    mix: { balloon: 6, drone: 3, crate: 2 }, pal: { low: '#4c7a35', high: '#6e6a5c', peak: '#e9eef2', alt: '#7b8f42', water: '#1d5a70', sky: '#2f6fc0', haze: '#b9d3e6', sun: '#fff0d6', el: 0.62 } },
  { name: 'Dune Coast', twist: 'Hot sand. Rising air is twice as common.', sway: 0, air: 1, rise: 2, weather: 'dust', land: 'pyramid', ring: '#1fc4b4', balloons: ['#0f8f8a', '#e8602c', '#f3e2b8', '#7b2d5b'], foe: '#6b5230', boss: 'Sand Whale', bossAt: 5500, bossHp: 5000, hp: 3.2, pay: 1.6, T: [12, 260, -4, 26], cloud: [560, 0.36], prop: 'cactus',
    mix: { balloon: 4, drone: 4, crate: 2, jet: 3, sam: 2 }, pal: { low: '#cf9a5c', high: '#a9683f', peak: '#d9a878', alt: '#dcb27a', water: '#1f7f8c', sky: '#3f78b5', haze: '#f0cfa4', sun: '#ffd9a0', el: 0.3 } },
  { name: 'Frost Peaks', twist: 'Cold, dense air. Wings lift more, but rising air is rare.', sway: 0, air: 1.12, rise: 0.4, weather: 'snow', land: 'ice', ring: '#ff5a3c', balloons: ['#d3263a', '#1b4f9c', '#f2f5f7', '#e98a1b'], foe: '#2f4a63', boss: 'Frost Giant', bossAt: 7000, bossHp: 15000, hp: 10, pay: 2.5, T: [22, 760, -9, 8], cloud: [400, 0.55], prop: 'snowpine',
    mix: { balloon: 3, drone: 4, crate: 2, jet: 5, sam: 3 }, pal: { low: '#dfe8ee', high: '#6b7682', peak: '#ffffff', alt: '#b9c9d4', water: '#2c5f7c', sky: '#2a62ad', haze: '#cfe0ec', sun: '#fff6ea', el: 0.42 } },
  { name: 'Storm Front', twist: 'Gusts push you around. Charged rings refuel you.', sway: 5, air: 1, rise: 1, weather: 'rain', land: 'pylon', ring: '#58e6ff', balloons: ['#c9402b', '#3a3550', '#e0a12e', '#5c7d8a'], foe: '#26262e', boss: 'Thunderhead', bossAt: 9000, bossHp: 34000, hp: 26, pay: 3.8, T: [18, 620, -6, 12], cloud: [360, 0.66], prop: 'dead',
    mix: { balloon: 2, drone: 5, crate: 2, jet: 7, sam: 4 }, pal: { low: '#5d6f4a', high: '#6b656a', peak: '#8f939c', alt: '#5e5a45', water: '#23394a', sky: '#435b80', haze: '#a9acba', sun: '#ffd9ae', el: 0.34 } },
];
export const ENEMIES = {
  balloon: { hp: 6, gold: 5, r: 9 }, crate: { hp: 14, gold: 14, r: 9 }, drone: { hp: 10, gold: 8, r: 8 },
  jet: { hp: 22, gold: 14, r: 10, fire: 2.6 }, sam: { hp: 26, gold: 17, r: 11, fire: 3 },
};

// Three playstyles. A plane line does one of the three jobs for you, and its tree makes that job stronger.
export const ROLES = {
  dist: { name: 'Distance', planes: 'Strike planes', easy: 'Holds the best glide by itself. Let go of the controls and it still flies far.', key: 'Autopilot', pays: 'distance', frame: 'strike' },
  guns: { name: 'Shooting', planes: 'Fighter jets', easy: 'Wide auto-aim locks targets well off the nose. Other planes need the target straight ahead.', key: 'Wide auto-aim', pays: 'kills', frame: 'fighter' },
  tricks: { name: 'Tricks', planes: 'Turboprops', easy: 'Does a trick by itself through every ring. Your own tricks add to it.', key: 'Auto-tricks', pays: 'tricks and rings', frame: 'turboprop' },
};
const n = (id, branch, col, row, name, max, cost, grow, text, req = {}, area = 0) => ({ id, branch, col, row, name, max, cost, grow, text, req, area });
export const NODES = [
  n('band', 'dist', 0, 0, 'Stronger catapult', 8, 20, 1.75, 'More speed down the ramp.'),
  n('wings', 'dist', 0, 1, 'High-lift wing', 8, 25, 1.75, 'More lift: a lower stall speed and a flatter glide.'),
  n('fans', 'dist', 0, 2, 'Fan club', 6, 40, 1.95, '+30% gold from distance and landings.'),
  n('sweet', 'dist', 1, 0, 'Steady hands', 5, 120, 2, 'A wider perfect zone when you load the launch.', { band: 1 }),
  n('slick', 'dist', 1, 1, 'Flush rivets', 8, 120, 1.85, 'Less drag, so you keep speed.', { wings: 1 }),
  n('tank', 'dist', 1, 2, 'Fuel tank', 8, 140, 1.8, '+1.8 seconds of boost fuel.', { fans: 1 }),
  n('pads', 'dist', 2, 0, 'Charged boost pads', 5, 900, 2, 'Boost pads on the ramp hit 25% harder.', { sweet: 2 }),
  n('thrust', 'dist', 2, 1, 'Tuned engine', 8, 780, 1.85, 'More push while you hold Shift.', { slick: 2 }),
  n('thermal', 'dist', 2, 2, 'Thermal reader', 5, 960, 2, 'Thermals are more common and lift you more.', { tank: 2 }),
  n('burner', 'dist', 3, 1, 'Afterburner', 5, 15000, 2.1, 'Boost burns hotter: even more push from the same fuel.', { thrust: 3 }, 1),

  n('calibre', 'guns', 0, 0, 'Calibre', 10, 25, 1.75, '+30% damage.'),
  n('lock', 'guns', 0, 1, 'Radar lock', 6, 30, 1.9, 'Locks from further away and further off the nose.'),
  n('bounty', 'guns', 0, 2, 'Bounty hunter', 8, 40, 1.85, '+25% gold from kills.'),
  n('rate', 'guns', 1, 0, 'Fire rate', 6, 160, 1.95, '+16% fire rate.', { calibre: 1 }),
  n('crit', 'guns', 1, 1, 'Weak spots', 5, 240, 2, '+8% chance of triple damage.', { lock: 1 }),
  n('armor', 'guns', 1, 2, 'Plating', 5, 180, 2, 'Hits slow you down less.', { bounty: 1 }),
  n('blast', 'guns', 2, 0, 'Explosive rounds', 5, 2100, 2.1, 'Hits also damage everything nearby.', { rate: 2 }),
  n('rockets', 'guns', 2, 1, 'Missiles', 5, 2700, 2.1, 'Homing missiles launch by themselves while you shoot.', { crit: 1, rate: 1 }),
  n('crates', 'guns', 2, 2, 'Treasure maps', 4, 2400, 2.1, 'More gold crates in the sky.', { armor: 1 }),
  n('fever', 'guns', 3, 1, 'Gold fever', 4, 27000, 2.2, 'Kills at max combo pay double or more.', { rockets: 2 }, 1),

  n('stunt', 'tricks', 0, 0, 'Stunt school', 8, 25, 1.85, '+25% gold from tricks. Unlocks Cobra (T) at level 1, Loop (B) at 3, Kulbit (G) at 5, Tumble (V) at 7.'),
  n('ringer', 'tricks', 0, 1, 'Wide rings', 6, 30, 1.9, 'Rings are bigger and pay 30% more.'),
  n('magnet', 'tricks', 0, 2, 'Coin magnet', 5, 30, 1.95, 'Pulls coins from further away.'),
  n('rhythm', 'tricks', 1, 0, 'Rhythm', 6, 140, 1.95, 'Charges for special tricks come back faster.', { stunt: 1 }),
  n('combo', 'tricks', 1, 1, 'Showmanship', 6, 180, 2, 'Combos last longer and climb higher.', { ringer: 1 }),
  n('coins', 'tricks', 1, 2, 'Gold plating', 6, 160, 1.95, '+30% coin value.', { magnet: 1 }),
  n('pocket', 'tricks', 2, 0, 'Deep breath', 4, 1350, 2.2, 'Hold one more trick charge.', { rhythm: 2 }),
  n('hop', 'tricks', 2, 1, 'Energy keeper', 5, 1500, 2, 'Tricks give you speed and height.', { combo: 1 }),
  n('sponsor', 'tricks', 2, 2, 'Sponsors', 4, 2700, 2.2, '+10% on the whole payout.', { coins: 2 }),
  n('encore', 'tricks', 3, 1, 'Encore', 4, 27000, 2.2, 'Each trick has a 12% chance to pay triple and give its charge back.', { hop: 2 }, 1),

  n('strafe', 'mix', 0, 0, 'Strafing run', 5, 700, 2.4, 'Distance and shooting. The faster you fly, the harder you hit.', { band: 3, calibre: 3 }),
  n('spray', 'mix', 0, 1, 'Trick shots', 5, 700, 2.4, 'Shooting and tricks. Every trick hits everything near you.', { rate: 2, rhythm: 2 }),
  n('swing', 'mix', 0, 2, 'Slingshot roll', 5, 700, 2.4, 'Tricks and distance. Every trick refuels you a little.', { combo: 2, tank: 2 }),
  n('ace', 'mix', 1, 1, 'Flying ace', 5, 120000, 2, '+20% gold from everything.', { strafe: 2, spray: 2, swing: 2 }, 2),
];
export const NODE = Object.fromEntries(NODES.map(x => [x.id, x]));

// Planes: fly for research, then buy. Rank 3 and up needs two planes of the rank below.
const RP = [0, 50, 260, 900, 2600, 6500], GOLD = [0, 200, 2500, 16000, 70000, 260000];
const line = (role, list) => list.map(([name, base, stripe, trim], i) => ({ id: role + (i + 1), line: role, frame: ROLES[role].frame, rank: i + 1, name, base, stripe, trim, rp: RP[i + 1], cost: GOLD[i + 1], prev: i ? role + i : 'tub' }));
export const PLANES = [
  { id: 'tub', line: null, frame: 'turboprop', rank: 0, name: 'Trainer', base: '#e8e4d8', stripe: '#d8521f', trim: '#23303a', rp: 0, cost: 0, prev: null },
  ...line('dist', [['Mule', '#7d8468', '#f0c419', '#2a2d26'], ['Longhorn', '#b59a72', '#1d2a33', '#f2eee2'], ['Nomad', '#5c6d7a', '#ff6a1f', '#f4f4f0'], ['Marathon', '#39424c', '#e9edf0', '#e0342b'], ['Meridian', '#e6e8e6', '#0e5fa8', '#f0b81f']]),
  ...line('guns', [['Kestrel', '#8c979f', '#e8462a', '#f5f5f2'], ['Harrier Hawk', '#6b7f6a', '#f5e9c8', '#1f2a25'], ['Sabrewing', '#c9cfd2', '#12305c', '#f0b81f'], ['Viper Lance', '#3b4148', '#f5d21e', '#f5f5f2'], ['Nightfall', '#22262d', '#ff3b2f', '#dfe5ea']]),
  ...line('tricks', [['Swift', '#f2efe6', '#0b7a86', '#ffb81c'], ['Firecrest', '#f4c21f', '#1c1c20', '#f5f5f2'], ['Roller', '#c8232b', '#ffffff', '#16213a'], ['Corkscrew', '#17498f', '#ffd23a', '#f5f5f2'], ['Grand Finale', '#17181c', '#ff7a1a', '#ffffff']]),
];
export const PLANE = Object.fromEntries(PLANES.map(p => [p.id, p]));

// One daily challenge per playstyle. Progress adds up over the whole day.
export const DAILIES = {
  dist: [['Fly {n} m today', 'dist', 6000], ['Ride {n} thermals', 'thermals', 6], ['Hit {n} boost pads on the ramp', 'pads', 12], ['Land smoothly {n} times', 'smooth', 3], ['Get {n} perfect launches', 'perfect', 4]],
  guns: [['Shoot down {n} targets', 'kills', 30], ['Pop {n} balloons', 'k_balloon', 20], ['Down {n} drones', 'k_drone', 12], ['Open {n} gold crates', 'k_crate', 5]],
  tricks: [['Do {n} tricks', 'tricks', 30], ['Fly through {n} rings', 'rings', 20], ['Collect {n} coins', 'coins', 60], ['Do {n} tricks near the ground', 'lowTricks', 6]],
};

// What each plane adds over the one before it. Later planes in a line keep the earlier features.
export const PERKS = {
  dist: ['Autopilot holds the best glide', 'Drop tanks: 4 more seconds of fuel', 'Ramp boost pads hit 50% harder', 'Supercruise: boost pushes 40% harder', 'Long-range wing: 15% flatter glide'],
  guns: ['Wide auto-aim', 'Twin cannons: 35% faster fire', 'Homing missiles built in', 'Explosive rounds built in', 'Precision guns: 15% chance of triple damage'],
  tricks: ['Auto-tricks through every ring', 'Cobra without Stunt school', 'One extra trick charge', 'Tricks damage everything nearby', 'Showstopper: 15% chance of triple trick pay'],
};
// Every map repaints the whole fleet. The stripes stay, so you still recognise your plane.
export const LIVERY = [null, { base: '#c8a269', mark: '#8d6234', pattern: 'blotch' }, { base: '#eef3f6', mark: '#8fa9bb', pattern: 'splinter' }, { base: '#2b2d36', mark: '#4a4d5c', pattern: 'bolt' }];
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), mixHex = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
export function painted(P, area) { const L = LIVERY[area]; return L ? { ...P, base: mixHex(P.base, L.base, 0.8), mark: L.mark, pattern: L.pattern } : P; }
