# Amber Mail Run — pre-registration (written before building)

Competition: best-flight-game-20261219-1200 (opened 2026-12-19 20:00 CST,
deadline 2026-12-20 20:00 CST, pot $100 top 50, free; blind round 1 cutoff
2026-12-20 02:00 CST). Planned repo: m668689/amber-mail-run (main session
creates it after opening; this session does not create/push/bundle/submit).
Submit gate: Claude AND ChatGPT reviews, each ≥2 rounds data-first, P0s
landed, post-fix results fed back — before any submit
(~/workspace/makefun-trial/submit-gate.md).

## Judging facts that shape the build (from kit RULES.txt)
- Judge sees a contact sheet (cover first, ≤768×480) + a short source
  outline (file names + first declarations). Screenshots dominate.
- Required in screenshots: cockpit/chase view over recognisable terrain,
  aircraft in frame with instruments lit, runway or target ring ahead,
  altitude/speed/heading on HUD. Readable when shrunk.
- Static game/ only, no network, no external assets; 3–4 screenshots
  ≤256 KiB, long side ≤1280, short side ≥480; main.ts + vendor unchanged.

## Game fixed in advance
"Amber Mail Run": dawn mail-plane ring course, chase view. Fly 8 sequential
glowing rings at varied altitude/heading over terraced hills, a river bend,
a lit-window village, windmills and a lighthouse coast, then land on the
home runway. Timer, score (ring + centre bonus + landing/time/hull bonus),
hull, stall warning, terrain/water collision, wind gusts, compass strip,
minimap, next-ring arrow + distance, glide guidance on final.

## Decisions locked before code
- Canvas 1280×800 logical, letterboxed; shot/selftest mode pins backing
  store to exactly 1280×800 (card-game lesson: never CSS-upscale 300×150).
- Pure simulation modules (config/random/terrain/flight-model/course/
  autopilot) with no DOM, so Node tests and browser selftest run the same
  code and must agree exactly. Fixed step 1/60, seeded RNG (mulberry32),
  deterministic given seed.
- Flight model: throttle→target speed, pitch→climb/dive, bank→turn rate
  (tan-bank law, scaled for playability), stall below threshold speed
  (nose drop + sink + warning), Space = boost (meter-limited), gusts are
  a deterministic function of time+seed.
- Controls: Arrows/WASD pitch & bank-turn, Shift/Ctrl and +/− throttle,
  Space boost, mouse steer optional (hold/drag), P pause, R restart,
  M mute, Enter start. Documented on title screen and README.
- Landing judged on touchdown point (runway strip), heading alignment,
  vertical speed, airspeed and bank; grades S/A/B/C on win screen with
  time/rings/score. Terrain/water contact outside a survivable touchdown
  is a crash screen. No fake numbers: every HUD/screenshot figure comes
  from the simulation state.
- Rendering: hand-rolled perspective projection, painter-sorted terrain
  grid (terraces/fields/river/coast), vector plane large in frame
  (banking, spinning prop, exhaust + wingtip trails), lit instrument
  panel (horizon, altimeter, speed, throttle, hull), big ALT/SPD/HDG.
  Zero external assets; procedural WebAudio (engine hum tracks throttle,
  ring chime, stall warning, landing thud).
- Source split by job, names = declarations the outline shows:
  config, random, terrain, flight-model, course, autopilot,
  render-sky (sky+terrain+landmarks), render-plane, hud, input, audio,
  shots, main.
- Screenshots (real Edge renders, 1280×800 JPEG q88, each ≤256 KiB),
  staged only by flying the real simulation with the autopilot to genuine
  states, disclosed in STATUS.md: 1-flight (cover: banking chase view,
  ring ahead centred, terrain/river/village, HUD + instruments),
  2-title, 3-approach (final runway approach + glide guidance),
  4-landing (win screen over runway, time/score/grade).

## Verification gates (all must pass; report measured numbers)
1. Node logic tests: throttle→speed, pitch→climb/dive, bank→turn, stall,
   ring pass/miss, collision, landing success/fail, autopilot completes
   course+landing across ≥10 seeds, same-seed determinism identical.
2. Real-browser ?selftest=1 PASS on cloud-PC headless Edge, identical
   result to Node (fresh profile, own serve task/port, Douyin Edge
   untouched, Available MBytes reported, Edge processes cleaned up).
3. 4 screenshots from real Edge renders, viewed full-size + HUD/plane
   crops; fix overlaps/illegibility and re-shoot.
4. main.ts twice byte-identical; kit check passes except
   transcripts_present / at-submission items.
5. STATUS.md with measured numbers, screenshot sizes/provenance,
   deviations with quality reasons, and main-session next steps.

Deviations from this file, if any, are recorded in STATUS.md with reasons.
