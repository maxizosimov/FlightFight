# Flight Fight

A 3D launch-and-upgrade flying game seen from behind the plane. Drive down the ramp, hit the boost pads, fly as far as you can, and spend gold and research on planes and three skill trees.

## Play

```bash
npm start
```

Then open http://localhost:8080. There is nothing to install or build. It needs a browser with WebGL 2.

| Key | On the ramp | In the air |
|---|---|---|
| A D or Left Right | Steer | Bank and turn |
| S or Down | Brake | Nose up |
| W or Up | Accelerate | Nose down (S and W can be swapped in Settings) |
| Space | Load the launch, let go in the yellow zone, then hold to accelerate | Fire at the locked target |
| E | | Barrel roll, free |
| T B G V | | Cobra, Loop, Kulbit, Tumble. Unlocked by Stunt school, each uses a charge |
| Shift | | Boost. The only thing that uses fuel |
| Q | Brake | Airbrake |
| Esc | Pause | Pause |

Phones get a stick and buttons.

## How it fits together

- Each plane line does one job for you. Fighter jets auto-aim at targets well off the nose, other planes need them straight ahead (auto-fire is a setting, off by default), turboprops do a trick through every ring, strike planes hold the best glide.
- Three upgrade trees (Distance, Shooting, Tricks), plus combos that need two of them.
- Flights earn research. Research unlocks the next plane and gold buys it. Rank 3 and up needs two planes from the rank below.
- Every plane has a named feature and is clearly stronger at its line's job than the one before. The Planes tab shows the numbers side by side.
- Four maps, each with its own weather, landmarks, flying conditions and plane paint.
- Admin mode is a separate save with unlimited gold and everything open. Type `admin` in the hangar, or tap the Settings heading five times.
- Three daily challenges, one per playstyle, change at local midnight. Finishing all three builds a streak.
- Restart game (in Settings and on the pause screen) erases all progress after a confirmation and keeps your settings.
- Hits and bad landings never end a flight early. Bosses can be shot, out-tricked or outrun.

## Code

- `js/flight.js`: the flight model. `TUNING` at the top holds the flight feel, camera, contrails and engine sound numbers.
- `js/data.js`: areas, enemies, upgrades, planes, daily challenges and prices.
- `js/progress.js`: saves, shop rules and payouts.
- `js/terrain.js`: the terrain height function, in JavaScript for physics and GLSL for drawing. Keep both the same.
- `js/scene.js`: terrain, air, clouds, effects, camera and the quality governor that aims for 60 FPS.
- `js/aircraft.js`: the three procedural airframes. `js/sheet.js`: the turnaround sheet behind Inspect.
- `js/main.js`, `js/audio.js`: input, screens and sound.
- `vendor/`: three.js 0.160.1 (MIT).

```bash
npm test
```

```bash
npm run balance
```
