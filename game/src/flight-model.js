// The mail plane's flight model: throttle drives airspeed, pitch trades
// speed for climb, bank turns the nose (tan-bank law, scaled up a little so
// a ring course is flyable at mail-plane speeds), and flying too slowly
// stalls — nose drops, sink builds, warning sounds. Wind gusts are a
// deterministic function of time and seed. No DOM here: Node tests fly the
// exact code the browser flies.

import { LANDING, PLANE, RUNWAY } from './config.js';
import { clamp, wrapAngle } from './random.js';
import { isWater, onRunway, terrainHeight } from './terrain.js';

export const PHASE_FLYING = 'flying';
export const PHASE_ROLLOUT = 'rollout';
export const PHASE_LANDED = 'landed';
export const PHASE_CRASHED = 'crashed';

export function createFlight(seed) {
  return {
    seed,
    x: PLANE.startX, y: PLANE.startY, alt: PLANE.startAlt,
    heading: PLANE.startHeading, pitch: 0, bank: 0,
    speed: PLANE.startSpeed, throttle: PLANE.startThrottle,
    verticalSpeed: 0, turnRate: 0,
    boostLeft: PLANE.boostSeconds, boosting: false,
    stalled: false, hull: 100, phase: PHASE_FLYING,
    time: 0, propAngle: 0, gustRoll: 0, windX: 0, windY: 0,
    touchdown: null, crashReason: '',
  };
}

/** Deterministic gust field: lateral wind and a rolling nudge. */
export function gustAt(seed, time) {
  const p = (seed % 97) * 0.37;
  return {
    windX: 3.6 * Math.sin(time * 0.31 + p) + 1.8 * Math.sin(time * 0.83 + p * 2),
    windY: 2.2 * Math.cos(time * 0.23 + p),
    roll: 0.05 * Math.sin(time * 1.7 + p) + 0.03 * Math.sin(time * 3.1),
  };
}

/**
 * Advance one fixed step. input: { pitch, bank } each -1..1 (pitch + climbs,
 * bank + turns right), throttleDelta -1..1, boost boolean.
 * Returns an event string ('touchdown' | 'crash' | 'stopped' | '').
 */
export function stepFlight(state, input, dt) {
  if (state.phase === PHASE_LANDED || state.phase === PHASE_CRASHED) return '';
  state.time += dt;
  const gust = gustAt(state.seed, state.time);
  state.windX = gust.windX;
  state.windY = gust.windY;
  state.gustRoll = gust.roll;

  if (state.phase === PHASE_ROLLOUT) {
    // Rolling down the runway, brakes on, nose straightening.
    state.speed = Math.max(0, state.speed - 11 * dt);
    state.bank *= Math.max(0, 1 - 3 * dt);
    state.pitch *= Math.max(0, 1 - 3 * dt);
    state.x += Math.sin(state.heading) * state.speed * dt;
    state.y += Math.cos(state.heading) * state.speed * dt;
    state.alt = RUNWAY.alt + 1.2;
    state.verticalSpeed = 0;
    state.propAngle += dt * (6 + state.speed * 0.7);
    if (state.y > RUNWAY.farY + 40 && state.speed > 10) {
      state.phase = PHASE_CRASHED;
      state.crashReason = 'ran off the end of the runway';
      state.hull = 0;
      return 'crash';
    }
    if (state.speed < 5) {
      state.phase = PHASE_LANDED;
      return 'stopped';
    }
    return '';
  }

  state.throttle = clamp(state.throttle + (input.throttleDelta || 0) * 0.55 * dt, 0, 1);
  state.boosting = Boolean(input.boost) && state.boostLeft > 0;
  if (state.boosting) state.boostLeft = Math.max(0, state.boostLeft - dt);
  else state.boostLeft = Math.min(PLANE.boostSeconds, state.boostLeft + dt * 0.35);

  // Pitch and bank chase the stick; a stall forces the nose down.
  const wantedPitch = state.stalled ? -0.3 : clamp(input.pitch, -1, 1) * PLANE.maxPitch;
  const wantedBank = clamp(input.bank, -1, 1) * PLANE.maxBank + gust.roll;
  state.pitch += clamp(wantedPitch - state.pitch, -1.7 * dt, 1.7 * dt);
  state.bank += clamp(wantedBank - state.bank, -2.4 * dt, 2.4 * dt);

  // Airspeed: engine pulls toward the throttle's speed, climbing bleeds it.
  const targetSpeed = 15 + 60 * state.throttle + (state.boosting ? PLANE.boostThrust : 0);
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.55);
  state.speed -= Math.sin(state.pitch) * 13 * dt;
  state.speed = clamp(state.speed, PLANE.minSpeed, PLANE.maxSpeed + 12);
  state.stalled = state.speed < PLANE.stallSpeed;

  // Banked turn: rate grows with tan(bank), shrinks with speed.
  state.turnRate = Math.tan(state.bank) * 9.81 / Math.max(state.speed, 20) * 1.55;
  state.heading = wrapAngle(state.heading + state.turnRate * dt);

  const groundSpeed = state.speed * Math.cos(state.pitch);
  state.x += (Math.sin(state.heading) * groundSpeed + gust.windX) * dt;
  state.y += (Math.cos(state.heading) * groundSpeed + gust.windY) * dt;
  const stallSink = state.stalled ? (PLANE.stallSpeed - state.speed) * 0.6 : 0;
  state.verticalSpeed = Math.sin(state.pitch) * state.speed - stallSink;
  state.alt += state.verticalSpeed * dt;
  state.propAngle += dt * (14 + state.speed * 1.15 + state.throttle * 22);

  // Ground contact: a judged touchdown on the runway, or a crash.
  const ground = terrainHeight(state.x, state.y);
  if (state.alt <= ground + 1.2) {
    const verdict = judgeTouchdown(state);
    state.touchdown = verdict;
    if (verdict.ok) {
      state.hull = Math.max(1, state.hull - verdict.hullDamage);
      state.alt = RUNWAY.alt + 1.2;
      state.phase = PHASE_ROLLOUT;
      return 'touchdown';
    }
    state.hull = 0;
    state.alt = ground + 1.2;
    state.phase = PHASE_CRASHED;
    state.crashReason = verdict.reason;
    return 'crash';
  }
  return '';
}

/** Judge a ground contact: survivable runway landing, or why not. */
export function judgeTouchdown(state) {
  if (!onRunway(state.x, state.y)) {
    return { ok: false, reason: isWater(state.x, state.y) ? 'ditched in the water' : 'hit the terrain' };
  }
  const headingError = Math.abs(wrapAngle(state.heading));
  if (headingError > LANDING.maxHeadingError) return { ok: false, reason: 'landed across the runway' };
  if (state.verticalSpeed < -LANDING.maxSink) return { ok: false, reason: 'came down too hard' };
  if (state.speed > LANDING.maxTouchdownSpeed) return { ok: false, reason: 'touched down too fast' };
  if (Math.abs(state.bank) > LANDING.maxBank) return { ok: false, reason: 'caught a wingtip' };
  const firm = state.verticalSpeed < -4.5;
  return {
    ok: true,
    reason: firm ? 'firm arrival' : 'greased it on',
    hullDamage: firm ? 22 : Math.round(Math.max(0, -state.verticalSpeed - 2) * 3),
    headingError,
    // Touchdown quality, shown on the win screen: how gently, how centred.
    sinkRate: state.verticalSpeed,
    centrelineOffset: state.x - RUNWAY.centreX,
    speedKt: Math.round(state.speed * 1.94384),
    bankDeg: state.bank * 180 / Math.PI,
  };
}

/** Heading in degrees 0..359 for the HUD, altitude feet, speed knots. */
export function instruments(state) {
  const headingDeg = ((state.heading * 180 / Math.PI) % 360 + 360) % 360;
  return {
    headingDeg,
    altitudeFt: Math.round(state.alt * 3.28084),
    speedKt: Math.round(state.speed * 1.94384),
    climbFpm: Math.round(state.verticalSpeed * 196.85),
  };
}
