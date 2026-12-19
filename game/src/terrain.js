// The dawn valley the mail run crosses: terraced hills in the west, a river
// bend down the middle, a lit-window village, windmills on the ridge, a
// lighthouse coast in the east and the home runway in the north. Height is
// an analytic function (no heightmap asset), so collision, rendering and
// the Node tests all read exactly the same ground.

import { LIGHTHOUSE, RUNWAY, VILLAGE, WINDMILLS } from './config.js';
import { cellHash, clamp, createRandom, lerp, smoothstep } from './random.js';

/** Centre line of the river at a given northing. */
export function riverCentreX(y) {
  return -150 + 260 * Math.sin(y / 650) + 120 * Math.sin(y / 271);
}

function blendTo(height, target, weight) {
  return lerp(height, target, clamp(weight, 0, 1));
}

/** Ground height in metres at (x, y); 0 is sea level. */
export function terrainHeight(x, y) {
  // Rolling valley floor.
  let h = 30
    + 16 * Math.sin(x / 430 + 1.7) * Math.sin(y / 520)
    + 10 * Math.sin((x + y) / 310)
    + 7 * Math.sin(x / 173 - y / 229);
  // Terraced hills rising to the west.
  const west = smoothstep(-320, -1080, x);
  let hills = west * west * 165 * (0.72 + 0.28 * Math.sin(y / 480 + 0.6));
  h += hills;
  if (west > 0.22) {
    // Terrace steps cut into the hillside.
    const stepped = Math.round(h / 15) * 15;
    h = blendTo(h, stepped, 0.55 * smoothstep(0.22, 0.6, west));
  }
  // Far northern ridge behind the home field.
  h += smoothstep(3450, 4200, y) * 120;
  // Eastern coast falling to the sea.
  const coast = smoothstep(880, 1160, x);
  h = blendTo(h, 0, coast);
  // The river carves its bend through the valley.
  const riverDist = Math.abs(x - riverCentreX(y));
  const riverWeight = smoothstep(150, 52, riverDist) * (1 - coast);
  h = blendTo(h, 3, riverWeight);
  // Flat ground where people live and land.
  const villageDist = Math.hypot(x - VILLAGE.x, y - VILLAGE.y);
  h = blendTo(h, VILLAGE.alt, smoothstep(VILLAGE.radius, VILLAGE.radius * 0.45, villageDist));
  const runwayDx = Math.max(0, Math.abs(x - RUNWAY.centreX) - 90);
  const runwayDy = Math.max(0, RUNWAY.thresholdY - 130 - y, y - (RUNWAY.farY + 130));
  h = blendTo(h, RUNWAY.alt, smoothstep(210, 30, Math.hypot(runwayDx, runwayDy)));
  const lightDist = Math.hypot(x - LIGHTHOUSE.x, y - LIGHTHOUSE.y);
  h = blendTo(h, 15, smoothstep(190, 60, lightDist) * (1 - coast * 0.4));
  return Math.max(0, h);
}

export const GROUND_WATER = 'water';
export const GROUND_SAND = 'sand';
export const GROUND_FIELD = 'field';
export const GROUND_GRASS = 'grass';
export const GROUND_TERRACE = 'terrace';
export const GROUND_ROCK = 'rock';

/** What the ground is made of at (x, y), for colouring and splash/crash text. */
export function groundKind(x, y, h) {
  if (x > 1120 || h < 4.5) return GROUND_WATER;
  if (x > 990 && h < 12) return GROUND_SAND;
  if (h > 150) return GROUND_ROCK;
  if (x < -430 && h > 55) return GROUND_TERRACE;
  if (Math.abs(x - RUNWAY.centreX) < 480 && y > RUNWAY.thresholdY - 320 && y < RUNWAY.farY + 220) return GROUND_GRASS;
  const patch = cellHash(Math.floor(x / 240), Math.floor(y / 240));
  return patch < 0.55 ? GROUND_FIELD : GROUND_GRASS;
}

export function isWater(x, y) {
  return groundKind(x, y, terrainHeight(x, y)) === GROUND_WATER;
}

/** True when (x, y) is on the runway strip itself. */
export function onRunway(x, y) {
  return Math.abs(x - RUNWAY.centreX) <= RUNWAY.width / 2
    && y >= RUNWAY.thresholdY - 10 && y <= RUNWAY.farY;
}

/**
 * The placed landmarks for one seed: village houses with lit windows, pine
 * trees, windmills and the lighthouse. Pure data; render-sky.js draws them.
 */
export function buildLandmarks(seed) {
  const random = createRandom(seed * 7919 + 13);
  const houses = [];
  for (let i = 0; i < 46; i += 1) {
    const angle = random() * Math.PI * 2;
    const dist = 30 + random() * 200;
    const x = VILLAGE.x + Math.cos(angle) * dist;
    const y = VILLAGE.y + Math.sin(angle) * dist * 0.8;
    houses.push({
      x, y, w: 22 + random() * 20, d: 18 + random() * 16,
      h: 12 + random() * 12, rot: (random() - 0.5) * 0.7,
      lit: 0.45 + random() * 0.55,
    });
  }
  // A church tower at the village heart, the dawn landmark.
  houses.push({ x: VILLAGE.x, y: VILLAGE.y + 30, w: 20, d: 20, h: 52, rot: 0, lit: 1, tower: true });
  const trees = [];
  for (let i = 0; i < 340; i += 1) {
    const x = -1020 + random() * 2020;
    const y = -1750 + random() * 5150;
    if (Math.abs(x - riverCentreX(y)) < 85) continue;
    if (Math.hypot(x - VILLAGE.x, y - VILLAGE.y) < 250) continue;
    if (Math.abs(x - RUNWAY.centreX) < 130 && y > RUNWAY.thresholdY - 260 && y < RUNWAY.farY + 160) continue;
    if (x > 1000) continue;
    trees.push({ x, y, s: 0.75 + random() * 0.8 });
  }
  const windmills = WINDMILLS.map((m, i) => ({ ...m, phase: i * 1.7 }));
  return { houses, trees, windmills, lighthouse: { ...LIGHTHOUSE } };
}
