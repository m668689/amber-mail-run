// Amber Mail Run — every tuning number, colour and course constant in one
// place. The logical canvas is 1280x800; the renderer letterboxes it to the
// window, so no rule depends on the screen size. World units are metres:
// x east, y north, alt above sea level. Heading 0 is north, clockwise.

export const FIELD = { width: 1280, height: 800 };
export const STEP = 1 / 60;

export const PLANE = {
  startX: 0, startY: -1500, startAlt: 240, startHeading: 0,
  startSpeed: 46, startThrottle: 0.62,
  minSpeed: 14, maxSpeed: 78, stallSpeed: 25,
  maxPitch: 0.42, maxBank: 0.95,
  boostSeconds: 6, boostThrust: 15,
};

export const RING = { radius: 30, baseScore: 1000, centreBonus: 500, count: 8 };

// The eight mail rings, south to north: an S-curve over the river bend, the
// village and the terraced hills, varied altitude and heading each leg.
// A per-seed jitter (course.js) moves each ring a little; the shape holds.
export const RING_COURSE = [
  { x: 0, y: -920, alt: 235 },
  { x: 270, y: -460, alt: 265 },
  { x: 540, y: 40, alt: 305 },
  { x: 310, y: 560, alt: 345 },
  { x: -90, y: 920, alt: 305 },
  { x: -430, y: 1280, alt: 265 },
  { x: -540, y: 1780, alt: 215 },
  { x: -190, y: 2180, alt: 165 },
];

// Home field: a northbound runway; land on it after the last ring.
export const RUNWAY = {
  centreX: 260, thresholdY: 3150, farY: 3670, width: 46, alt: 14,
  approachX: 260, approachY: 2450, approachAlt: 112,
};

export const LANDING = {
  maxTouchdownSpeed: 52, maxSink: 7, maxHeadingError: 0.45, maxBank: 0.35,
};

// Glide-path slope on final (altitude gained per metre short of the
// threshold): about 8 degrees, steep for a mail plane but readable.
export const GLIDE_SLOPE = 0.14;

// Keyboard stick feel: a held key ramps the stick toward full deflection
// over about half a second and an expo curve softens the middle, so a tap
// is a nudge (fine enough to flare) and a hold is a manoeuvre. Tuned
// against a binary-key pilot model at 5 Hz with 150 ms reaction delay.
export const STICK = {
  rampPerSecond: 1.6, releasePerSecond: 2.2, pitchExpo: 1.4, bankExpo: 1.25,
};

export const VILLAGE = { x: 680, y: 250, radius: 280, alt: 20 };
export const LIGHTHOUSE = { x: 1010, y: 1520 };
export const WINDMILLS = [
  { x: -720, y: 760 }, { x: -850, y: 990 }, { x: -630, y: 1160 },
];

export const PALETTE = {
  dawnTop: '#2b3a67', dawnMid: '#7a5a8c', dawnLow: '#e88a4e', sunCore: '#ffd98a',
  sea: '#2e6f8e', seaLight: '#4d97b5', river: '#3d84a8',
  sand: '#d9b77c', fieldA: '#7fa653', fieldB: '#a8b45c', fieldC: '#c9a44e',
  grass: '#5d8f4e', terraceA: '#8fae54', terraceB: '#c2a355', rock: '#8a7a68',
  villageRoof: '#b0512f', villageWall: '#e8d9b8', windowLit: '#ffd76a',
  // Next ring is cyan with a white-hot core so it reads against the orange
  // plane and horizon at thumbnail size; later rings are plain blue, done
  // rings green. Amber stays the cockpit accent colour.
  accent: '#ffb02e',
  ringNext: '#25e2ff', ringLater: '#4da3ff', ringDone: '#69e58a',
  planeBody: '#e8641e', planeCream: '#f7e8c8', planeDark: '#33302e',
  hudInk: '#fff6e0', hudDim: '#cfd8e8', panel: 'rgba(16,20,34,0.82)',
  warn: '#ff5348', good: '#69e58a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'amber-mail-run.best';
