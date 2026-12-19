# Amber Mail Run 琥珀邮航

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/m668689/amber-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/m668689/amber-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

[![Play offline](https://img.shields.io/badge/play-offline%20in%20your%20browser-2e6b57)](https://github.com/m668689/amber-mail-run)
[![License: MIT](https://img.shields.io/badge/license-MIT-f2c14e)](LICENSE)
[![No assets](https://img.shields.io/badge/art-100%25%20canvas%20paths-4a7fb5)](game/src/render-sky.js)

**About:** A dawn mail-plane ring course. You fly the little orange mail
plane AM-7 out of the valley at sunrise, thread eight glowing rings over
terraced hills, a river bend, a lit-window village, windmills and a
lighthouse coast, then bring her home to the runway before the mail goes
cold. Chase view, lit instruments, big altitude/speed/heading readouts —
and a stall that bites if you dawdle.

## How to play

| Keys | What |
| --- | --- |
| ← → or A D | bank & turn |
| ↑ ↓ or W S | climb & dive |
| Shift / Ctrl or + − | throttle |
| Space | boost (watch the blue bar; it refills) |
| Mouse hold + move | steer |
| P / R / M | pause / restart / mute |

- Rings must be threaded **in order** — the next ring glows cyan, later
  rings are blue, threaded rings turn green. Dead centre pays up to +500
  bonus on top of the 1000 per ring; cross wide and the ring stays lit
  while the arrow points you back. Only time is lost.
- Below **49 kt** she stalls: nose drops, sink builds, warning sounds.
  Lower the nose or add throttle.
- Wind gusts roll off the hills; the compass, minimap and next-ring
  arrow keep you oriented.
- After ring 8, follow the **glide diamond** down final approach and
  touch down on the runway: aligned, gentle, not too fast, wings level.
  Firm arrivals cost hull. Terrain and water end the run.
- Score = ring points + time bonus + hull bonus. Grades S/A/B/C.
  Best score is kept in your browser.

## Run it

Static files, no build step, no network, no assets — every picture is a
canvas path and every sound is synthesised WebAudio (engine hum tracks
the throttle, ring chimes, stall warning, landing thud).

```sh
node serve.ts          # then open http://localhost:8080
```

Hand-in program (copies `game/` + `screenshots/` to `/output` and writes
the judge dossier with the vendored make.fun library):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Source layout

One clear job per file under `game/src/`:

- `config.js` — tuning numbers, palette, course and runway constants
- `random.js` — seeded RNG and math helpers (deterministic given seed)
- `terrain.js` — analytic valley: terraces, river, village, coast, landmarks
- `flight-model.js` — throttle/pitch/bank/stall/gusts, touchdown judging
- `course.js` — eight rings, centre bonus, score, grade, glide deviation
- `autopilot.js` — scripted pilot for screenshots, selftest and Node tests
- `render-sky.js` — perspective camera, dawn sky, terrain mesh, landmarks, rings
- `render-plane.js` — the vector mail plane: banking, prop, trails, nav lights
- `hud.js` — compass, big readouts, lit instruments, minimap, screens
- `input.js` — keyboard + mouse steering
- `audio.js` — procedural WebAudio
- `shots.js` — screenshot scenes, flown by the autopilot to real states
- `main.js` — boot, screen state machine, fixed-step loop

## Verification

- `?selftest=1&seed=7` flies the whole course on autopilot in the browser
  and reports `SELFTEST PASS rings=8/8 time=124.7 score=12038 grade=A
  hull=99` — the identical line the Node logic tests produce from the
  same simulation modules. The autopilot lands 8/8 on 100/100 seeds.
- Screenshots are real browser renders of autopilot-flown states
  (seed 13): banking toward the cyan ring 2 over the village and coast,
  the title card over the opening leg, short final on the glide path with
  the runway clear of the airframe, and the completed landing with
  touchdown quality, time, score and grade. No number in them is staged
  by hand.
