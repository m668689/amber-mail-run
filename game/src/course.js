// The mail course itself: eight sequential glowing rings with a centre
// bonus, then the runway. Ring pass/miss is judged by crossing the ring's
// plane — thread it for points, cross wide and the ring stays lit while
// the arrow points you back. Score, grade and the whole run state live
// here; rendering and input only read it.

import { GLIDE_SLOPE, PLANE, RING, RING_COURSE, RUNWAY } from './config.js';
import { createFlight, PHASE_CRASHED, PHASE_LANDED, stepFlight } from './flight-model.js';
import { clamp, createRandom } from './random.js';
import { buildLandmarks } from './terrain.js';

export function createCourse(seed) {
  const random = createRandom(seed * 104729 + 7);
  const rings = RING_COURSE.map((ring) => ({
    x: ring.x + (random() - 0.5) * 70,
    y: ring.y + (random() - 0.5) * 70,
    alt: ring.alt + (random() - 0.5) * 34,
    radius: RING.radius,
    passed: false,
    centreDist: null,
    score: 0,
  }));
  // Each ring faces the leg that leads to it.
  let fromX = PLANE.startX;
  let fromY = PLANE.startY;
  for (const ring of rings) {
    const dx = ring.x - fromX;
    const dy = ring.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    ring.normalX = dx / len;
    ring.normalY = dy / len;
    fromX = ring.x;
    fromY = ring.y;
  }
  return {
    seed,
    flight: createFlight(seed),
    rings,
    ringIndex: 0,
    score: 0,
    misses: 0,
    message: '',
    messageUntil: 0,
    lastEvent: '',
    landmarks: buildLandmarks(seed),
    prevX: PLANE.startX, prevY: PLANE.startY, prevAlt: PLANE.startAlt,
  };
}

/** The point the pilot should aim at now: next ring, approach fix, runway. */
export function currentTarget(course) {
  if (course.ringIndex < course.rings.length) {
    const ring = course.rings[course.ringIndex];
    return { x: ring.x, y: ring.y, alt: ring.alt, kind: 'ring', label: `RING ${course.ringIndex + 1}` };
  }
  const f = course.flight;
  const toApproach = Math.hypot(f.x - RUNWAY.approachX, f.y - RUNWAY.approachY);
  if (f.y < RUNWAY.approachY - 60 && toApproach > 160) {
    return { x: RUNWAY.approachX, y: RUNWAY.approachY, alt: RUNWAY.approachAlt, kind: 'approach', label: 'FINAL' };
  }
  return { x: RUNWAY.centreX, y: RUNWAY.thresholdY + 50, alt: RUNWAY.alt + 2, kind: 'runway', label: 'RUNWAY' };
}

export function distanceToTarget(course) {
  const t = currentTarget(course);
  const f = course.flight;
  return Math.hypot(f.x - t.x, f.y - t.y, f.alt - t.alt);
}

/**
 * Judge one ring-plane crossing. Returns 'pass' | 'miss' | '' and awards
 * the centre bonus on a pass: dead centre is worth half as much again.
 */
export function judgeRingCrossing(course) {
  if (course.ringIndex >= course.rings.length) return '';
  const ring = course.rings[course.ringIndex];
  const f = course.flight;
  const before = (course.prevX - ring.x) * ring.normalX + (course.prevY - ring.y) * ring.normalY;
  const after = (f.x - ring.x) * ring.normalX + (f.y - ring.y) * ring.normalY;
  if (!(before < 0 && after >= 0)) return '';
  // Radial distance from the ring centre at the crossing, altitude included.
  const t = before / (before - after);
  const crossX = course.prevX + (f.x - course.prevX) * t;
  const crossY = course.prevY + (f.y - course.prevY) * t;
  const crossAlt = course.prevAlt + (f.alt - course.prevAlt) * t;
  const dist = Math.hypot(crossX - ring.x, crossY - ring.y, crossAlt - ring.alt);
  if (dist <= ring.radius) {
    ring.passed = true;
    ring.centreDist = dist;
    ring.score = RING.baseScore + Math.round(RING.centreBonus * (1 - dist / ring.radius));
    course.score += ring.score;
    course.ringIndex += 1;
    course.message = dist < ring.radius * 0.35
      ? `Dead centre! +${ring.score}`
      : `Ring ${course.ringIndex} of ${RING.count}  +${ring.score}`;
    course.messageUntil = f.time + 2.6;
    return 'pass';
  }
  course.misses += 1;
  course.message = 'Missed the ring — circle back!';
  course.messageUntil = f.time + 2.6;
  return 'miss';
}

/** Advance the whole run one fixed step; returns the notable event. */
export function stepCourse(course, input, dt) {
  const f = course.flight;
  course.prevX = f.x;
  course.prevY = f.y;
  course.prevAlt = f.alt;
  const flightEvent = stepFlight(f, input, dt);
  const ringEvent = judgeRingCrossing(course);
  course.lastEvent = flightEvent || ringEvent;
  return course.lastEvent;
}

export function runFinished(course) {
  return course.flight.phase === PHASE_LANDED || course.flight.phase === PHASE_CRASHED;
}

export function ringsPassed(course) {
  return course.rings.filter((r) => r.passed).length;
}

/** Final score with time and hull bonuses, and the S/A/B/C grade. */
export function finalResult(course) {
  const f = course.flight;
  const landed = f.phase === PHASE_LANDED;
  const timeBonus = landed ? Math.max(0, Math.round((150 - f.time) * 12)) : 0;
  const hullBonus = landed ? Math.round(f.hull * 6) : 0;
  const total = course.score + timeBonus + hullBonus;
  let grade = '—';
  if (landed) {
    grade = total >= 12200 ? 'S' : total >= 11000 ? 'A' : total >= 9500 ? 'B' : 'C';
  }
  return {
    landed,
    rings: ringsPassed(course),
    time: f.time,
    ringScore: course.score,
    timeBonus,
    hullBonus,
    hull: Math.round(f.hull),
    total,
    grade,
    reason: f.crashReason,
    touchdown: landed && f.touchdown ? {
      sinkRate: f.touchdown.sinkRate,
      centrelineOffset: f.touchdown.centrelineOffset,
      speedKt: f.touchdown.speedKt,
    } : null,
  };
}

/** Glide-path deviation on final, in metres: + above the path, - below. */
export function glideDeviation(course) {
  const f = course.flight;
  const along = RUNWAY.thresholdY - f.y;
  const pathAlt = RUNWAY.alt + clamp(along, 0, 900) * GLIDE_SLOPE;
  return f.alt - pathAlt;
}
