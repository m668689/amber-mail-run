// The mail plane herself, drawn big in the chase view: a vector prop plane
// seen from behind and above — wide orange wing with cream tips, glass
// canopy, mail roundel, spinning prop disc, blinking nav lights, exhaust
// puffs and wingtip vapour trails. She banks and pitches with the flight
// model, so the screenshot shows the manoeuvre, not a sticker.

import { FIELD, PALETTE } from './config.js';
import { clamp } from './random.js';
import { terrainHeight } from './terrain.js';

function roundedPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

/** Where the plane sits in frame. In flight she is offset left and low
 * so the next ring and the runway ahead are clear of the airframe; as
 * height above ground falls she centres up, so touchdown and the stopped
 * plane sit squarely over the runway strip. */
export function planeView(course) {
  const f = course.flight;
  const agl = f.alt - terrainHeight(f.x, f.y);
  const k = f.phase === 'flying' ? clamp(agl / 60, 0, 1) : 0;
  return { cx: 640 - 300 * k, cy: 525 + 45 * k, scale: 0.9 };
}

/**
 * Draw the plane at view {cx, cy, scale} — offset left and low in flight so
 * the next ring and the runway ahead stay clear of the airframe, centred
 * again on the ground (main.js blends by height above ground). trails: past
 * wingtip screen points [{lx, ly, rx, ry}] maintained by main.js; puffs
 * likewise. Trails fade with age and with speed, and vanish on the ground,
 * so a stopped plane never wears stale vapour posts.
 */
export function drawPlane(ctx, flight, time, trails, puffs, view = { cx: 640, cy: 525, scale: 0.9 }) {
  const trailStrength = flight.phase === 'flying'
    ? clamp((flight.speed - 16) / 34, 0, 1) : 0;
  if (trailStrength > 0.02) {
    for (const side of ['l', 'r']) {
      ctx.lineCap = 'round';
      for (let i = 1; i < trails.length; i += 1) {
        const a = trails[i - 1];
        const b = trails[i];
        const fade = i / trails.length;
        ctx.beginPath();
        ctx.moveTo(side === 'l' ? a.lx : a.rx, side === 'l' ? a.ly : a.ry);
        ctx.lineTo(side === 'l' ? b.lx : b.rx, side === 'l' ? b.ly : b.ry);
        ctx.strokeStyle = `rgba(255,244,224,${(0.30 * fade * trailStrength).toFixed(3)})`;
        ctx.lineWidth = 1.5 + 3.5 * fade;
        ctx.stroke();
      }
    }
  }
  // Exhaust puffs drifting back past the tail.
  for (const puff of puffs) {
    ctx.fillStyle = `rgba(240,232,220,${0.30 * (1 - puff.age / puff.life)})`;
    ctx.beginPath();
    ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
    ctx.fill();
  }

  const cx = view.cx;
  const cy = view.cy - flight.pitch * 120 * view.scale + Math.sin(time * 2.1) * 2.2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(flight.bank * 0.92);
  const squash = 1 - Math.abs(flight.pitch) * 0.22;
  ctx.scale(view.scale, view.scale * squash);

  // Main wing: broad, slight sweep and dihedral, orange with cream tips.
  const wing = [
    [-318, 26], [-196, -16], [-58, -30], [58, -30], [196, -16], [318, 26],
    [300, 52], [120, 30], [-120, 30], [-300, 52],
  ];
  const wingGrad = ctx.createLinearGradient(0, -34, 0, 56);
  wingGrad.addColorStop(0, '#f07d2e');
  wingGrad.addColorStop(0.55, PALETTE.planeBody);
  wingGrad.addColorStop(1, '#b34a14');
  roundedPath(ctx, wing);
  ctx.fillStyle = wingGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Cream wingtips.
  for (const s of [-1, 1]) {
    roundedPath(ctx, [[s * 252, 2], [s * 318, 26], [s * 300, 52], [s * 238, 34]]);
    ctx.fillStyle = PALETTE.planeCream;
    ctx.fill();
  }
  // Aileron hinge lines and registration on the right wing.
  ctx.strokeStyle = 'rgba(90,40,10,0.45)';
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 120, 28);
    ctx.lineTo(s * 288, 46);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(51,48,46,0.85)';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(178, 8);
  ctx.rotate(0.045);
  ctx.fillText('AM-7', 0, 0);
  ctx.restore();
  // Mail roundel on the left wing: amber disc, cream envelope.
  ctx.beginPath();
  ctx.arc(-178, 6, 27, 0, Math.PI * 2);
  ctx.fillStyle = '#2b3a67';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.planeCream;
  ctx.stroke();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.fillRect(-193, -4, 30, 20);
  ctx.strokeStyle = '#2b3a67';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-193, -4);
  ctx.lineTo(-178, 7);
  ctx.lineTo(-163, -4);
  ctx.stroke();

  // Tailplane and fin, nearest the camera.
  roundedPath(ctx, [[-148, 138], [-52, 112], [52, 112], [148, 138], [132, 158], [-132, 158]]);
  ctx.fillStyle = '#d95d1a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.5)';
  ctx.stroke();
  for (const s of [-1, 1]) {
    roundedPath(ctx, [[s * 108, 126], [s * 148, 138], [s * 132, 158], [s * 100, 146]]);
    ctx.fillStyle = PALETTE.planeCream;
    ctx.fill();
  }

  // Fuselage from tail (bottom) to nose (top), cream spine, orange flanks.
  const fuselage = [
    [-17, 152], [-34, 84], [-40, 6], [-34, -72], [-20, -138], [0, -162],
    [20, -138], [34, -72], [40, 6], [34, 84], [17, 152],
  ];
  const bodyGrad = ctx.createLinearGradient(-42, 0, 42, 0);
  bodyGrad.addColorStop(0, '#b34a14');
  bodyGrad.addColorStop(0.28, PALETTE.planeBody);
  bodyGrad.addColorStop(0.5, '#f7e8c8');
  bodyGrad.addColorStop(0.72, PALETTE.planeBody);
  bodyGrad.addColorStop(1, '#b34a14');
  roundedPath(ctx, fuselage);
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.55)';
  ctx.stroke();
  // Fin rising toward the camera at the tail.
  roundedPath(ctx, [[-7, 150], [0, 92], [7, 150]]);
  ctx.fillStyle = '#2b3a67';
  ctx.fill();
  ctx.fillStyle = PALETTE.planeCream;
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('7', 0, 138);

  // Canopy: dark teal glass with a dawn highlight, pilot silhouette inside.
  const canopy = ctx.createLinearGradient(-24, -96, 24, -30);
  canopy.addColorStop(0, '#7fd4e8');
  canopy.addColorStop(0.4, '#1d4e5e');
  canopy.addColorStop(1, '#123240');
  ctx.beginPath();
  ctx.ellipse(0, -62, 25, 42, 0, 0, Math.PI * 2);
  ctx.fillStyle = canopy;
  ctx.fill();
  ctx.strokeStyle = 'rgba(247,232,200,0.8)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-8, -80, 8, 17, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,240,210,0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -52, 10.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,18,24,0.85)';
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -50, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a3b1e';
  ctx.beginPath();
  ctx.arc(0, -54, 7, Math.PI, Math.PI * 2);
  ctx.fill();

  // Engine cowling, exhaust stubs and the spinning prop disc at the nose.
  ctx.beginPath();
  ctx.ellipse(0, -146, 21, 17, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#33302e';
  ctx.fill();
  ctx.fillStyle = '#57504a';
  ctx.fillRect(-30, -128, 9, 16);
  ctx.fillRect(21, -128, 9, 16);
  const propR = 74;
  ctx.beginPath();
  ctx.ellipse(0, -158, propR, propR * 0.30, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,36,34,0.20)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,36,34,0.4)';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (let i = 0; i < 2; i += 1) {
    const a = flight.propAngle + i * Math.PI;
    ctx.save();
    ctx.translate(0, -158);
    ctx.rotate(a * 0.32);
    ctx.scale(1, 0.30);
    ctx.rotate(a * 0.68);
    roundedPath(ctx, [[-6, -8], [6, -8], [4, -propR], [-4, -propR]]);
    ctx.fillStyle = 'rgba(51,48,46,0.88)';
    ctx.fill();
    ctx.fillStyle = PALETTE.planeCream;
    ctx.fillRect(-4.4, -propR, 8.8, 13);
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, -158, 9, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.planeCream;
  ctx.fill();
  ctx.strokeStyle = '#8a7a5a';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Nav lights: red left, green right, white tail — blinking in the dawn.
  const blink = Math.sin(time * 5.2) > 0.25;
  const lights = [[-312, 38, '#ff5348'], [312, 38, '#4dff7a'], [0, 156, '#fff6e0']];
  for (const [lx, ly, colour] of lights) {
    ctx.beginPath();
    ctx.arc(lx, ly, blink ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.globalAlpha = blink ? 1 : 0.55;
    ctx.fill();
    if (blink) {
      const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
      glow.addColorStop(0, colour);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  // Landing light beam when low on final.
  ctx.restore();

  // Boost speed lines at the frame edges.
  if (flight.boosting) {
    ctx.strokeStyle = 'rgba(255,246,224,0.5)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = 0; i < 14; i += 1) {
      const side = i % 2 === 0 ? 0 : FIELD.width;
      const y = 90 + ((i * 173 + time * 900) % 620);
      const len = 60 + (i % 4) * 26;
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.lineTo(side + (side === 0 ? len : -len), y + 14);
      ctx.stroke();
    }
  }
}

/** Screen positions of the two wingtips, for the vapour trails. */
export function wingtipPositions(flight, time, view = { cx: 640, cy: 525, scale: 0.9 }) {
  const cx = view.cx;
  const cy = view.cy - flight.pitch * 120 * view.scale + Math.sin(time * 2.1) * 2.2;
  const cos = Math.cos(flight.bank * 0.92);
  const sin = Math.sin(flight.bank * 0.92);
  const squash = 1 - Math.abs(flight.pitch) * 0.22;
  const tip = (lx, ly) => ({
    x: cx + (lx * cos - ly * squash * sin) * view.scale,
    y: cy + (lx * sin + ly * squash * cos) * view.scale,
  });
  return { left: tip(-312, 40), right: tip(312, 40), tail: tip(0, 158) };
}

export function clamp01(v) {
  return clamp(v, 0, 1);
}
