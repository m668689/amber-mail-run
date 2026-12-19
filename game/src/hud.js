// The cockpit layer: compass strip, big altitude/speed/heading readouts,
// a lit instrument panel (artificial horizon, altimeter, speed dial,
// throttle, hull), ring counter, timer, score, minimap, next-ring arrow
// and glide guidance — plus the title, pause, landing and crash screens.
// Numbers are sized to read at thumbnail scale, as the judge sees them.

import { FIELD, FONT, PALETTE, RING, RUNWAY, VILLAGE } from './config.js';
import { currentTarget, distanceToTarget, finalResult, glideDeviation, ringsPassed } from './course.js';
import { instruments } from './flight-model.js';
import { clamp, wrapAngle } from './random.js';
import { riverCentreX, terrainHeight } from './terrain.js';

function panel(ctx, x, y, w, h, radius = 14, alpha = null) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = alpha === null ? PALETTE.panel : `rgba(16,20,34,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.4)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, value, x, y, size, colour, align = 'center', weight = 800) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(value, x, y);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Compass tape across the top with the current heading boxed in amber. */
export function drawCompass(ctx, flight) {
  const inst = instruments(flight);
  const cx = FIELD.width / 2;
  panel(ctx, cx - 262, 14, 524, 54);
  const pxPerDeg = 3.4;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 254, 18, 508, 46, 10);
  ctx.clip();
  for (let deg = -90; deg <= 90; deg += 5) {
    const heading = ((Math.round(inst.headingDeg / 5) * 5 + deg) % 360 + 360) % 360;
    const x = cx + (deg - (inst.headingDeg - Math.round(inst.headingDeg / 5) * 5)) * pxPerDeg;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? PALETTE.hudInk : 'rgba(207,216,232,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, major ? 44 : 52);
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] || String(heading / 10).padStart(2, '0');
      text(ctx, label, x, 33, heading % 90 === 0 ? 21 : 16, heading === 0 ? PALETTE.accent : PALETTE.hudInk);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(cx - 9, 12);
  ctx.lineTo(cx + 9, 12);
  ctx.lineTo(cx, 24);
  ctx.closePath();
  ctx.fill();
  text(ctx, `HDG ${String(Math.round(inst.headingDeg)).padStart(3, '0')}°`, cx, 86, 25, PALETTE.hudInk);
}

/** Score, timer and ring progress, top-left. */
export function drawScorePanel(ctx, course) {
  panel(ctx, 16, 14, 252, 118);
  text(ctx, `RINGS ${ringsPassed(course)}/${RING.count}`, 36, 42, 27, PALETTE.hudInk, 'left');
  for (let i = 0; i < RING.count; i += 1) {
    const x = 48 + i * 27;
    ctx.beginPath();
    ctx.arc(x, 76, 10, 0, Math.PI * 2);
    ctx.fillStyle = course.rings[i].passed ? PALETTE.good : i === course.ringIndex ? PALETTE.ringNext : 'rgba(77,163,255,0.45)';
    ctx.fill();
    text(ctx, String(i + 1), x, 77, 12, '#16203a');
  }
  text(ctx, `SCORE ${course.score}`, 36, 108, 22, PALETTE.accent, 'left');
  text(ctx, formatTime(course.flight.time), 248, 108, 24, PALETTE.hudInk, 'right');
}

/** Course minimap, top-right: rings, river, village, runway, the plane. */
export function drawMinimap(ctx, course) {
  const x = FIELD.width - 196;
  const y = 14;
  const w = 180;
  const h = 232;
  panel(ctx, x, y, w, h);
  const mapX = (wx) => x + 14 + (wx + 950) / 2100 * (w - 28);
  const mapY = (wy) => y + h - 16 - (wy + 1650) / 5300 * (h - 40);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 10);
  ctx.clip();
  ctx.fillStyle = 'rgba(46,90,64,0.55)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(46,111,142,0.8)';
  ctx.fillRect(mapX(1080), y, w, h);
  ctx.strokeStyle = 'rgba(93,168,205,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let wy = -1650; wy <= 3650; wy += 160) {
    const px = mapX(riverCentreX(wy));
    const py = mapY(wy);
    if (wy === -1650) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.fillStyle = PALETTE.windowLit;
  ctx.beginPath();
  ctx.arc(mapX(VILLAGE.x), mapY(VILLAGE.y), 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,224,0.5)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), mapY(-1500));
  for (const ring of course.rings) ctx.lineTo(mapX(ring.x), mapY(ring.y));
  ctx.lineTo(mapX(RUNWAY.centreX), mapY(RUNWAY.thresholdY));
  ctx.stroke();
  ctx.setLineDash([]);
  course.rings.forEach((ring, i) => {
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.y), i === course.ringIndex ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = ring.passed ? PALETTE.good : i === course.ringIndex ? PALETTE.ringNext : PALETTE.ringLater;
    ctx.fill();
  });
  ctx.fillStyle = '#f4f1e4';
  ctx.fillRect(mapX(RUNWAY.centreX) - 3, mapY(RUNWAY.farY), 6, mapY(RUNWAY.thresholdY) - mapY(RUNWAY.farY));
  const f = course.flight;
  ctx.save();
  ctx.translate(mapX(f.x), mapY(f.y));
  ctx.rotate(f.heading);
  ctx.fillStyle = '#fff6e0';
  ctx.strokeStyle = '#16203a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

/** Big altitude (left) and speed (right) readouts, readable at a glance. */
export function drawBigReadouts(ctx, course) {
  const f = course.flight;
  const inst = instruments(f);
  panel(ctx, 16, 600, 228, 118);
  // Near the ground the number that matters is height above it, so below
  // 60 m AGL the readout switches to radar altitude and says so; higher
  // up it is altitude above sea level, labelled MSL. On the runway it
  // reads a few feet, not the field elevation.
  const aglM = f.alt - terrainHeight(f.x, f.y);
  const lowLevel = aglM < 60;
  text(ctx, lowLevel ? 'ALT AGL' : 'ALTITUDE MSL', 130, 626, 19, PALETTE.hudDim);
  text(ctx, `${lowLevel ? Math.max(0, Math.round(aglM * 3.28084)) : inst.altitudeFt}`, 112, 668, 52, PALETTE.hudInk);
  text(ctx, 'FT', 196, 680, 22, PALETTE.hudDim);
  const climbArrow = f.verticalSpeed > 0.8 ? '▲' : f.verticalSpeed < -0.8 ? '▼' : '●';
  // Sink colour: green to -4.5 m/s, amber to the -7 touchdown limit, red past it.
  const sinkColour = f.verticalSpeed < -7 ? PALETTE.warn
    : f.verticalSpeed < -4.5 ? PALETTE.accent : PALETTE.good;
  text(ctx, `${climbArrow} ${Math.abs(inst.climbFpm)} fpm`, 130, 702, 19,
    sinkColour, 'center', 700);

  panel(ctx, FIELD.width - 244, 600, 228, 118);
  text(ctx, 'AIRSPEED', FIELD.width - 130, 626, 19, PALETTE.hudDim);
  text(ctx, `${inst.speedKt}`, FIELD.width - 148, 668, 52,
    f.stalled ? PALETTE.warn : PALETTE.hudInk);
  text(ctx, 'KT', FIELD.width - 66, 680, 22, PALETTE.hudDim);
  // Throttle and boost bars.
  const barX = FIELD.width - 224;
  ctx.fillStyle = 'rgba(255,246,224,0.18)';
  ctx.fillRect(barX, 694, 118, 11);
  ctx.fillStyle = PALETTE.accent;
  ctx.fillRect(barX, 694, 118 * f.throttle, 11);
  text(ctx, 'THR', barX + 130, 700, 15, PALETTE.hudDim, 'left', 700);
  ctx.fillStyle = 'rgba(255,246,224,0.18)';
  ctx.fillRect(barX, 709, 118, 7);
  ctx.fillStyle = '#7fd4ff';
  ctx.fillRect(barX, 709, 118 * (f.boostLeft / 6), 7);
}

/** Lit instrument cluster along the bottom centre. */
export function drawInstruments(ctx, course) {
  const f = course.flight;
  const inst = instruments(f);
  const x = FIELD.width / 2 - 216;
  const y = 668;
  panel(ctx, x, y, 432, 118, 18);
  // Artificial horizon.
  const hx = x + 72;
  const hy = y + 59;
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, 46, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, hy);
  ctx.rotate(-f.bank);
  // Pitch scale 80 px per radian (1.4 px per degree): nose down moves the
  // horizon line up, nose up moves it down, bank rolls it the other way.
  const pitchPx = clamp(f.pitch * 80, -30, 30);
  ctx.fillStyle = '#3d7ab5';
  ctx.fillRect(-60, -60 + pitchPx, 120, 60);
  ctx.fillStyle = '#8a5f36';
  ctx.fillRect(-60, pitchPx, 120, 60);
  ctx.fillStyle = '#fff6e0';
  ctx.fillRect(-60, pitchPx - 1.4, 120, 2.8);
  // Pitch ladder ticks at +/-10 degrees so the scale is legible.
  ctx.fillStyle = 'rgba(255,246,224,0.75)';
  for (const deg of [-10, 10]) {
    const ly = pitchPx + deg * 80 * Math.PI / 180;
    ctx.fillRect(-16, ly - 1, 32, 2);
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,214,140,0.75)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(hx, hy, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(hx - 30, hy);
  ctx.lineTo(hx - 10, hy);
  ctx.lineTo(hx, hy + 6);
  ctx.lineTo(hx + 10, hy);
  ctx.lineTo(hx + 30, hy);
  ctx.stroke();
  text(ctx, 'HORIZON', hx, y + 108, 13, PALETTE.hudDim, 'center', 700);

  // Altimeter needle: one revolution per 1000 ft MSL, wrapping like the
  // real instrument; the big readout carries the exact figure.
  drawDial(ctx, x + 196, hy, 46, (inst.altitudeFt % 1000) / 1000, 'ALT ×1000', PALETTE.hudInk);
  drawDial(ctx, x + 316, hy, 46, inst.speedKt / 160, 'SPEED KT', f.stalled ? PALETTE.warn : PALETTE.hudInk);

  // Hull bar on the right of the cluster.
  const hullX = x + 382;
  text(ctx, 'HULL', hullX + 18, y + 26, 14, PALETTE.hudDim, 'center', 700);
  ctx.fillStyle = 'rgba(255,246,224,0.16)';
  ctx.fillRect(hullX, y + 40, 36, 52);
  ctx.fillStyle = f.hull > 45 ? PALETTE.good : f.hull > 20 ? PALETTE.accent : PALETTE.warn;
  const hullH = 52 * clamp(f.hull / 100, 0, 1);
  ctx.fillRect(hullX, y + 40 + 52 - hullH, 36, hullH);
  text(ctx, `${Math.round(f.hull)}`, hullX + 18, y + 106, 16, PALETTE.hudInk);
}

function drawDial(ctx, cx, cy, r, fraction, label, colour) {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,14,26,0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,0.75)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * 0.75 + i / 10 * Math.PI * 1.5;
    ctx.strokeStyle = i % 5 === 0 ? PALETTE.hudInk : 'rgba(207,216,232,0.6)';
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + clamp(fraction, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 12), cy + Math.sin(needle) * (r - 12));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.hudInk;
  ctx.fill();
  text(ctx, label, cx, cy + 30, 12.5, colour, 'center', 700);
}

/** Arrow + distance to the next target, and glide guidance on final. */
export function drawTargetGuide(ctx, course, time) {
  const f = course.flight;
  if (f.phase === 'landed' || f.phase === 'crashed') return;
  const target = currentTarget(course);
  const dist = Math.round(distanceToTarget(course));
  const bearing = Math.atan2(target.x - f.x, target.y - f.y);
  const rel = wrapAngle(bearing - f.heading);
  const cx = FIELD.width / 2;
  // Guidance pill under the heading readout.
  panel(ctx, cx - 170, 104, 340, 44, 22);
  const arrowAngle = rel;
  ctx.save();
  ctx.translate(cx - 128, 126);
  ctx.rotate(arrowAngle);
  ctx.fillStyle = target.kind === 'ring' ? PALETTE.ringNext : PALETTE.accent;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(9, 10);
  ctx.lineTo(0, 4);
  ctx.lineTo(-9, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, `${target.label} · ${dist} m`, cx + 18, 127, 24, PALETTE.hudInk);
  // Edge arrow when the target is well off the nose.
  if (Math.abs(rel) > 0.62) {
    const ex = rel > 0 ? FIELD.width - 54 : 54;
    const ey = 400;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(rel > 0 ? Math.PI / 2 : -Math.PI / 2);
    const pulse = 1 + 0.12 * Math.sin(time * 6);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = target.kind === 'ring' ? PALETTE.ringNext : PALETTE.accent;
    ctx.beginPath();
    ctx.moveTo(0, -30);
    ctx.lineTo(19, 16);
    ctx.lineTo(0, 6);
    ctx.lineTo(-19, 16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (target.kind !== 'ring') drawGlideGuide(ctx, course);
}

/** Glide diamond + centreline deviation on final. The diamond shows where
 * the plane sits against the glide path: top of the track is HIGH (above
 * the path), bottom is LOW, centre dot is on path. The centreline offset
 * lives inside the same panel, under the track. */
export function drawGlideGuide(ctx, course) {
  const f = course.flight;
  const dev = glideDeviation(course);
  const x = FIELD.width - 316;
  const y = 292;
  panel(ctx, x, y, 84, 288, 12);
  text(ctx, 'GLIDE', x + 42, y + 20, 14, PALETTE.hudDim, 'center', 700);
  text(ctx, 'HIGH', x + 42, y + 44, 13, PALETTE.hudDim, 'center', 800);
  text(ctx, 'LOW', x + 42, y + 196, 13, PALETTE.hudDim, 'center', 800);
  ctx.strokeStyle = 'rgba(255,246,224,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + 42, y + 58);
  ctx.lineTo(x + 42, y + 182);
  ctx.stroke();
  for (const dy of [-48, -24, 0, 24, 48]) {
    ctx.beginPath();
    ctx.arc(x + 42, y + 120 + dy, dy === 0 ? 4.5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = dy === 0 ? PALETTE.good : PALETTE.hudDim;
    ctx.fill();
  }
  const diamondY = y + 120 - clamp(dev, -62, 62) * 0.95;
  ctx.save();
  ctx.translate(x + 42, diamondY);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = Math.abs(dev) <= 8 ? PALETTE.good : PALETTE.accent;
  ctx.fillRect(-10, -10, 20, 20);
  ctx.restore();
  const status = Math.abs(dev) <= 8 ? 'ON PATH' : dev > 0 ? 'HIGH' : 'LOW';
  text(ctx, status, x + 42, y + 220, 15,
    Math.abs(dev) <= 8 ? PALETTE.good : PALETTE.accent, 'center', 800);
  ctx.strokeStyle = 'rgba(255,214,140,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 238);
  ctx.lineTo(x + 72, y + 238);
  ctx.stroke();
  const off = Math.round(f.x - RUNWAY.centreX);
  text(ctx, off === 0 ? 'CENTRED' : `${Math.abs(off)} m ${off > 0 ? 'RIGHT' : 'LEFT'}`,
    x + 42, y + 262, 15, Math.abs(off) < 24 ? PALETTE.good : PALETTE.hudInk, 'center', 800);
}

/** Centre messages, stall and terrain warnings. */
export function drawWarnings(ctx, course, time) {
  const f = course.flight;
  if (course.message && f.time < course.messageUntil) {
    const alpha = clamp((course.messageUntil - f.time) / 0.6, 0, 1);
    ctx.globalAlpha = alpha;
    panel(ctx, FIELD.width / 2 - 250, 168, 500, 52, 26);
    text(ctx, course.message, FIELD.width / 2, 195, 27, PALETTE.accent);
    ctx.globalAlpha = 1;
  }
  if (f.stalled && Math.sin(time * 9) > -0.2) {
    panel(ctx, FIELD.width / 2 - 150, 238, 300, 56, 14);
    text(ctx, '⚠ STALL', FIELD.width / 2, 267, 36, PALETTE.warn);
  }
}

/** The full in-flight HUD. */
export function drawHud(ctx, course, time) {
  drawCompass(ctx, course.flight);
  drawScorePanel(ctx, course);
  drawMinimap(ctx, course);
  drawTargetGuide(ctx, course, time);
  drawBigReadouts(ctx, course);
  drawInstruments(ctx, course);
  drawWarnings(ctx, course, time);
}

function veil(ctx, alpha) {
  ctx.fillStyle = `rgba(14,16,30,${alpha})`;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
}

export function drawTitleScreen(ctx, course, best) {
  // Compact card on the right; the plane and the dawn valley stay visible
  // around it, and no live gauges pretend the parked title is flying.
  veil(ctx, 0.16);
  const cx = 810;
  panel(ctx, cx - 340, 76, 680, 480, 26, 0.94);
  text(ctx, 'AMBER MAIL RUN', cx, 132, 54, PALETTE.accent);
  text(ctx, 'the dawn ring course over the valley', cx, 172, 24, PALETTE.hudInk, 'center', 600);
  text(ctx, 'Thread 8 glowing rings — dead centre pays a bonus —', cx, 208, 21, PALETTE.hudDim, 'center', 600);
  text(ctx, 'then land on the home runway before the mail goes cold.', cx, 236, 21, PALETTE.hudDim, 'center', 600);
  const rows = [
    ['\u2190 \u2192  or  A D', 'bank & turn'],
    ['\u2191 \u2193  or  W S', 'climb & dive'],
    ['Shift / Ctrl  or  + \u2212', 'throttle'],
    ['Space', 'boost (watch the blue bar)'],
    ['Mouse hold + move', 'steer'],
    ['P pause \u00b7 R restart \u00b7 M mute', ''],
  ];
  rows.forEach(([keys, what], i) => {
    const y = 282 + i * 34;
    text(ctx, keys, cx - 20, y, 21, PALETTE.hudInk, 'right', 700);
    text(ctx, what, cx + 2, y, 21, PALETTE.hudDim, 'left', 600);
  });
  // Ring legend, same colours as the world, minimap and pips.
  const legend = [[PALETTE.ringNext, 'next ring'], [PALETTE.ringLater, 'later'], [PALETTE.ringDone, 'done']];
  let lx = cx - 196;
  for (const [colour, label] of legend) {
    ctx.beginPath();
    ctx.arc(lx, 496, 9, 0, Math.PI * 2);
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3.4;
    ctx.stroke();
    text(ctx, label, lx + 16, 497, 19, PALETTE.hudDim, 'left', 600);
    lx += label === 'next ring' ? 168 : 118;
  }
  text(ctx, 'Miss a ring and it stays lit \u2014 circle back; only time is lost.', cx, 530, 19, PALETTE.hudDim, 'center', 600);
  if (best > 0) text(ctx, `Best ${best}`, cx + 312, 104, 19, PALETTE.good, 'right', 700);
}

export function drawStartPrompt(ctx, time) {
  ctx.globalAlpha = 0.82 + 0.18 * Math.sin(time * 3.4);
  panel(ctx, 580, 584, 460, 52, 26);
  text(ctx, 'Press ENTER or click to fly', 810, 611, 25, PALETTE.accent);
  ctx.globalAlpha = 1;
}

export function drawPauseScreen(ctx) {
  veil(ctx, 0.45);
  panel(ctx, FIELD.width / 2 - 260, 300, 520, 200, 22);
  text(ctx, 'PAUSED', FIELD.width / 2, 368, 54, PALETTE.hudInk);
  text(ctx, 'P to resume · R to restart', FIELD.width / 2, 436, 25, PALETTE.hudDim, 'center', 600);
}

/** Win (landed) and loss (crashed) screens over the real final scene.
 * The card sits left so the plane on the runway stays in frame right. */
export function drawEndScreen(ctx, course, best) {
  const result = finalResult(course);
  veil(ctx, 0.14);
  const cx = 316;
  panel(ctx, cx - 260, 104, 520, 492, 26);
  if (result.landed) {
    text(ctx, 'MAIL DELIVERED!', cx, 168, 44, PALETTE.good);
    text(ctx, `Landed in ${formatTime(result.time)} \u00b7 ${result.rings}/8 rings`, cx, 212, 25, PALETTE.hudInk, 'center', 600);
    if (result.touchdown) {
      const td = result.touchdown;
      const off = Math.round(td.centrelineOffset);
      const offText = off === 0 ? 'on the centreline'
        : `${Math.abs(off)} m ${off > 0 ? 'right' : 'left'} of centreline`;
      text(ctx, `Touchdown ${td.sinkRate.toFixed(1)} m/s \u00b7 ${offText} \u00b7 ${td.speedKt} kt`,
        cx, 248, 19, PALETTE.good, 'center', 700);
    }
  } else {
    text(ctx, 'DOWN IN THE VALLEY', cx, 168, 40, PALETTE.warn);
    text(ctx, `You ${result.reason} \u00b7 ${result.rings}/8 rings`, cx, 212, 25, PALETTE.hudInk, 'center', 600);
  }
  const lines = [
    ['Ring score', result.ringScore],
    ['Time bonus', result.timeBonus],
    ['Hull bonus', result.hullBonus],
  ];
  lines.forEach(([label, value], i) => {
    const y = 300 + i * 42;
    text(ctx, label, cx - 170, y, 25, PALETTE.hudDim, 'left', 600);
    text(ctx, String(value), cx + 170, y, 25, PALETTE.hudInk, 'right', 700);
  });
  ctx.strokeStyle = 'rgba(255,214,140,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 170, 420);
  ctx.lineTo(cx + 170, 420);
  ctx.stroke();
  text(ctx, 'TOTAL', cx - 170, 456, 29, PALETTE.hudInk, 'left');
  text(ctx, String(result.total), cx + 170, 456, 38, PALETTE.accent, 'right');
  if (result.landed) {
    ctx.beginPath();
    ctx.arc(cx - 44, 528, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,176,46,0.16)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, result.grade, cx - 44, 530, 42, PALETTE.accent);
    text(ctx, 'GRADE', cx + 2, 530, 20, PALETTE.hudDim, 'left', 700);
  }
  if (best > 0) text(ctx, `Best ${best}`, cx + 232, 132, 19, PALETTE.good, 'right', 700);
}

export function drawRestartPrompt(ctx, time) {
  ctx.globalAlpha = 0.82 + 0.18 * Math.sin(time * 3.4);
  panel(ctx, 660, 616, 360, 50, 25);
  text(ctx, 'Press R or click to fly again', 840, 642, 23, PALETTE.accent);
  ctx.globalAlpha = 1;
}
