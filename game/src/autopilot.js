// A scripted mail pilot: proportional steering toward the current target
// (ring centre, approach fix, runway threshold), altitude hold by pitch,
// throttle by leg, a flare over the threshold. It flies the screenshot
// scenes, the browser selftest and the Node completion tests, so every
// staged frame is a state the real simulation genuinely reached.

import { GLIDE_SLOPE, PLANE, RUNWAY, STEP } from './config.js';
import { createCourse, currentTarget, finalResult, runFinished, stepCourse } from './course.js';
import { clamp, wrapAngle } from './random.js';
import { terrainHeight } from './terrain.js';

/** One step of autopilot stick input for the current course state. */
export function autopilotInput(course) {
  const f = course.flight;
  let target = currentTarget(course);
  // Overshot the runway still airborne: go around via the approach fix.
  if (target.kind === 'runway' && f.y > RUNWAY.thresholdY + 220 && f.alt > RUNWAY.alt + 25) {
    target = { x: RUNWAY.approachX, y: RUNWAY.approachY, alt: 170, kind: 'approach', label: 'GO AROUND' };
  }
  let dx = target.x - f.x;
  let dy = target.y - f.y;
  if (target.kind === 'runway') {
    // Steer for the extended centreline, not the touchdown point, so the
    // nose settles northbound instead of chasing the aim point sideways.
    // The 260 m lookahead keeps the correction firm enough that gusts
    // cannot park the plane beside the strip (half-width 23 m).
    dx = RUNWAY.centreX - f.x;
    dy = 260;
  }
  const dist = Math.hypot(dx, dy);
  const wantedHeading = Math.atan2(dx, dy);
  const headingError = wrapAngle(wantedHeading - f.heading);
  const bankLimit = target.kind === 'runway' ? 0.5 : 0.88;
  const bank = clamp(headingError * 1.5, -bankLimit, bankLimit);

  // Altitude: chase the target height, but never descend into the ground.
  let wantedAlt = target.alt;
  const aheadX = f.x + Math.sin(f.heading) * 260;
  const aheadY = f.y + Math.cos(f.heading) * 260;
  const safeAlt = Math.max(terrainHeight(f.x, f.y), terrainHeight(aheadX, aheadY)) + 55;
  if (target.kind === 'ring') wantedAlt = Math.max(wantedAlt, safeAlt);
  const climbWanted = clamp((wantedAlt - f.alt) * 0.22, -8.5, 8.5);
  let pitch = Math.asin(clamp(climbWanted / Math.max(f.speed, 20), -0.4, 0.4)) / PLANE.maxPitch;

  // Throttle by leg: cruise between rings, slow and steady on final.
  let wantedSpeed = 52;
  if (target.kind === 'approach') wantedSpeed = 44;
  if (target.kind === 'runway') {
    // Distance still to run to the threshold drives speed and the flare.
    const along = RUNWAY.thresholdY - f.y;
    wantedSpeed = along > 420 ? 40 : 35;
    // Ride the glide path: feed the path's own sink rate forward so the
    // plane tracks the path instead of settling a fixed height above it,
    // then flare over the threshold to a gentle touchdown sink.
    const glideAlt = RUNWAY.alt + Math.max(0, along) * GLIDE_SLOPE;
    let glideClimb = -GLIDE_SLOPE * f.speed + clamp((glideAlt - f.alt) * 0.3, -1.6, 1.6);
    if (along < 190 && f.alt < RUNWAY.alt + 34) {
      glideClimb = Math.max(glideClimb, -2.2);
      wantedSpeed = 33;
    }
    pitch = Math.asin(clamp(glideClimb / Math.max(f.speed, 20), -0.35, 0.35)) / PLANE.maxPitch;
  }
  const throttleDelta = clamp((wantedSpeed - f.speed) * 0.09, -1, 1);
  return { pitch: clamp(pitch, -1, 1), bank, throttleDelta, boost: false };
}

/**
 * Fly a whole run on autopilot. stopWhen(course) may end it early (the
 * screenshot scenes stop mid-flight); otherwise it flies to landing/crash
 * or the time cap. Returns the course for inspection.
 */
export function flyAutopilot(seed, { maxSeconds = 260, stopWhen = null } = {}) {
  const course = createCourse(seed);
  const steps = Math.round(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepCourse(course, autopilotInput(course), STEP);
    if (stopWhen && stopWhen(course)) break;
    if (runFinished(course)) break;
  }
  return course;
}

/** The one-line selftest verdict, identical in Node and in the browser. */
export function selftestLine(seed) {
  const course = flyAutopilot(seed);
  const result = finalResult(course);
  const pass = result.landed && result.rings === 8;
  return `SELFTEST ${pass ? 'PASS' : 'FAIL'} rings=${result.rings}/8 `
    + `time=${result.time.toFixed(1)} score=${result.total} grade=${result.grade} `
    + `hull=${result.hull}${result.landed ? '' : ` reason=${result.reason}`}`;
}
