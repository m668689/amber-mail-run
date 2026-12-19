// The world renderer: a hand-rolled perspective camera behind the mail
// plane, dawn sky and sun, a painter-sorted terrain mesh (terraced hills,
// patchwork fields, river bend, lighthouse coast), the village with lit
// windows, windmills, pine trees, the home runway and the glowing mail
// rings. Everything is canvas paths — no image assets, no network.

import { FIELD, PALETTE, RUNWAY } from './config.js';
import { cellHash, clamp, lerp } from './random.js';
import { groundKind, riverCentreX, terrainHeight } from './terrain.js';

const FOCAL = 780;
const HORIZON_Y = 392;

/** Chase camera: behind and above the plane, looking along its heading. */
export function makeCamera(flight) {
  const pitch = flight.pitch * 0.55;
  const sinH = Math.sin(flight.heading);
  const cosH = Math.cos(flight.heading);
  const fwd = { x: sinH * Math.cos(pitch), y: cosH * Math.cos(pitch), z: Math.sin(pitch) };
  const right = { x: cosH, y: -sinH, z: 0 };
  const up = { x: -sinH * Math.sin(pitch), y: -cosH * Math.sin(pitch), z: Math.cos(pitch) };
  return {
    x: flight.x - fwd.x * 58,
    y: flight.y - fwd.y * 58,
    z: flight.alt + 17 - fwd.z * 58,
    fwd, right, up,
    heading: flight.heading,
  };
}

/** Project a world point (x, y, alt) to screen; null when behind camera. */
export function project(camera, x, y, alt) {
  const dx = x - camera.x;
  const dy = y - camera.y;
  const dz = alt - camera.z;
  const z = dx * camera.fwd.x + dy * camera.fwd.y + dz * camera.fwd.z;
  if (z < 9) return null;
  const sx = FIELD.width / 2 + (dx * camera.right.x + dy * camera.right.y + dz * camera.right.z) / z * FOCAL;
  const sy = HORIZON_Y - (dx * camera.up.x + dy * camera.up.y + dz * camera.up.z) / z * FOCAL;
  return { x: sx, y: sy, z, scale: FOCAL / z };
}

function hexRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

const FOG = hexRgb('#c48f74');
const GROUND_RGB = {
  water: hexRgb(PALETTE.sea), sand: hexRgb(PALETTE.sand),
  fieldA: hexRgb(PALETTE.fieldA), fieldB: hexRgb(PALETTE.fieldB), fieldC: hexRgb(PALETTE.fieldC),
  grass: hexRgb(PALETTE.grass), terraceA: hexRgb(PALETTE.terraceA), terraceB: hexRgb(PALETTE.terraceB),
  rock: hexRgb(PALETTE.rock), river: hexRgb(PALETTE.river),
};

/** Ground colour with dawn fog by distance and a height shade. */
function groundColour(kind, x, y, h, dist) {
  let rgb;
  if (kind === 'field') {
    const patch = cellHash(Math.floor(x / 240), Math.floor(y / 240));
    rgb = patch < 0.4 ? GROUND_RGB.fieldA : patch < 0.72 ? GROUND_RGB.fieldB : GROUND_RGB.fieldC;
  } else if (kind === 'terrace') {
    rgb = Math.floor(h / 15) % 2 === 0 ? GROUND_RGB.terraceA : GROUND_RGB.terraceB;
  } else if (kind === 'water' && Math.abs(x - riverCentreX(y)) < 90) {
    rgb = GROUND_RGB.river;
  } else {
    rgb = GROUND_RGB[kind] || GROUND_RGB.grass;
  }
  const shade = clamp(0.9 + h / 700, 0.9, 1.08);
  const fog = clamp((dist - 950) / 2400, 0, 0.38);
  const r = Math.round(lerp(rgb[0] * shade, FOG[0], fog));
  const g = Math.round(lerp(rgb[1] * shade, FOG[1], fog));
  const b = Math.round(lerp(rgb[2] * shade, FOG[2], fog));
  return `rgb(${r},${g},${b})`;
}

export function drawSky(ctx, camera, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 130);
  grad.addColorStop(0, PALETTE.dawnTop);
  grad.addColorStop(0.45, PALETTE.dawnMid);
  grad.addColorStop(0.8, '#dd8658');
  grad.addColorStop(1, '#f0b978');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Fading stars up top.
  ctx.fillStyle = 'rgba(255,246,224,0.75)';
  for (let i = 0; i < 70; i += 1) {
    const sx = cellHash(i, 31) * FIELD.width;
    const sy = cellHash(i, 57) * 190;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(time * 0.7 + i));
    ctx.globalAlpha = (1 - sy / 210) * tw * 0.8;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // The rising sun, east-north-east, projected from its world direction.
  const sunDir = { x: 0.82, y: 0.34, z: 0.16 };
  const z = sunDir.x * camera.fwd.x + sunDir.y * camera.fwd.y + sunDir.z * camera.fwd.z;
  if (z > 0.08) {
    const sx = FIELD.width / 2 + (sunDir.x * camera.right.x + sunDir.y * camera.right.y) / z * FOCAL;
    const sy = HORIZON_Y - (sunDir.x * camera.up.x + sunDir.y * camera.up.y + sunDir.z * camera.up.z) / z * FOCAL;
    const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 330);
    glow.addColorStop(0, 'rgba(255,217,138,0.95)');
    glow.addColorStop(0.18, 'rgba(255,170,80,0.55)');
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 340, sy - 340, 680, 680);
    ctx.fillStyle = PALETTE.sunCore;
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
  }
  drawClouds(ctx, camera, time);
  drawFarRidge(ctx, camera);
}

const CLOUDS = [];
for (let i = 0; i < 26; i += 1) {
  CLOUDS.push({
    x: -2600 + cellHash(i, 101) * 5600,
    y: -2400 + cellHash(i, 103) * 6800,
    alt: 430 + cellHash(i, 107) * 190,
    s: 95 + cellHash(i, 109) * 150,
  });
}

function drawClouds(ctx, camera, time) {
  const sorted = CLOUDS
    .map((c) => ({ c, p: project(camera, c.x + time * 2.2 % 400, c.y, c.alt) }))
    .filter((e) => e.p && e.p.z < 5200)
    .sort((a, b) => b.p.z - a.p.z);
  for (const { c, p } of sorted) {
    const w = c.s * p.scale;
    if (w < 26 || p.x < -w || p.x > FIELD.width + w) continue;
    const fog = clamp((p.z - 900) / 3600, 0, 0.65);
    ctx.fillStyle = `rgba(${Math.round(lerp(247, 232, fog))},${Math.round(lerp(201, 160, fog))},${Math.round(lerp(190, 140, fog))},0.72)`;
    for (const [ox, oy, r] of [[-0.42, 0.05, 0.34], [-0.14, -0.1, 0.44], [0.18, -0.06, 0.4], [0.46, 0.06, 0.3]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.32, r * w, r * w * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,170,110,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.09, w * 0.52, w * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFarRidge(ctx, camera) {
  // Silhouette ridge on the horizon, fixed to the world heading.
  ctx.fillStyle = 'rgba(74,64,102,0.38)';
  ctx.beginPath();
  ctx.moveTo(0, HORIZON_Y + 26);
  for (let sx = 0; sx <= FIELD.width; sx += 32) {
    const bearing = camera.heading + Math.atan2(sx - FIELD.width / 2, FOCAL);
    const h = 34 + 30 * Math.abs(Math.sin(bearing * 3.1 + 1.2)) + 18 * Math.sin(bearing * 7.3);
    ctx.lineTo(sx, HORIZON_Y + 26 - h);
  }
  ctx.lineTo(FIELD.width, HORIZON_Y + 26);
  ctx.closePath();
  ctx.fill();
}

const CELL = 70;
const RANGE = 1850;

export function drawTerrain(ctx, camera) {
  // Ground fill under the mesh so low foreground never shows sky through.
  ctx.fillStyle = '#6d7a52';
  ctx.fillRect(0, HORIZON_Y + 120, FIELD.width, FIELD.height - HORIZON_Y - 120);
  const centreX = camera.x + camera.fwd.x * 750;
  const centreY = camera.y + camera.fwd.y * 750;
  const minIx = Math.floor((centreX - RANGE) / CELL);
  const maxIx = Math.floor((centreX + RANGE) / CELL);
  const minIy = Math.floor((centreY - RANGE) / CELL);
  const maxIy = Math.floor((centreY + RANGE) / CELL);
  const heights = new Map();
  const heightAt = (ix, iy) => {
    const key = ix * 100003 + iy;
    let h = heights.get(key);
    if (h === undefined) {
      h = terrainHeight(ix * CELL, iy * CELL);
      heights.set(key, h);
    }
    return h;
  };
  const cells = [];
  for (let ix = minIx; ix <= maxIx; ix += 1) {
    for (let iy = minIy; iy <= maxIy; iy += 1) {
      const cx = (ix + 0.5) * CELL;
      const cy = (iy + 0.5) * CELL;
      const dx = cx - camera.x;
      const dy = cy - camera.y;
      const z = dx * camera.fwd.x + dy * camera.fwd.y;
      if (z < -60 || z > 3000) continue;
      const side = Math.abs(dx * camera.right.x + dy * camera.right.y);
      if (side > 500 + z * 1.25) continue;
      cells.push({ ix, iy, cx, cy, z });
    }
  }
  cells.sort((a, b) => b.z - a.z);
  for (const cell of cells) {
    const corners = [
      [cell.ix, cell.iy], [cell.ix + 1, cell.iy],
      [cell.ix + 1, cell.iy + 1], [cell.ix, cell.iy + 1],
    ];
    const pts = corners.map(([ix, iy]) => project(camera, ix * CELL, iy * CELL, heightAt(ix, iy)));
    if (pts.some((p) => !p)) continue;
    const h = heightAt(cell.ix, cell.iy);
    ctx.fillStyle = groundColour(groundKind(cell.cx, cell.cy, h), cell.cx, cell.cy, h, cell.z);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

function polygon(ctx, pts, fill) {
  if (pts.some((p) => !p)) return false;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fill();
  return true;
}

export function drawRunway(ctx, camera, time) {
  // Far away the strip is a 20 px dark smudge that reads as a rendering
  // artefact, so it fades in only once it is big enough to recognise.
  const distToThreshold = Math.hypot(camera.x - RUNWAY.centreX, camera.y - RUNWAY.thresholdY);
  const fade = clamp((1950 - distToThreshold) / 450, 0, 1);
  if (fade <= 0) return;
  ctx.save();
  ctx.globalAlpha = fade;
  const x0 = RUNWAY.centreX - RUNWAY.width / 2;
  const x1 = RUNWAY.centreX + RUNWAY.width / 2;
  const a = RUNWAY.alt + 0.4;
  // Drawn in segments along its length: during rollout the threshold is
  // behind the camera, and a single polygon would vanish entirely.
  for (let y = RUNWAY.thresholdY - 26; y < RUNWAY.farY + 26; y += 65) {
    const y1 = Math.min(y + 65, RUNWAY.farY + 26);
    polygon(ctx, [
      project(camera, x0 - 9, y, a - 0.2),
      project(camera, x1 + 9, y, a - 0.2),
      project(camera, x1 + 9, y1, a - 0.2),
      project(camera, x0 - 9, y1, a - 0.2),
    ], '#6d7a52');
    polygon(ctx, [
      project(camera, x0, Math.max(y, RUNWAY.thresholdY), a),
      project(camera, x1, Math.max(y, RUNWAY.thresholdY), a),
      project(camera, x1, Math.min(y1, RUNWAY.farY), a),
      project(camera, x0, Math.min(y1, RUNWAY.farY), a),
    ], '#3c4149');
  }
  // Threshold piano keys, centreline dashes, edge lights.
  ctx.fillStyle = '#f4f1e4';
  for (let i = 0; i < 6; i += 1) {
    const kx = x0 + 4 + i * (RUNWAY.width - 8) / 6;
    polygon(ctx, [
      project(camera, kx, RUNWAY.thresholdY + 6, a + 0.1),
      project(camera, kx + 4.4, RUNWAY.thresholdY + 6, a + 0.1),
      project(camera, kx + 4.4, RUNWAY.thresholdY + 34, a + 0.1),
      project(camera, kx, RUNWAY.thresholdY + 34, a + 0.1),
    ], '#f4f1e4');
  }
  for (let y = RUNWAY.thresholdY + 70; y < RUNWAY.farY - 40; y += 64) {
    polygon(ctx, [
      project(camera, RUNWAY.centreX - 1.6, y, a + 0.1),
      project(camera, RUNWAY.centreX + 1.6, y, a + 0.1),
      project(camera, RUNWAY.centreX + 1.6, y + 32, a + 0.1),
      project(camera, RUNWAY.centreX - 1.6, y + 32, a + 0.1),
    ], '#f4f1e4');
  }
  const blink = Math.sin(time * 4) > 0;
  for (let y = RUNWAY.thresholdY; y <= RUNWAY.farY; y += 52) {
    for (const lx of [x0 - 5, x1 + 5]) {
      const p = project(camera, lx, y, a + 1.4);
      if (!p || p.z > 2600) continue;
      ctx.fillStyle = blink ? '#ffd76a' : '#c99b3a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(1.5 * p.scale, 1.4, 6), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Hangar and windsock beside the threshold.
  drawBox(ctx, camera, RUNWAY.centreX + 105, RUNWAY.thresholdY + 120, RUNWAY.alt, 62, 44, 20, 0, '#9a5a3c', '#6e3f28');
  const sockBase = project(camera, RUNWAY.centreX - 62, RUNWAY.thresholdY + 60, RUNWAY.alt);
  const sockTop = project(camera, RUNWAY.centreX - 62, RUNWAY.thresholdY + 60, RUNWAY.alt + 17);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e2d0';
    ctx.lineWidth = clamp(0.7 * sockTop.scale, 1.5, 5);
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y);
    ctx.lineTo(sockTop.x, sockTop.y);
    ctx.stroke();
    const sway = Math.sin(time * 2.3) * 4;
    ctx.fillStyle = '#e8641e';
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 13 * sockTop.scale, sockTop.y + 2.4 * sockTop.scale + sway);
    ctx.lineTo(sockTop.x, sockTop.y + 4.6 * sockTop.scale);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

/** A simple shaded box (house, hangar) standing on the terrain. */
export function drawBox(ctx, camera, x, y, baseAlt, w, d, h, rot, wall, roof, lit = 0) {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const corner = (lx, ly, alt) => project(
    camera, x + lx * cos - ly * sin, y + lx * sin + ly * cos, alt,
  );
  const b = [
    corner(-w / 2, -d / 2, baseAlt), corner(w / 2, -d / 2, baseAlt),
    corner(w / 2, d / 2, baseAlt), corner(-w / 2, d / 2, baseAlt),
  ];
  const t = [
    corner(-w / 2, -d / 2, baseAlt + h), corner(w / 2, -d / 2, baseAlt + h),
    corner(w / 2, d / 2, baseAlt + h), corner(-w / 2, d / 2, baseAlt + h),
  ];
  if (b.some((p) => !p) || t.some((p) => !p)) return;
  const z = b[0].z;
  if (z > 2800) return;
  const fog = clamp((z - 800) / 2200, 0, 0.6);
  const mix = (hex, f) => {
    const [r, g, bl] = hexRgb(hex);
    return `rgb(${Math.round(lerp(r * f, FOG[0], fog))},${Math.round(lerp(g * f, FOG[1], fog))},${Math.round(lerp(bl * f, FOG[2], fog))})`;
  };
  // Two visible walls chosen by which side faces the camera, then the roof.
  const faces = [
    { pts: [b[0], b[1], t[1], t[0]], shade: 0.86 },
    { pts: [b[1], b[2], t[2], t[1]], shade: 1.0 },
    { pts: [b[2], b[3], t[3], t[2]], shade: 0.78 },
    { pts: [b[3], b[0], t[0], t[3]], shade: 0.94 },
  ];
  faces.sort((f1, f2) => Math.max(...f2.pts.map((p) => p.z)) - Math.max(...f1.pts.map((p) => p.z)));
  for (const face of faces.slice(0, 2)) polygon(ctx, face.pts, mix(wall, face.shade));
  const ridge = h * 0.42;
  const r0 = corner(0, -d / 2 - 2, baseAlt + h + ridge);
  const r1 = corner(0, d / 2 + 2, baseAlt + h + ridge);
  polygon(ctx, [t[0], r0, r1, t[3]], mix(roof, 0.9));
  polygon(ctx, [t[1], t[2], r1, r0], mix(roof, 1.08));
  // Lit windows on the nearest wall: dawn, everyone is just waking.
  if (lit > 0 && z < 1500) {
    const face = faces[faces.length - 1].pts;
    const cols = Math.max(2, Math.round(w / 11));
    const rows = Math.max(1, Math.round(h / 13));
    ctx.fillStyle = PALETTE.windowLit;
    for (let cx = 0; cx < cols; cx += 1) {
      for (let cy = 0; cy < rows; cy += 1) {
        if (cellHash(Math.round(x) + cx * 7, Math.round(y) + cy * 13) > lit) continue;
        const u = (cx + 0.5) / cols;
        const v = (cy + 0.55) / (rows + 0.4);
        const px = lerp(lerp(face[0].x, face[1].x, u), lerp(face[3].x, face[2].x, u), v);
        const py = lerp(lerp(face[0].y, face[1].y, u), lerp(face[3].y, face[2].y, u), v);
        const s = clamp(2.6 * face[0].scale, 1.6, 9);
        ctx.globalAlpha = 0.92;
        ctx.fillRect(px - s / 2, py - s / 2, s, s * 1.25);
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawLandmarks(ctx, camera, landmarks, time) {
  const items = [];
  for (const house of landmarks.houses) {
    const p = project(camera, house.x, house.y, terrainHeight(house.x, house.y));
    if (p && p.z < 2800) items.push({ z: p.z, draw: () => drawHouse(ctx, camera, house) });
  }
  for (const tree of landmarks.trees) {
    const p = project(camera, tree.x, tree.y, terrainHeight(tree.x, tree.y));
    if (p && p.z < 2400) items.push({ z: p.z, draw: () => drawTree(ctx, camera, tree) });
  }
  for (const mill of landmarks.windmills) {
    const p = project(camera, mill.x, mill.y, terrainHeight(mill.x, mill.y));
    if (p && p.z < 3000) items.push({ z: p.z, draw: () => drawWindmill(ctx, camera, mill, time) });
  }
  const lp = project(camera, landmarks.lighthouse.x, landmarks.lighthouse.y, 15);
  if (lp && lp.z < 3400) items.push({ z: lp.z, draw: () => drawLighthouse(ctx, camera, landmarks.lighthouse, time) });
  items.sort((a, b) => b.z - a.z);
  for (const item of items) item.draw();
}

function drawHouse(ctx, camera, house) {
  const base = terrainHeight(house.x, house.y) - 1;
  drawBox(ctx, camera, house.x, house.y, base, house.w, house.d, house.h,
    house.rot, PALETTE.villageWall, PALETTE.villageRoof, house.lit);
  if (house.tower) {
    const top = project(camera, house.x, house.y, base + house.h + 26);
    const eave = project(camera, house.x, house.y, base + house.h + 4);
    if (top && eave) {
      const w = 13 * eave.scale;
      ctx.fillStyle = '#5a4a72';
      ctx.beginPath();
      ctx.moveTo(eave.x - w, eave.y);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(eave.x + w, eave.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.windowLit;
      ctx.beginPath();
      ctx.arc(eave.x, eave.y + 10 * eave.scale, clamp(3.4 * eave.scale, 2, 10), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawTree(ctx, camera, tree) {
  const base = terrainHeight(tree.x, tree.y);
  const p = project(camera, tree.x, tree.y, base);
  if (!p) return;
  const h = 17 * tree.s * p.scale;
  if (h < 3) return;
  const w = h * 0.34;
  ctx.fillStyle = '#5a4030';
  ctx.fillRect(p.x - w * 0.08, p.y - h * 0.22, w * 0.16, h * 0.22);
  const fog = clamp((p.z - 800) / 2000, 0, 0.55);
  ctx.fillStyle = `rgb(${Math.round(lerp(46, FOG[0], fog))},${Math.round(lerp(94, FOG[1], fog))},${Math.round(lerp(52, FOG[2], fog))})`;
  for (const [yy, ww] of [[0.18, 1], [0.48, 0.74], [0.74, 0.46]]) {
    ctx.beginPath();
    ctx.moveTo(p.x - w * ww, p.y - h * yy);
    ctx.lineTo(p.x, p.y - h * (yy + 0.42));
    ctx.lineTo(p.x + w * ww, p.y - h * yy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawWindmill(ctx, camera, mill, time) {
  const base = terrainHeight(mill.x, mill.y);
  const p = project(camera, mill.x, mill.y, base);
  const hub = project(camera, mill.x, mill.y, base + 46);
  if (!p || !hub) return;
  const w = 9 * p.scale;
  ctx.fillStyle = '#e3d3ae';
  ctx.beginPath();
  ctx.moveTo(p.x - w, p.y);
  ctx.lineTo(hub.x - w * 0.42, hub.y + 4 * p.scale);
  ctx.lineTo(hub.x + w * 0.42, hub.y + 4 * p.scale);
  ctx.lineTo(p.x + w, p.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a5a3a';
  ctx.beginPath();
  ctx.moveTo(hub.x - w * 0.55, hub.y + 5 * p.scale);
  ctx.lineTo(hub.x, hub.y - 8 * p.scale);
  ctx.lineTo(hub.x + w * 0.55, hub.y + 5 * p.scale);
  ctx.closePath();
  ctx.fill();
  const blade = 30 * hub.scale;
  const angle = time * 0.55 + mill.phase;
  ctx.strokeStyle = '#f2e7c8';
  ctx.lineWidth = clamp(1.6 * hub.scale, 1.6, 6);
  for (let i = 0; i < 4; i += 1) {
    const a = angle + i * Math.PI / 2;
    const ex = hub.x + Math.cos(a) * blade;
    const ey = hub.y + Math.sin(a) * blade;
    ctx.beginPath();
    ctx.moveTo(hub.x, hub.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.fillStyle = 'rgba(247,232,200,0.9)';
    ctx.beginPath();
    ctx.moveTo(hub.x + Math.cos(a) * blade * 0.3, hub.y + Math.sin(a) * blade * 0.3);
    ctx.lineTo(ex, ey);
    ctx.lineTo(ex + Math.cos(a + 1.1) * blade * 0.24, ey + Math.sin(a + 1.1) * blade * 0.24);
    ctx.closePath();
    ctx.fill();
  }
}

function drawLighthouse(ctx, camera, light, time) {
  const base = 14;
  const p = project(camera, light.x, light.y, base);
  const top = project(camera, light.x, light.y, base + 58);
  if (!p || !top) return;
  const w0 = 8.5 * p.scale;
  const w1 = 5.2 * top.scale;
  for (let i = 0; i < 5; i += 1) {
    const v0 = i / 5;
    const v1 = (i + 1) / 5;
    ctx.fillStyle = i % 2 === 0 ? '#f2ead8' : '#c23b2a';
    ctx.beginPath();
    ctx.moveTo(lerp(p.x - w0, top.x - w1, v0), lerp(p.y, top.y, v0));
    ctx.lineTo(lerp(p.x + w0, top.x + w1, v0), lerp(p.y, top.y, v0));
    ctx.lineTo(lerp(p.x + w0, top.x + w1, v1), lerp(p.y, top.y, v1));
    ctx.lineTo(lerp(p.x - w0, top.x - w1, v1), lerp(p.y, top.y, v1));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#33302e';
  ctx.fillRect(top.x - w1 * 1.15, top.y - 7 * top.scale, w1 * 2.3, 8 * top.scale);
  const lampY = top.y - 3 * top.scale;
  const beamAngle = time * 0.7;
  const beamLen = 190 * top.scale;
  const grad = ctx.createRadialGradient(top.x, lampY, 2, top.x, lampY, 46 * top.scale);
  grad.addColorStop(0, 'rgba(255,230,150,0.95)');
  grad.addColorStop(1, 'rgba(255,210,110,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(top.x, lampY, 46 * top.scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,224,140,0.20)';
  ctx.beginPath();
  ctx.moveTo(top.x, lampY);
  ctx.lineTo(top.x + Math.cos(beamAngle) * beamLen, lampY + Math.sin(beamAngle) * beamLen * 0.24 - 14 * top.scale);
  ctx.lineTo(top.x + Math.cos(beamAngle) * beamLen, lampY + Math.sin(beamAngle) * beamLen * 0.24 + 14 * top.scale);
  ctx.closePath();
  ctx.fill();
}

/** The eight mail rings: next one cyan with a white-hot core and a glow so
 * it reads against the orange plane/horizon, later ones plain blue, done
 * ones green. Same colours on the minimap and the ring pips. */
export function drawRings(ctx, camera, course, time) {
  // Only the next ring and the one after it are drawn in the world (the
  // minimap shows the whole course): distant edge-on rings read as stray
  // marks rather than portals.
  const order = course.rings
    .map((ring, index) => ({ ring, index, p: project(camera, ring.x, ring.y, ring.alt) }))
    .filter((e) => e.p && e.p.z < 3400 && (e.ring.passed || e.index <= course.ringIndex + 1))
    .sort((a, b) => b.p.z - a.p.z);
  for (const { ring, index, p } of order) {
    const isNext = index === course.ringIndex;
    const ux = ring.normalY;
    const uy = -ring.normalX;
    const pts = [];
    for (let i = 0; i < 36; i += 1) {
      const a = i / 36 * Math.PI * 2;
      const pt = project(
        camera,
        ring.x + ux * Math.cos(a) * ring.radius,
        ring.y + uy * Math.cos(a) * ring.radius,
        ring.alt + Math.sin(a) * ring.radius,
      );
      if (!pt) { pts.length = 0; break; }
      pts.push(pt);
    }
    if (pts.length === 0) continue;
    if (isNext) {
      // Beacon pillar so the next ring can be found across the valley.
      const ground = project(camera, ring.x, ring.y, terrainHeight(ring.x, ring.y));
      if (ground) {
        const grad = ctx.createLinearGradient(p.x, p.y, ground.x, ground.y);
        grad.addColorStop(0, 'rgba(37,226,255,0.18)');
        grad.addColorStop(1, 'rgba(37,226,255,0)');
        ctx.fillStyle = grad;
        const bw = clamp(3.2 * p.scale, 3, 30);
        ctx.beginPath();
        ctx.moveTo(p.x - bw, p.y);
        ctx.lineTo(p.x + bw, p.y);
        ctx.lineTo(ground.x + bw * 1.6, ground.y);
        ctx.lineTo(ground.x - bw * 1.6, ground.y);
        ctx.closePath();
        ctx.fill();
      }
    }
    const pulse = isNext ? 1 + 0.05 * Math.sin(time * 5) : 1;
    const traceRing = (grow) => {
      ctx.beginPath();
      pts.forEach((pt, i) => {
        const sx = p.x + (pt.x - p.x) * pulse * grow;
        const sy = p.y + (pt.y - p.y) * pulse * grow;
        if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
      });
      ctx.closePath();
    };
    ctx.save();
    if (isNext) {
      // Cyan glow halo, then the ring, then a white-hot core line.
      ctx.shadowColor = 'rgba(37,226,255,0.95)';
      ctx.shadowBlur = 30;
      ctx.strokeStyle = PALETTE.ringNext;
      ctx.lineWidth = clamp(3.4 * p.scale * pulse, 5, 34);
      traceRing(1);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = clamp(1.2 * p.scale * pulse, 2, 12);
      traceRing(1);
      ctx.stroke();
    } else if (ring.passed) {
      ctx.strokeStyle = PALETTE.ringDone;
      ctx.globalAlpha = 0.4;
      ctx.lineWidth = clamp(2.2 * p.scale, 3, 24);
      traceRing(1);
      ctx.stroke();
    } else {
      // Later rings: solid enough blue to read as a ring, not a smudge,
      // with a faint disc so the portal shape survives at distance.
      ctx.fillStyle = 'rgba(77,163,255,0.10)';
      traceRing(1);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ringLater;
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = clamp(2.4 * p.scale, 4, 26);
      traceRing(1);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (isNext && p.z < 1500) {
      // Number badge and centre dot: aim for the middle, earn the bonus.
      ctx.fillStyle = PALETTE.ringNext;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(1.1 * p.scale, 2.5, 9), 0, Math.PI * 2);
      ctx.fill();
      const badgeY = p.y - ring.radius * p.scale * pulse - 26;
      ctx.fillStyle = 'rgba(16,20,34,0.85)';
      ctx.beginPath();
      ctx.arc(p.x, badgeY, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ringNext;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#fff6e0';
      ctx.font = '800 19px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(index + 1), p.x, badgeY + 1);
    }
  }
}

/** Soft shadow blob on the ground under the plane, thrown west-southwest
 * by the dawn sun: height above ground you can read, landing depth cue. */
export function drawPlaneShadow(ctx, camera, flight) {
  const ground = terrainHeight(flight.x, flight.y);
  const height = Math.max(0, flight.alt - ground);
  const p = project(camera, flight.x - height * 0.45, flight.y - height * 0.18, ground + 0.5);
  if (!p) return;
  const w = clamp(26 * p.scale, 8, 190);
  ctx.fillStyle = `rgba(20,26,20,${clamp(0.46 - height / 850, 0.07, 0.46)})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}
