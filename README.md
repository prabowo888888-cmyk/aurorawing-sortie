# aurorawing-sortie
[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/prabowo888888-cmyk/aurorawing-sortie/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/prabowo888888-cmyk/aurorawing-sortie/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Aurora Wing Sortie** puts you in the leather seat of a little sunset-orange prop plane over the Aurora Coast: sea and beach to the west, patchwork fields and a winding river below, the lamplit town of Emberwick off one wing, and forested hills rising in the east. The evening gives you three kinds of work in rotation — thread six glowing aurora rings in order, drop a cargo crate by parachute onto a smoke-marked meadow, then bring the aircraft home to the strip, slow and gentle and near the centreline. Every round asks a little more of you, and the fuel gauge, the airframe and the stall all have opinions about how you fly.

The flight model rewards a disciplined hand. Throttle is a lever that stays where you leave it, banked turns bleed speed, the wing lets go with a buffet and a dropping nose when you get slow and greedy, and a gusting sea wind pushes you sideways on final approach while the windsock tells the truth about it. Arrive gently and the touchdown pays a bonus; arrive heavy and the gear groans, the damage climbs, and the next landing has to be kinder. Park on the apron with the engine quiet and the ground crew refuels and patches you up. Chase view and a lit-gauge cockpit view (with artificial horizon and reflector sight) are one key apart, and the whole soundscape — puttering engine, wind over the wings, ring chimes — is synthesized live, with nothing loaded from anywhere.

## Run it

You need Node.js 22 or later and a desktop browser. From this folder:

```sh
node serve.ts
```

Then open the address it prints (http://localhost:8080) and press Enter to fly. Any static file server pointed at `game/` works just as well; the game is plain HTML and ES modules with no build step and no network requests. To produce the hand-in bundle exactly as the grader sees it:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **W / S** (or Shift / Ctrl) — throttle lever up and down
- **↑ / ↓** — climb and descend; **A D** or **← →** — bank left and right
- **Hold the mouse** — steer toward the pointer
- **SPACE** — drop the cargo crate in the air, wheel brake on the ground
- **C** — chase view / cockpit view; **P** — pause; **R** — restart the sortie; **M** — mute

Watch the big altitude, airspeed and heading readouts, keep her above the 52-knot stall, and mind the fuel: a dry tank turns the rest of the sortie into a glide.

## How it is built

Canvas 2D with a hand-rolled 3D projection — no libraries, no assets, everything drawn and sounded from code. The source is split by job: `flight-model.js` flies the aircraft, `terrain.js` builds the coast, `aircraft.js` draws the machine, `instruments.js` lights the panel, `missions.js` runs the sortie board, `camera.js` keeps the chase honest, `audio.js` synthesizes the sound, and `shots.js` composes the deterministic screenshot scenes (`?shot=cover`, `rings`, `landing`, `cockpit`).

---

<sub>Built for the make.fun bounty “Make the best flight game”. The badges above track this entry's rank and reward on make.fun.</sub>
