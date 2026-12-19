# Amber Mail Run — build log

Competition: best-flight-game-20261219-1200 (opened 2026-12-19 20:00 CST,
deadline 2026-12-20 20:00 CST, pot $100, top 50 paid, free entry; blind
round 1 cutoff 2026-12-20 02:00 CST).
Repo dir: ~/workspace/makefun-trial/flightgame-build/ (repo layout at root,
planned name m668689/amber-mail-run — main session creates it).
Kit: ~/workspace/makefun-trial/flightgame-kit-x/best-flight-game-20261219-1200-kit/.
Pre-registration: flightgame-build/PRE-REGISTRATION.md (written before code).
**Submit gate reminder: before submitting, Claude AND ChatGPT reviews, each
≥2 rounds, data-first, P0s landed, post-fix results fed back
(~/workspace/makefun-trial/submit-gate.md). This build session did NOT do
reviews, repo creation, push, bundling or submitting — main session does
those. github-pat.txt / makefun-keypair.json were never opened or printed.**

## 2026-12-19 ~20:40–21:30 CST — build complete, all verification gates pass

- Read submit-gate.md, kit competition.yaml + RULES.txt task/judge/gate
  sections, and the cardgame-build STATUS.md cloud-PC playbook only — no
  art/code/scenes reused; this is a new original game.
- Files authored in-session: game/index.html,
  game/src/{config,random,terrain,flight-model,course,autopilot,
  render-sky,render-plane,hud,input,audio,shots,main}.js, main.ts,
  README.md (make.fun badges assume m668689/amber-mail-run), shots.json
  (4 shots, seed 13), .makefun/owner.json (wallet
  H3kLSRUXdm7NatqGKMdTCBEzvMbrNhUtaANgbzV74vz3), PRE-REGISTRATION.md.
  Authored total 2,665 lines incl. main.ts/README/index (render-sky.js
  ~600, hud.js ~470).
- vendor/makefun-game.ts, serve.ts, LICENSE copied unchanged from kit
  starter (vendor sha256 dc671875… — matches kit byte for byte).
- Game as pre-registered: dawn mail-plane ring course, chase view over
  terraced hills / river bend / lit-window village / windmills /
  lighthouse coast / home runway; 8 sequential glowing rings (1000 +
  up to 500 centre bonus), then a judged runway landing (alignment,
  sink, speed, bank; firm arrival costs hull, overrun crashes); timer,
  score + time/hull bonuses, S/A/B/C grade, hull, stall warning below
  25 m/s (≈49 kt), terrain/water collision, deterministic wind gusts,
  compass strip, minimap, next-ring arrow + distance, ILS-style glide
  diamond + centreline deviation on final. Controls: Arrows/WASD pitch
  & bank-turn, Shift/Ctrl or +/− throttle, Space boost (meter refills),
  mouse hold-steer, P pause, R restart, M mute, Enter start. Title,
  pause, win (time/rings/score/grade) and crash screens. Procedural
  WebAudio (engine hum tracks throttle/speed, ring chime brighter dead
  centre, stall buzz, wind, touchdown thud, fanfare). Zero external
  assets/network (grep: no http(s) URLs, no fetch/XHR/WebSocket in
  game/), canvas 1280×800 letterboxed, shot/selftest backing pinned to
  exactly 1280×800, deterministic given seed.
- **Node logic test** (/tmp/flight-test.mjs): **31 PASS, 0 FAIL** —
  throttle→speed both ways; pitch→climb/dive+speed gain; bank→turn
  sign and turn-rate higher when slow; stall at low speed; boost adds
  speed and drains; ring dead-centre pass (≥1450), wide crossing miss
  (ring stays, no score), edge pass scores less; landing criteria
  (gentle aligned ok; hard sink / too fast / cross-heading / banked /
  off-runway all rejected); terrain contact crashes; terrain facts
  (sea is water, village flat ≈20 m, runway flat ≈14 m, west hills
  >110 m); **autopilot lands 8/8 on 20/20 seeds, times 116.5–121.4 s,
  scores 11873–12325**; same-seed determinism identical, different seed
  differs; shot staging states genuine (below). Seed 7 line:
  `SELFTEST PASS rings=8/8 time=119.1 score=12187 grade=A hull=100`.
- **Real-browser selftest PASS** (cloud-PC headless Edge, fresh profiles
  D:\data\flight\prof-*, game served by new scheduled task FlightServe,
  HttpListener on :8097, files in D:\data\flight\game, sha256 of
  transferred files verified identical; Douyin Edge untouched, 0 flight
  Edge processes afterwards, FlightServe left running like CinderServe;
  Available MBytes 735 before, 650–744 during, 363 at last check —
  cloud PC is memory-tight, main session may want to stop FlightServe
  after reviews): seed 13 `SELFTEST PASS rings=8/8 time=117.8
  score=11986 grade=A hull=100` and seed 7 `… time=119.1 score=12187
  grade=A hull=100` — both identical to Node. Note: bare `ssh cloudpc`
  resets; used `ssh -F /home/hatch/.ssh/config` + TUNNEL_PROXY exported.
  One stale-profile run returned the previous seed's cached modules —
  fresh profile per shot is mandatory (now prof-*-r6).
- **Screenshots** (real Edge renders, 1280×800, JPEG q88, all ≤256 KiB,
  seed 13, every state flown by the autopilot through the real sim —
  no hand-staged numbers):
  1-flight 133,102 — cover: banking −19° toward ring 3 at 380 m
  (t=25.6 s, alt 294 m/964 ft, 103 kt, HDG 030°, score 2803, rings
  2/8), village roofs below, river/coast/sunrise, compass + minimap +
  big ALT/SPD + lit horizon/altimeter/speed/hull instruments.
  2-title 144,110 — title + controls over the opening leg, ALT/SPD
  readouts, start prompt.
  3-approach 125,242 — short final (t=97.5 s, 508 m to runway, 345 ft,
  82 kt, HDG 012°), runway ahead with threshold keys/edge lights,
  glide diamond HIGH + 20 m LEFT centreline readout, rings 8/8.
  4-landing 119,226 — real completed landing (1:57, 8/8, ring 11000 +
  time 386 + hull 600 = 11986, grade A, hull 100, stopped at 10 kt on
  the runway), win panel over the plane/runway.
  Viewed all 4 full-size plus HUD and plane crops; fixes after round 1
  (quality reasons): cover re-staged from ring 4 (ring off-frame left,
  village unseen) to ring 3 seed 13 (ring + village + coast in frame);
  title panel shrunk and full HUD suppressed on title (was clipping
  score/heading); start/restart prompts no longer blink-hide or overlap
  the instrument panel; target guide hidden once finished; rollout
  braking strengthened and overrun made a crash (was "landed" at
  60 kt at the far end); glide-guide slope aligned with autopilot
  (0.17); fog softened, terrain cell seams sealed, ground fill under
  the mesh (low foreground showed sky), runway surroundings grassed.
  Re-shot and re-verified after fixes; final re-shoot byte-identical
  sizes confirm deterministic renders.
- **Determinism:** main.ts run twice (out/out2) → byte-identical
  (diff -r silent); dossier.json sha256 909e0803…, 790,847 B.
  out/ and out2/ deleted afterwards (main session re-runs main.ts
  before its check, else dossier_size shows skip).
- **Kit check** (`node cli/makefun.mjs check --kit . --repo
  <build> --worktree`, run in kit dir with out/ present): **7 pass /
  1 fail / 16 skip / 5 at-submission**. Pass: competition_open,
  snapshot, license_osi, entrypoint, screenshot_caps (largest 144,110
  ≤ 262,144), dossier_size (790,847 < 1,572,864), entry_vendor.
  Fail: transcripts_present (no bundle yet — expected; main session
  bundles). At-submission (need the GitHub repo): repo_public,
  repo_owner, repo_created_after_open, commit_in_repo,
  duplicate_snapshot.
- **Usage log:** ~/workspace/makefun-trial/muse-usage-flightgame.jsonl
  created EMPTY — main session must SELECT this subagent's rows from
  agent.agent_message_token_usage after the session ends and append
  them before bundling (known limitation: rows land after session end).
- **Deviations from PRE-REGISTRATION:** none of substance. Staging
  details: cover is ring 3 (not a generic mid-course ring) seed 13 —
  chosen because it is the banking moment with ring, village, river
  and coast all in frame; approach/landing/title same seed for a
  coherent set. Grade thresholds set so the autopilot's clean run is
  A (S needs a near-perfect human run: ≥12300).
- **Main session must:** (1) Claude + ChatGPT reviews ≥2 rounds each,
  data-first (brief + screenshots + key source + the measured numbers
  above), land/decline P0s, feed back post-fix results
  (submit-gate.md — no submit before this; blind round 1 cutoff
  2026-12-20 02:00 CST); (2) create public repo
  m668689/amber-mail-run after opening (Env 2 browser), push via
  long-term PAT (never printed), set About (website = bounty page,
  topic makefun); (3) fill muse-usage-flightgame.jsonl, bundle
  transcripts (this session + parent) with --redact-secret-file for
  github-pat.txt + makefun-keypair.json, verify 0 occurrences;
  (4) re-run main.ts + kit check with bundle, sign + submit, check
  status stage checked, record submission ID + claim code.
  Deadline 2026-12-20 20:00 CST.
- **Not done by this session (per task):** no git write commands, no
  repo creation, no push, no bundle, no submit, no reviews.
  github-pat.txt / makefun-keypair.json never opened or printed.
  competition-watch.md / submission-status.md untouched.

## 2026-12-19 ~21:35–22:10 CST — round-1 review fix round (Claude 7/10, ChatGPT 8.5/10)

Reviews read: review-brief-ambermail-20261219.md,
review-claude-ambermail-20261219.md, review-chatgpt-ambermail-20261219.md.
This session did the fix round only: no repo/push/bundle/submit/round-2.
github-pat.txt / makefun-keypair.json never opened or printed. All merged
P0/P1 items landed; none declined. Authored lines now 2,747 (game/src +
main.ts).

### P0 fixes
1. **Cover re-picked + ring recolour.** Next ring is now cyan (#25e2ff)
   with white-hot core + glow; later rings plain blue (#4da3ff), done
   green — same colours on minimap, ring pips, target arrow and a new
   title legend. Plane view offset left/low in flight (planeView in
   render-plane.js, blends to centred as AGL→0 so touchdown sits over
   the strip). Cover is now ring 2 at 168 m (t=18.7 s, bank +8°, HDG
   038°, 858 FT MSL, 101 KT, score 1410, rings 1/8): ring bbox
   [602,326]–[806,535] = **204×209 px** (was 110×109), **100% of the
   circumference clear of plane/prop** (sampled 144 points against the
   airframe polygons), village + church tower below the ring, sea to the
   right, river/coast/lighthouse in frame, plane still ~570 px wingspan.
   Downscaled and viewed at 25% (320×200), 15% (192×120), 10% (128×80):
   cyan ring + orange plane unmistakable at all three; 858/101 readable
   at 25%, HUD shapes only at 15/10%.
2. **Wingtip trails** fade per-segment by age and by speed
   (strength = clamp((speed−16)/34)), zero when not flying; staged
   trails shortened/speed-scaled in seedTrails. No posts in the landing
   shot, no strings to the edge in the cover. Node mock-ctx test asserts
   0 trail strokes stopped, 30 fading strokes in flight.
3. **Victory trigger verified.** MAIL DELIVERED only from
   finalResult().landed = phase 'landed', reachable only via
   judgeTouchdown() ok → phase 'rollout' → speed <5 m/s → 'landed'
   (overrun in rollout = crash). Capture state seed 13: stopped at
   x=258, y=3398 (248 m past threshold, 2 m left of centreline), alt
   15.2 m MSL / 1.2 m AGL, speed 4.9 m/s (10 KT), bank 0.0°, sink 0.
   Touchdown itself: t=121.3 s, sink −2.2 m/s, 2 m left, 64 KT, bank
   −1.9°. Win card narrowed/shifted left (520 px, x56–576) and the
   runway surface is now drawn in segments — before, the single polygon
   vanished once the threshold was behind the camera, which is why the
   old landing background was plain grass. Asphalt + edge lights now
   visible both sides of the stopped plane.

### P1 fixes
4. **Cover artefacts identified + fixed.** Grey ring far-left was later
   ring 4 (pale blue at alpha 0.5 over orange sky); dark grid object at
   ~(150,515) was the home runway 2.9 km away (19×12 px). Later rings
   are now solid blue with a faint disc and only next+one are drawn in
   the world (minimap shows all); the runway fades in only within
   ~1.95 km of the threshold. Windmills verified rendering as towers +
   blades (visible left of the title card); the grid object was never a
   windmill.
5. **Title** panel 800×566 (44.2% of frame) → 680×480 (**31.9%**, −28%
   area), shifted right, near-opaque; live gauges removed behind title;
   plane, river, windmills and valley visible around it; all controls,
   ring legend and miss rule readable.
6. **Approach re-picked + final reworked.** Glide slope 0.17→0.14,
   runway moved north (threshold 2950→3150) and ring 7/8 altitudes
   lowered (235→215, 205→165) so the final is flyable at a gentle sink;
   autopilot glide feedforward (was settling +14.7 m above path) and
   centreline steering lookahead 520→260 m (was parking 19–27 m off
   centreline; 6/100 seeds used to crash beside the strip, now 100/100
   land). Approach shot: 242 m from threshold (HUD 293 m to aim point),
   runway bbox **118×88 px** (was 80×89, +48% width), fully clear of the
   offset plane, sink **−950 fpm** amber (was −1305 red), glide dev
   −0.8 m. Glide gauge: HIGH labelled at top, LOW at bottom, ON PATH
   status, centreline offset inside the same panel (7 m LEFT).
7. **Landing card**: touchdown-quality line from real sim values
   ("Touchdown -2.2 m/s · 2 m left of centreline · 64 kt"); altitude
   readout switches to ALT AGL below 60 m AGL (4 FT on the ground, 97 FT
   on approach) and labels ALTITUDE MSL above; sink colour green/amber/
   red against the −7 m/s touchdown limit; grade badge and Press R pill
   separated (pill below-right of card).

### Hypothesis answers (measured, for round-2 feed-back)
- **Alt dial**: needle was altitudeFt/1000 clamped — pegged above
  1000 ft. Now wraps per 1000 ft like a real altimeter (cover 858 FT
  needle at 0.86 rev; landing 50 FT MSL needle near zero, consistent
  with the AGL readout showing 4 FT).
- **Altitude datum**: big readout was MSL; runway elevation 14 m
  (46 ft), terrain at threshold exactly 14.0 m. Now labelled MSL / AGL
  as above.
- **Artificial horizon**: direction was correct (nose down → horizon
  line up, bank rolls it opposite) but scale was 130 px/rad
  (2.3 px/deg), so −9° pitch left only ~28% blue. Now 80 px/rad
  (1.4 px/deg) with ±10° ladder ticks; approach shot pitch −7.7°.
- **Grade S**: thresholds were S≥12300/A≥11000/B≥9500. Autopilot over
  100 seeds: min 11656, median 11984, p90 12169, max 12309 — S was
  reachable but only 1/100 after the longer final, so S retuned to
  **≥12200** (4/100 autopilot seeds; seed 13 = 11825 A). Theoretical
  ceiling: rings 12000 + hull 600 + time bonus (course path 5396 m;
  even at a flat 78 m/s the bonus caps ≈970) ≈ 13,570, so S is hard
  but well inside reach for a near-centre human run.
- **Glide diamond**: shows plane position vs path — top = HIGH (above
  path), bottom = LOW, centre dot = on path; deviation in metres,
  diamond clamped ±62 m. Now labelled both ends + ON PATH/HIGH/LOW.
- **Ring miss**: crossing the ring plane outside the 30 m radius =
  miss, no points, no hull penalty, ring stays next and lit, arrow
  points back; only time is lost. HUD: "Missed the ring — circle
  back!" message + title line stating the rule.
- **Plane shadow**: already existed; strengthened and offset
  west-southwest by height (dawn sun), visible under the stopped plane
  and on approach.
- **Keyboard feasibility**: added quantised pilots to the Node tests.
  0.25-step stick sampled 5 Hz with 150 ms delay: **20/20** seeds land
  8/8. Binary keys only (press/release decisions 5 Hz, 150 ms delay,
  stick ramp + expo exactly as input.js): **17/20** — and this required
  tuning: before, binary-key pilot was 0/20. Keyboard feel changed:
  stick ramp 1.6/s, release 2.2/s, pitch expo 1.4, bank expo 1.25
  (tap = nudge fine enough to flare, hold = manoeuvre).
- **ChatGPT measures**: cover ring circumference visible 100% (204 px
  wide); recognisable at 25/15/10% (viewed); approach runway bbox
  80×89 → 118×88 px; title panel 44.2% → 31.9% of frame; autopilot
  split seed 13: rings done 85.3 s, touchdown 121.3 s, stopped 123.8 s
  (approach+landing 38.5 s); ring crossings at 51.8–52.1 m/s, angle to
  ring normal 4–31°, centre distance 3.5–13.2 m against the 30 m
  radius; final correction: 500 m out lateral −15 m / AGL 58 m at
  t=101.1 s → touchdown 2 m left at t=121.3 s (20.2 s / ~500 m to
  correct, sink −950 fpm at the approach frame).

### Re-verification after fixes
- **Node tests 44 PASS / 0 FAIL** (was 31; extended: touchdown quality
  fields, trail fade mock-ctx, cover ring ≥200 px + plane offset,
  approach sink/glide, landing stopped-on-runway + centred plane,
  autopilot 100/100, S reachable, both quantised pilots).
  Seed 7: `SELFTEST PASS rings=8/8 time=124.7 score=12038 grade=A
  hull=99`; seed 13 score 11825 grade A hull 99 (touchdown sink
  −2.2 m/s costs 1 hull).
- **Cloud-PC Edge** (fresh profiles prof-*-r9, tarball sha256 verified
  on transfer, Douyin Edge untouched, 0 flight Edge processes after,
  profiles r7–r9 cleaned up, Available MBytes 742 before / 743–784
  during): selftest seed 13 and seed 7 **byte-identical lines to
  Node**. Screenshots real renders 1280×800 JPEG q88: 1-flight 135,702;
  2-title 131,352; 3-approach 114,091; 4-landing 120,526 (all
  ≤262,144). Viewed full-size, ring/glide/win crops, cover downscaled
  25/15/10%. Approach/landing PNGs byte-identical across r8/r9 shoots
  (deterministic renders).
- **main.ts twice byte-identical** (diff -r silent), dossier.json
  774,034 B sha256 ffb0b066…; out/ and out2/ deleted afterwards (main
  session re-runs main.ts before its check).
- **Kit check: 7 pass / 1 fail (transcripts_present only, expected
  pre-bundle) / 16 skip / 5 at-submission.**
- README updated: cyan/blue/green ring legend, miss rule, new selftest
  line, 100/100 autopilot, screenshot descriptions. No network/assets
  in game/ (grep 0).
- **Deviations**: cover is ring 2 (not ring 3) seed 13 — ring-3 moment
  could not get the full circumference clear of the wing (85–88%);
  ring 2 gives 100% with village/coast in frame. Course geometry
  changed (runway north, ring 7/8 lower, glide slope) to make the
  final genuinely gentle rather than staging a flare frame.
- **Main session must still**: round-2 reviews with these results fed
  back (submit-gate.md), repo/push/bundle/submit. Blind round 1 cutoff
  2026-12-20 02:00 CST. FlightServe left running on the cloud PC.
