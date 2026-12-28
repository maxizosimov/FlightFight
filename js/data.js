// All tunable content lives here: areas, enemies, weapons and the upgrade tree.
export const AREAS = [
  { id: 'hills', name: 'Backyard Hills', boss: 'Baron Rooster', bossAt: 480, bossHp: 240, hp: 1, pay: 1, hit: 1, density: 1,
    mix: { balloon: 6, crate: 2, drone: 3 }, ground: 3, prop: 'tree',
    pal: { sky: ['#35b6c9', '#c9f0dc'], sun: '#fff3b8', far: '#7fcdb9', mid: '#4fa987', near: '#2f8a5f', soil: '#1f6348', cloud: '#fffdf2' } },
  { id: 'dunes', name: 'Dune Coast', boss: 'The Sand Whale', bossAt: 1500, bossHp: 6000, hp: 3.5, pay: 1.8, hit: 1, density: 1.15,
    mix: { balloon: 4, crate: 2, drone: 4, fighter: 3, flak: 2 }, ground: 6, prop: 'palm',
    pal: { sky: ['#ef6a4c', '#ffd79a'], sun: '#fff0c4', far: '#d98a5f', mid: '#c56a43', near: '#e0a04e', soil: '#a9642f', cloud: '#ffe9cf' } },
  { id: 'frost', name: 'Frost Peaks', boss: 'Iron Walrus', bossAt: 2900, bossHp: 60000, hp: 11, pay: 3.2, hit: 2, density: 1.3,
    mix: { balloon: 3, crate: 2, drone: 4, fighter: 5, flak: 3, mine: 3 }, ground: 10, prop: 'pine',
    pal: { sky: ['#2b5fa8', '#bfe3f2'], sun: '#ffffff', far: '#8fb7da', mid: '#5d8dbd', near: '#eef7fa', soil: '#a9cbdc', cloud: '#ffffff' } },
  { id: 'storm', name: 'Thunder City', boss: 'Mother Goose', bossAt: 5000, bossHp: 320000, hp: 28, pay: 5.5, hit: 2, density: 1.5,
    mix: { balloon: 2, crate: 2, drone: 5, fighter: 7, flak: 4, mine: 4 }, ground: 3, prop: 'tower',
    pal: { sky: ['#3a1f4d', '#e8577a'], sun: '#ffd0b0', far: '#6f3566', mid: '#4d2553', near: '#2c1838', soil: '#1c0f26', cloud: '#a9577f' } },
];

export const ENEMIES = {
  balloon: { hp: 5, gold: 4, r: 2.6 },
  crate: { hp: 14, gold: 13, r: 2.6 },
  drone: { hp: 9, gold: 7, r: 2.1 },
  fighter: { hp: 20, gold: 11, r: 2.6, fire: 2.2 },
  flak: { hp: 26, gold: 13, r: 2.6, fire: 2.6 },
  mine: { hp: 12, gold: 6, r: 2 },
};

export const WEAPONS = {
  pea: { name: 'Pea shooter', dmg: 4, rate: 5, n: 1, spread: 0, speed: 95, life: 1.1 },
  scatter: { name: 'Scattergun', dmg: 3.2, rate: 2.7, n: 6, spread: 0.3, speed: 85, life: 0.6 },
  cannon: { name: 'Flak cannon', dmg: 26, rate: 1.5, n: 1, spread: 0, speed: 75, life: 1.4, splash: 9 },
  arc: { name: 'Arc coil', dmg: 11, rate: 2.6, chain: 3, range: 48 },
  laser: { name: 'Sun lance', dmg: 3.4, rate: 14, beam: 80 },
};

// col/row place a node in its branch; req lists the levels needed first.
const n = (id, branch, col, row, name, max, cost, grow, text, req = {}, area = 0) => ({ id, branch, col, row, name, max, cost, grow, text, req, area });
// Three playstyle trees, plus combos that need levels from two of them.
export const BRANCHES = [
  { id: 'dist', name: 'Distance', style: 'Long-hauler', text: 'Go further, get paid by the metre and outrun the boss.' },
  { id: 'guns', name: 'Shooting', style: 'Gunner', text: 'Bigger guns, bigger bounties and shoot the boss down.' },
  { id: 'tricks', name: 'Tricks', style: 'Stunt pilot', text: 'More tricks, longer combos and embarrass the boss.' },
  { id: 'mix', name: 'Combos', text: 'For mixed styles. Each one needs two trees.' },
];
export const NODES = [
  n('band', 'dist', 0, 0, 'Stronger band', 8, 20, 1.8, 'More launch speed.'),
  n('wings', 'dist', 0, 1, 'Bigger wings', 8, 25, 1.8, 'More lift, for longer flights.'),
  n('fans', 'dist', 0, 2, 'Fan club', 6, 60, 2, '+30% gold from distance, altitude and landings.'),
  n('sweet', 'dist', 1, 0, 'Steady hands', 5, 80, 2, 'A wider perfect zone, and perfect launches hit 5% harder.', { band: 1 }),
  n('slick', 'dist', 1, 1, 'Streamlining', 8, 80, 1.85, 'Less drag, so you hold speed.', { wings: 1 }),
  n('scope', 'dist', 1, 2, 'Spotting scope', 4, 70, 2, 'See more of your flight path while you aim.', { fans: 1 }),
  n('tower', 'dist', 2, 0, 'Taller tower', 5, 200, 2, 'Launch from 6 m higher.', { sweet: 1 }),
  n('engine', 'dist', 2, 1, 'Lawnmower engine', 1, 450, 1, 'Starts by itself at the top of the arc. Heavy, so your aim changes.', { slick: 2 }),
  n('belly', 'dist', 2, 2, 'Bouncy belly', 5, 180, 2.1, 'Skip off the ground one more time.', { scope: 1 }),
  n('feather', 'dist', 3, 0, 'Featherweight', 5, 600, 2, 'Less weight: a faster launch and an earlier perfect zone.', { tower: 2 }),
  n('thrust', 'dist', 3, 1, 'Tuned engine', 6, 500, 1.9, 'More thrust.', { engine: 1 }),
  n('tank', 'dist', 3, 2, 'Fuel tank', 8, 400, 1.8, '+1.1 seconds of fuel, and a little weight.', { engine: 1 }),
  n('rato', 'dist', 4, 0, 'Rocket sled', 5, 10000, 2, 'A lot more launch speed.', { feather: 2 }, 1),
  n('jet', 'dist', 4, 1, 'Jet turbine', 4, 18000, 2.1, 'A huge step up in thrust.', { thrust: 4 }, 1),
  n('nitro', 'dist', 4, 2, 'Panic nitro', 4, 8000, 2.2, 'Fires just before you hit the ground, once per level.', { tank: 3, belly: 2 }, 1),
  n('fusion', 'dist', 5, 1, 'Pocket fusion', 4, 180000, 2, '+4 seconds of fuel, more thrust and less drag.', { jet: 2, nitro: 1 }, 2),

  n('calibre', 'guns', 0, 0, 'Calibre', 10, 25, 1.8, '+35% damage on every weapon.'),
  n('bounty', 'guns', 0, 2, 'Bounty hunter', 8, 60, 1.9, '+25% gold from everything you shoot down.'),
  n('scatter', 'guns', 1, 0, 'Scattergun', 5, 260, 2.4, 'Weapon. Six pellets, brutal up close.', { calibre: 1 }),
  n('rate', 'guns', 1, 1, 'Fire rate', 6, 110, 2, '+16% fire rate.', { calibre: 1 }),
  n('armor', 'guns', 1, 2, 'Plating', 5, 120, 2, 'Hits slow you down less, but it is heavy.', { bounty: 1 }),
  n('cannon', 'guns', 2, 0, 'Flak cannon', 5, 1200, 2.3, 'Weapon. Slow shells that burst over a wide area.', { scatter: 1, calibre: 3 }),
  n('crit', 'guns', 2, 1, 'Lucky shots', 5, 600, 2, '+8% chance of triple damage.', { rate: 2 }),
  n('rockets', 'guns', 2, 2, 'Rocket pods', 5, 1000, 2.2, 'Homing rockets launch while you shoot.', { armor: 1, rate: 2 }),
  n('arc', 'guns', 3, 0, 'Arc coil', 5, 14000, 2, 'Weapon. Lightning that finds its own targets.', { cannon: 1 }, 1),
  n('wingman', 'guns', 3, 1, 'Wingman', 4, 16000, 2.2, 'A small drone that shoots beside you.', { crit: 2 }, 1),
  n('crates', 'guns', 3, 2, 'Treasure maps', 4, 10000, 2.1, 'More gold crates in the sky.', { rockets: 1 }, 1),
  n('laser', 'guns', 4, 0, 'Sun lance', 5, 96000, 2, 'Weapon. A beam that cuts through everything.', { arc: 1, wingman: 1 }, 2),
  n('fever', 'guns', 4, 2, 'Gold fever', 4, 84000, 2.1, 'Kills at max combo pay double or more.', { crates: 2 }, 2),

  n('stunt', 'tricks', 0, 0, 'Stunt school', 8, 25, 1.9, '+25% gold from tricks. New tricks at levels 2, 4 and 6.'),
  n('magnet', 'tricks', 0, 2, 'Coin magnet', 5, 30, 2, 'Pulls coins from further away.'),
  n('rhythm', 'tricks', 1, 0, 'Rhythm', 6, 90, 2, 'Trick charges come back faster while you fly.', { stunt: 1 }),
  n('combo', 'tricks', 1, 1, 'Showmanship', 6, 110, 2, 'Combos last longer and climb higher.', { stunt: 1 }),
  n('coins', 'tricks', 1, 2, 'Gold plating', 6, 100, 2, '+30% coin value.', { magnet: 1 }),
  n('pocket', 'tricks', 2, 0, 'Deep breath', 4, 500, 2.2, 'Hold one more trick charge, and start with it.', { rhythm: 2 }),
  n('hop', 'tricks', 2, 1, 'Air brakes', 5, 450, 2, 'Tricks lift you higher.', { combo: 1 }),
  n('bull', 'tricks', 2, 2, 'Bullseye', 5, 400, 2, '+50% gold from the target ring, and a bigger ring.', { coins: 1 }),
  n('quick', 'tricks', 3, 0, 'Quick wrists', 4, 9000, 2, 'Tricks finish faster.', { pocket: 1 }, 1),
  n('saw', 'tricks', 3, 1, 'Sawblade wings', 5, 12000, 2, 'Tricks hurt everything close to you.', { hop: 2 }, 1),
  n('sponsor', 'tricks', 3, 2, 'Sponsors', 4, 14000, 2.2, '+10% on the whole payout.', { bull: 2 }, 1),
  n('encore', 'tricks', 4, 1, 'Encore', 4, 90000, 2.1, 'Every trick has a 12% chance to refund its charge and pay triple.', { quick: 1, saw: 2 }, 2),

  n('strafe', 'mix', 0, 0, 'Strafing run', 5, 700, 2.4, 'Distance and shooting. The faster you fly, the harder you hit.', { band: 3, calibre: 3 }),
  n('spray', 'mix', 0, 1, 'Trick shots', 5, 700, 2.4, 'Shooting and tricks. Each trick fires bullets in every direction.', { rate: 2, rhythm: 2 }),
  n('swing', 'mix', 0, 2, 'Slingshot loop', 5, 700, 2.4, 'Tricks and distance. Each trick also throws you forward.', { combo: 2, wings: 3 }),
  n('scrap', 'mix', 1, 0, 'Scrap burner', 4, 18000, 2.1, 'Kills top up your fuel, up to a limit per flight.', { strafe: 2, tank: 2 }, 1),
  n('hype', 'mix', 1, 1, 'Hype man', 3, 18000, 2.3, 'Fewer kills needed for each trick charge.', { spray: 2, pocket: 1 }, 1),
  n('shield', 'mix', 1, 2, 'Bubble shield', 3, 18000, 2.3, 'Blocks one hit, then recharges.', { swing: 2, armor: 2 }, 1),
  n('ace', 'mix', 2, 1, 'Flying ace', 5, 270000, 1.9, '+20% gold from everything. For pilots who can do it all.', { scrap: 1, hype: 1, shield: 1 }, 3),
];
export const NODE = Object.fromEntries(NODES.map(x => [x.id, x]));

// The plane tree. Fly to earn research, research a plane, then buy it with gold.
// Rank 3 and up also needs two planes of the rank below, from any line.
export const LINES = {
  guns: { name: 'Fighters', trait: 'more damage, faster guns and better bounties' },
  dist: { name: 'Heavies', trait: 'more fuel and lift, better distance pay, and bombs that drop by themselves' },
  tricks: { name: 'Stunt planes', trait: 'better paid tricks, faster charges and higher hops' },
};
const RP = [0, 40, 160, 500, 1400, 3600], GOLD = [0, 150, 1500, 12000, 80000, 400000];
const line = (line, names) => names.map(([name, a, b], i) => ({ id: line + (i + 1), line, rank: i + 1, name, a, b, rp: RP[i + 1], cost: GOLD[i + 1], prev: i ? line + i : 'tub' }));
export const PLANES = [
  { id: 'tub', line: null, rank: 0, name: 'The Bathtub', a: '#ffffff', b: '#f2543d', rp: 0, cost: 0, prev: null },
  ...line('guns', [['Hornet', '#ffc93c', '#2b2f36'], ['Street Shark', '#6f8fa3', '#f2543d'], ['Red Fang', '#d23f2a', '#fffaf0'], ['Night Wasp', '#2d3550', '#ffc93c'], ['Thunder Fork', '#4b2a6b', '#5fe3ff']]),
  ...line('dist', [['Milk Float', '#fffaf0', '#35a0c9'], ['Big Bertha', '#7b8c3f', '#ffc93c'], ['Cargo Cow', '#f4ede0', '#3a3230'], ['Night Freighter', '#31475e', '#ff9a3d'], ['Flying Island', '#0d6f7c', '#8fd06a']]),
  ...line('tricks', [['Paper Kite', '#f7b2c4', '#7a3fa0'], ['Pogo', '#5cc3b0', '#ffc93c'], ['Candy Loop', '#f06292', '#fffaf0'], ['Silver Swallow', '#d5e0e6', '#d23f2a'], ['Comet Circus', '#7a3fa0', '#ffc93c']]),
];
export const PLANE = Object.fromEntries(PLANES.map(p => [p.id, p]));

export const CONTRACTS = [
  { id: 'balloon', text: 'Pop {n} balloons in one flight', key: 'k_balloon', n: [4, 7, 10] },
  { id: 'drone', text: 'Down {n} drones in one flight', key: 'k_drone', n: [2, 5, 9] },
  { id: 'coins', text: 'Grab {n} coins in one flight', key: 'coins', n: [8, 20, 40] },
  { id: 'tricks', text: 'Do {n} tricks in one flight', key: 'tricks', n: [3, 6, 12] },
  { id: 'dist', text: 'Fly {n} m', key: 'dist', n: [250, 800, 2000] },
  { id: 'alt', text: 'Reach {n} m altitude', key: 'maxAlt', n: [30, 80, 150] },
  { id: 'ring', text: 'Fly through the target ring', key: 'ring', n: [1, 1, 1] },
  { id: 'combo', text: 'Reach a combo of {n}', key: 'topCombo', n: [4, 8, 15] },
  { id: 'soft', text: 'Land smoothly', key: 'smooth', n: [1, 1, 1] },
];
