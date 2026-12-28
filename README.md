# Flight Fight

A launch-and-upgrade arcade game. Set the angle and power, let the flying bathtub do the flying, shoot things down for gold and spend it in three skill trees.

## Play

```bash
npm start
```

Then open http://localhost:8080. There is nothing to install or build.

| | Mouse | Touch | Keyboard |
|---|---|---|---|
| Aim the launch | Point | Drag | Up / Down |
| Charge and launch | Hold, let go in the yellow zone | Same | Space |
| Shoot | Hold | Hold | F (nearest target) |
| Trick | Right click or button | Button | Space |

## How it fits together

- The core skill is the launch. The best angle and the perfect moment move as speed, wings, weight and engine change.
- Nothing ends a flight early. Hits cost speed and bad landings pay less.
- Planes come in three lines: Fighters, Heavies and Stunt planes. Flights earn research, research unlocks the next plane, gold buys it. Rank 3 and up needs two planes from the rank below, and flying a plane builds its mastery.
- Three upgrade trees (Distance, Shooting, Tricks) plus combo upgrades that need two of them. Every level in a tree also pays 1.5% more for that style.
- Each boss can be shot down, out-tricked, or outrun. Damage carries over between flights.

## Code

- `js/data.js`: areas, enemies, weapons, upgrades and contracts, planes. Tune the game here.
- `js/sim.js`: the simulation, with no browser code.
- `js/progress.js`: saves, shop rules and payouts.
- `js/render.js`, `js/main.js`, `js/audio.js`: drawing, input and screens, sound.
- `tests/bot.js`: an autopilot that plays whole campaigns in each playstyle.

```bash
npm test
```

```bash
npm run balance
```
