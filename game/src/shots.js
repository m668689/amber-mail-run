// The screenshot scenes behind ?shot=flight|title|approach|landing. Each
// one flies the real simulation with the autopilot to a genuine state —
// banking toward ring 2 with the ring big and clear of the airframe, the
// title over the opening leg, short final with glide guidance, and the
// completed landing — so every
// frame and every number in it is what a real run produces. The same seed
// always gives the same frame.

import { flyAutopilot } from './autopilot.js';
import { distanceToTarget } from './course.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_LANDED = 'landed';

/**
 * Stage the named scene for a seed. Returns { course, screen } where screen
 * is which overlay main.js draws over the simulated scene.
 */
export function stageShot(name, seed) {
  if (name === 'title') {
    const course = flyAutopilot(seed, { maxSeconds: 5 });
    return { course, screen: SCREEN_TITLE };
  }
  if (name === 'approach') {
    // Short final about 240 m from the threshold: runway big in frame,
    // sink gentle, glide diamond on path.
    const course = flyAutopilot(seed, {
      stopWhen: (c) => c.ringIndex >= 8 && c.flight.y >= 2908,
    });
    return { course, screen: SCREEN_PLAY };
  }
  if (name === 'landing') {
    const course = flyAutopilot(seed);
    return { course, screen: SCREEN_LANDED };
  }
  // flight (the cover): banking toward ring 2 over the village, close
  // enough that the cyan ring is over 200 px wide and fully clear of the
  // offset airframe.
  const course = flyAutopilot(seed, {
    stopWhen: (c) => c.ringIndex === 1 && distanceToTarget(c) <= 168,
  });
  return { course, screen: SCREEN_PLAY };
}
