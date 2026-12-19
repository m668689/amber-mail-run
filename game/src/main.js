// Amber Mail Run — boot, screen state machine and the fixed-step loop.
// Modes: normal play; ?shot=flight|title|approach|landing renders one
// autopilot-flown scene (canvas backing pinned to exactly 1280x800, never
// CSS-upscaled); ?selftest=1 flies the whole course on autopilot and
// reports the verdict in the title/status, identical to the Node test.

import { autopilotInput, selftestLine } from './autopilot.js';
import { createAudio } from './audio.js';
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createCourse, finalResult, runFinished, stepCourse } from './course.js';
import {
  drawBigReadouts, drawCompass, drawEndScreen, drawHud, drawInstruments,
  drawMinimap, drawPauseScreen, drawRestartPrompt, drawStartPrompt,
  drawTitleScreen,
} from './hud.js';
import { createInput } from './input.js';
import { drawPlane, planeView, wingtipPositions } from './render-plane.js';
import {
  drawLandmarks, drawPlaneShadow, drawRings, drawRunway, drawSky,
  drawTerrain, makeCamera,
} from './render-sky.js';
import { clamp } from './random.js';
import { SCREEN_LANDED, SCREEN_TITLE, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const shotName = params.get('shot');
const selftest = params.has('selftest');

function fixCanvasForShot() {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  canvas.style.width = `${FIELD.width}px`;
  canvas.style.height = `${FIELD.height}px`;
  canvas.style.inset = '0 auto auto 0';
}

function resize() {
  const scale = Math.min(window.innerWidth / FIELD.width, window.innerHeight / FIELD.height);
  canvas.width = Math.round(FIELD.width * scale);
  canvas.height = Math.round(FIELD.height * scale);
  canvas.style.width = `${canvas.width}px`;
  canvas.style.height = `${canvas.height}px`;
  canvas.style.left = `${(window.innerWidth - canvas.width) / 2}px`;
  canvas.style.top = `${(window.innerHeight - canvas.height) / 2}px`;
  canvas.style.inset = 'auto';
}

function render(course, screen, time, trails, puffs, best) {
  const scaleX = canvas.width / FIELD.width;
  ctx.setTransform(scaleX, 0, 0, scaleX, 0, 0);
  const camera = makeCamera(course.flight);
  drawSky(ctx, camera, time);
  drawTerrain(ctx, camera);
  drawRunway(ctx, camera, time);
  drawLandmarks(ctx, camera, course.landmarks, time);
  drawRings(ctx, camera, course, time);
  drawPlaneShadow(ctx, camera, course.flight);
  drawPlane(ctx, course.flight, time, trails, puffs, planeView(course));
  if (screen === SCREEN_TITLE) {
    // No live gauges behind the title card.
  } else if (screen === SCREEN_LANDED || screen === 'crashed') {
    // Instruments stay lit; the score panel would only repeat the card.
    drawCompass(ctx, course.flight);
    drawMinimap(ctx, course);
    drawBigReadouts(ctx, course);
    drawInstruments(ctx, course);
  } else {
    drawHud(ctx, course, time);
  }
  if (screen === SCREEN_TITLE) {
    drawTitleScreen(ctx, course, best);
    drawStartPrompt(ctx, time);
  } else if (screen === SCREEN_LANDED || screen === 'crashed') {
    drawEndScreen(ctx, course, best);
    drawRestartPrompt(ctx, time);
  } else if (screen === 'paused') {
    drawPauseScreen(ctx);
  }
}

/** Pre-fill vapour trails and exhaust so a staged frame is already alive.
 * Length scales with speed and vanishes on the ground, matching the live
 * trail fade in render-plane.js. */
function seedTrails(course) {
  const trails = [];
  const puffs = [];
  const f = course.flight;
  const view = planeView(course);
  const strength = f.phase === 'flying' ? clamp((f.speed - 16) / 34, 0, 1) : 0;
  const points = Math.round(16 * strength);
  for (let i = points; i >= 0; i -= 1) {
    const back = i * 6;
    const driftX = -Math.sin(f.heading) * back * 0.4;
    const driftY = back * 0.62;
    const tips = wingtipPositions(f, f.time - i * STEP * 2, view);
    trails.push({
      lx: tips.left.x + driftX, ly: tips.left.y + driftY,
      rx: tips.right.x + driftX, ry: tips.right.y + driftY,
    });
    if (i % 4 === 0 && strength > 0.1) {
      puffs.push({
        x: tips.tail.x + driftX * 0.4 + (i % 8 - 4) * 3,
        y: tips.tail.y + driftY * 0.55,
        r: 5 + (points - i) * 0.55, age: points ? (points - i) / points * 1.4 : 0, life: 1.4,
      });
    }
  }
  return { trails, puffs };
}

if (shotName) {
  fixCanvasForShot();
  const { course, screen } = stageShot(shotName, seed);
  const { trails, puffs } = seedTrails(course);
  render(course, screen, course.flight.time, trails, puffs, 0);
  status.textContent = `shot ${shotName} seed ${seed}`;
  document.title = `Amber Mail Run shot ${shotName}`;
} else if (selftest) {
  fixCanvasForShot();
  const line = selftestLine(seed);
  const { course, screen } = stageShot('landing', seed);
  const { trails, puffs } = seedTrails(course);
  render(course, screen, course.flight.time, trails, puffs, 0);
  status.textContent = line;
  document.title = line;
} else {
  runGame();
}

function runGame() {
  resize();
  window.addEventListener('resize', resize);
  const audio = createAudio();
  let course = createCourse(seed);
  let screen = SCREEN_TITLE;
  let best = Number(localStorage.getItem(BEST_KEY)) || 0;
  let trails = [];
  let puffs = [];
  let accumulator = 0;
  let lastStamp = performance.now();
  let titleTime = 0;

  const input = createInput(canvas, {
    onStart() {
      audio.unlock();
      if (screen === SCREEN_TITLE) screen = 'play';
      else if (screen === SCREEN_LANDED || screen === 'crashed') restart();
    },
    onPause() {
      if (screen === 'play') screen = 'paused';
      else if (screen === 'paused') screen = 'play';
    },
    onRestart() { restart(); },
    onMute() { audio.toggleMute(); },
  });

  function restart() {
    course = createCourse(seed);
    trails = [];
    puffs = [];
    screen = 'play';
    audio.unlock();
  }

  function frame(stamp) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (stamp - lastStamp) / 1000);
    lastStamp = stamp;
    titleTime += elapsed;
    if (screen === SCREEN_TITLE) {
      // The title floats over the opening leg, flown by the autopilot.
      accumulator += elapsed;
      while (accumulator >= STEP) {
        stepCourse(course, autopilotInput(course), STEP);
        accumulator -= STEP;
        if (course.flight.time > 14) course = createCourse(seed);
      }
    } else if (screen === 'play') {
      accumulator += elapsed;
      while (accumulator >= STEP) {
        const event = stepCourse(course, input.read(STEP), STEP);
        accumulator -= STEP;
        if (event === 'pass') {
          const ring = course.rings[course.ringIndex - 1];
          audio.ringChime(ring && ring.centreDist < ring.radius * 0.35);
        } else if (event === 'miss') audio.missBuzz();
        else if (event === 'touchdown') audio.touchdownThud(course.flight.touchdown?.reason === 'firm arrival');
        else if (event === 'crash') audio.crashNoise();
        else if (event === 'stopped') audio.fanfare();
        if (runFinished(course)) {
          const result = finalResult(course);
          screen = result.landed ? SCREEN_LANDED : 'crashed';
          if (result.total > best) {
            best = result.total;
            localStorage.setItem(BEST_KEY, String(best));
          }
          status.textContent = result.landed
            ? `Landed. Score ${result.total}, grade ${result.grade}.`
            : `Crashed: ${result.reason}. Score ${result.total}.`;
        }
      }
    }
    // Vapour trails and exhaust follow the wingtips.
    const tips = wingtipPositions(course.flight, titleTime, planeView(course));
    if (course.flight.phase === 'flying') {
      trails.push({ lx: tips.left.x, ly: tips.left.y, rx: tips.right.x, ry: tips.right.y });
      if (trails.length > 22) trails.shift();
    } else if (trails.length) {
      trails.shift();
    }
    if (Math.random() < 0.75 && screen === 'play') {
      puffs.push({
        x: tips.tail.x + (Math.random() - 0.5) * 16,
        y: tips.tail.y + 6,
        r: 4 + Math.random() * 5, age: 0, life: 1.3,
      });
    }
    for (const puff of puffs) {
      puff.age += elapsed;
      puff.y += elapsed * 46;
      puff.r += elapsed * 15;
    }
    puffs = puffs.filter((p) => p.age < p.life);
    audio.update(course.flight, screen === 'play');
    render(course, screen, titleTime, trails, puffs, best);
  }
  requestAnimationFrame(frame);
}
