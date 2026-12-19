// World rendering for Emberwing Ring Run.
// A hand-rolled perspective valley: ocean and beach on the left, patchwork
// fields and a river through the middle, a forested ridge on the right, a
// lit town, drifting cloud banks, numbered gates and a full runway with
// threshold bars, edge lights, PAPI boxes, tower, hangars and a windsock.
// Everything is drawn from the same projection the physics flies through.

import { clamp, lerp, smoothstep, fbm, hash2, mixColor, shade, css, TAU } from './rng.js';
import { RUNWAY } from './courses.js';

export function riverCenterX(z) {
  return -88 + Math.sin(z * 0.0038 + 1.1) * 46 + Math.sin(z * 0.011) * 12;
}

export function terrainHeight(x, z) {
  // Ridge on the right, low coastal shelf on the left, flat valley floor.
  const ridge = Math.pow(smoothstep(120, 430, x), 1.6) * 210;
  const ridgeNoise = fbm(x * 0.006, z * 0.006, 11) * 90 * smoothstep(110, 300, x);
  const foothills = fbm(x * 0.01 + 40, z * 0.01, 23) * 16 * smoothstep(40, 160, x);
  const coastal = -smoothstep(-190, -330, x) * 6;
  const riverDip = -7 * Math.exp(-Math.pow((x - riverCenterX(z)) / 26, 2));
  const airfieldFlat = smoothstep(90, 200, Math.abs(z - (RUNWAY.thresholdZ + 240))) ;
  let h = ridge + ridgeNoise + foothills + coastal + riverDip;
  // Flatten the airfield plateau so the runway sits on honest ground.
  const nearField = (1 - airfieldFlat) * smoothstep(170, 70, Math.abs(x));
  h = lerp(h, 0, nearField * 0.96);
  return h;
}

export function makeProjector(W, H, cam) {
  const focal = H * 1.18;
  const horizon = H * 0.455 - cam.pitch * H * 0.34;
  return function project(x, y, z) {
    const dz = z - cam.z;
    if (dz < 3) return null;
    const scale = focal / dz;
    return {
      x: W / 2 + (x - cam.x) * scale - cam.roll * dz * 0.10,
      y: horizon - (y - cam.y) * scale + cam.roll * (x - cam.x) * scale * 0.55,
      scale,
      dz,
    };
  };
}

function fogged(color, fog, dz) {
  const t = clamp(1 - Math.exp(-dz / 1420), 0, 0.86);
  return mixColor(color, fog, t);
}

export function drawSky(ctx, W, H, course, cam, t) {
  const p = course.palette;
  const horizon = H * 0.455 - cam.pitch * H * 0.34;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  grad.addColorStop(0, css(p.skyTop));
  grad.addColorStop(0.55, css(p.skyMid));
  grad.addColorStop(1, css(p.skyLow));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // Below-horizon haze base so terrain gaps never show raw sky.
  ctx.fillStyle = css(p.fog);
  ctx.fillRect(0, horizon, W, H - horizon);

  if (course.phase === 'night') {
    for (let i = 0; i < 190; i++) {
      const sx = hash2(i, 3, 91) * W;
      const sy = hash2(i, 8, 97) * horizon * 0.92;
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.4 + i));
      ctx.fillStyle = `rgba(240,246,255,${0.75 * tw})`;
      const r = hash2(i, 13, 101) > 0.92 ? 1.9 : 1.1;
      ctx.fillRect(sx, sy, r, r);
    }
  }

  // Sun or moon with a layered glow, low over the ocean side.
  const sunX = W * (course.phase === 'night' ? 0.78 : 0.20);
  const sunY = horizon - H * (course.phase === 'storm' ? 0.30 : 0.17);
  const glowR = H * (course.phase === 'storm' ? 0.20 : 0.34);
  const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, glowR);
  glow.addColorStop(0, css(p.sun, course.phase === 'storm' ? 0.35 : 0.85));
  glow.addColorStop(0.25, css(p.sun, 0.28));
  glow.addColorStop(1, css(p.sun, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - glowR, sunY - glowR, glowR * 2, glowR * 2);
  ctx.fillStyle = css(p.sun, course.phase === 'storm' ? 0.55 : 0.98);
  ctx.beginPath();
  ctx.arc(sunX, sunY, course.phase === 'night' ? 26 : 34, 0, TAU);
  ctx.fill();
  if (course.phase === 'night') {
    ctx.fillStyle = css(p.skyTop, 0.9);
    ctx.beginPath();
    ctx.arc(sunX + 13, sunY - 7, 22, 0, TAU);
    ctx.fill();
  }

  // Distant mountain silhouettes in two parallax bands.
  for (const band of [{ base: 0.012, amp: 0.16, seed: 5, alpha: 0.5 }, { base: 0.03, amp: 0.11, seed: 9, alpha: 0.72 }]) {
    ctx.fillStyle = css(mixColor(p.fog, p.skyTop, band.alpha * 0.55), band.alpha + 0.2);
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    const drift = cam.z * band.base + cam.x * band.base * 0.4;
    for (let sx = 0; sx <= W; sx += 16) {
      const n = fbm((sx + drift) * 0.004, band.seed, band.seed * 7);
      const ridgeBoost = smoothstep(W * 0.45, W, sx) * H * 0.10;
      ctx.lineTo(sx, horizon - n * H * band.amp - ridgeBoost);
    }
    ctx.lineTo(W, horizon + 2);
    ctx.closePath();
    ctx.fill();
  }
}

function terrainColor(course, x, z, h) {
  const p = course.palette;
  const riverD = Math.abs(x - riverCenterX(z));
  if (x < -238) {
    // Ocean with a moving glint pattern.
    const glint = hash2(Math.floor(x / 18), Math.floor(z / 18), 41);
    const wave = Math.floor(z / 16) % 2 === 0 ? 1.0 : 0.88;
    const base = glint > 0.86 ? mixColor(p.water, p.waterGlint, 0.55) : p.water;
    return shade(base, wave);
  }
  if (x < -205) return p.sand;
  if (riverD < 17) return mixColor(p.water, p.waterGlint, 0.22);
  if (riverD < 24) return mixColor(p.sand, p.fieldA, 0.45);
  if (h > 168) return p.snow;
  if (h > 118) return mixColor(p.rock, p.snow, smoothstep(118, 168, h) * 0.7);
  if (h > 52) return mixColor(p.forest, p.rock, smoothstep(52, 118, h));
  if (h > 20) return p.forest;
  // Patchwork fields on the valley floor.
  const cell = hash2(Math.floor(x / 52), Math.floor(z / 64), 53);
  const base = cell < 0.42 ? p.fieldA : cell < 0.72 ? p.fieldC : p.fieldB;
  const rowStripe = (Math.floor(z / 8) % 2 === 0) ? 1.0 : 0.94;
  return shade(base, rowStripe * (0.92 + cell * 0.16));
}

export function drawTerrain(ctx, W, H, course, cam, project, t) {
  const p = course.palette;
  const zStart = Math.floor((cam.z - 30) / 26) * 26;
  const strips = [];
  let z = zStart;
  let step = 22;
  while (z < cam.z + 1250 && strips.length < 64) {
    strips.push([z, z + step]);
    z += step;
    step = Math.min(74, step * 1.13);
  }
  const xs = [];
  for (let x = -460; x <= 460; x += 34) xs.push(x);

  for (let si = strips.length - 1; si >= 0; si--) {
    const [z0, z1] = strips[si];
    for (let xi = 0; xi < xs.length - 1; xi++) {
      const x0 = xs[xi];
      const x1 = xs[xi + 1];
      const h00 = terrainHeight(x0, z0);
      const h10 = terrainHeight(x1, z0);
      const h11 = terrainHeight(x1, z1);
      const h01 = terrainHeight(x0, z1);
      const a = project(x0, h00, z0);
      const b = project(x1, h10, z0);
      const c = project(x1, h11, z1);
      const d = project(x0, h01, z1);
      if (!a || !b || !c || !d) continue;
      if (Math.max(a.y, b.y, c.y, d.y) < -40) continue;
      if (Math.min(a.x, b.x, c.x, d.x) > W + 60 || Math.max(a.x, b.x, c.x, d.x) < -60) continue;
      const midH = (h00 + h10 + h11 + h01) / 4;
      let color = terrainColor(course, (x0 + x1) / 2, (z0 + z1) / 2, midH);
      // Slope shading: faces tilted toward the light read brighter.
      const slope = clamp(1 + (h00 - h10) * 0.006 + (h01 - h00) * 0.002, 0.72, 1.22);
      color = shade(color, slope * p.ambient + (1 - p.ambient) * 0.35);
      color = fogged(color, p.fog, (z0 + z1) / 2 - cam.z);
      ctx.fillStyle = css(color);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
      // Field boundary lines near the camera add ground texture and speed.
      if (z0 - cam.z < 420 && midH < 24 && x0 > -210) {
        ctx.strokeStyle = 'rgba(40,60,34,0.20)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
  void t;
}

export function drawTreesAndTown(ctx, W, H, course, cam, project, t) {
  const p = course.palette;
  const items = [];
  // Forest cones scattered by hash over the ridge and field edges.
  const zBand = Math.floor(cam.z / 60);
  for (let band = zBand - 1; band < zBand + 18; band++) {
    for (let i = 0; i < 26; i++) {
      const hx = hash2(band, i, 61);
      const hz = hash2(band, i, 67);
      const x = -190 + hx * 620;
      const z = band * 60 + hz * 60;
      const h = terrainHeight(x, z);
      if (h < 14 && hash2(band, i, 71) > 0.24) continue; // keep fields open
      if (Math.abs(x - riverCenterX(z)) < 26) continue;
      items.push({ kind: 'tree', x, y: h, z, s: 0.8 + hash2(band, i, 73) * 0.9 });
    }
  }
  // The town: two street grids of roofed blocks with lit windows at dusk.
  for (let i = 0; i < 90; i++) {
    const col = i % 10;
    const row = Math.floor(i / 10);
    const x = 112 + col * 15 + (hash2(i, 2, 79) - 0.5) * 6;
    const z = 1180 + row * 34 + (hash2(i, 5, 83) - 0.5) * 12;
    if (z < cam.z - 60 || z > cam.z + 1150) continue;
    items.push({
      kind: 'house', x, y: terrainHeight(x, z), z,
      w: 8 + hash2(i, 7, 89) * 6, hgt: 7 + hash2(i, 11, 97) * 13,
      tone: hash2(i, 13, 101),
    });
  }
  // Farm barns and silos on the valley floor.
  for (let i = 0; i < 14; i++) {
    const x = -150 + hash2(i, 3, 103) * 260;
    const z = 240 + i * 185 + hash2(i, 6, 107) * 80;
    if (z < cam.z - 40 || z > cam.z + 1100) continue;
    if (Math.abs(x - riverCenterX(z)) < 34) continue;
    items.push({ kind: i % 3 === 0 ? 'silo' : 'barn', x, y: terrainHeight(x, z), z, tone: hash2(i, 9, 109) });
  }

  items.sort((a, b) => b.z - a.z);
  for (const item of items) {
    const base = project(item.x, item.y, item.z);
    if (!base || base.x < -90 || base.x > W + 90 || base.y < -60 || base.y > H + 90) continue;
    const dz = item.z - cam.z;
    const fogT = clamp(1 - Math.exp(-dz / 780), 0, 0.9);
    if (item.kind === 'tree') {
      const th = 15 * item.s * base.scale;
      const tw = 6.4 * item.s * base.scale;
      if (th < 2.2) continue;
      const green = fogged(shade(p.forest, 0.85 + item.s * 0.3), p.fog, dz);
      ctx.fillStyle = css(mixColor(green, [20, 34, 24], fogT * 0.4));
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - th);
      ctx.lineTo(base.x - tw, base.y);
      ctx.lineTo(base.x + tw, base.y);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - th * 1.28);
      ctx.lineTo(base.x - tw * 0.68, base.y - th * 0.42);
      ctx.lineTo(base.x + tw * 0.68, base.y - th * 0.42);
      ctx.closePath();
      ctx.fill();
    } else if (item.kind === 'house') {
      const w = item.w * base.scale;
      const hgt = item.hgt * base.scale;
      if (w < 2) continue;
      const wall = fogged(shade(p.town, 0.82 + item.tone * 0.4), p.fog, dz);
      const roof = fogged(shade(p.roof, 0.85 + item.tone * 0.35), p.fog, dz);
      ctx.fillStyle = css(wall);
      ctx.fillRect(base.x - w / 2, base.y - hgt, w, hgt);
      ctx.fillStyle = css(roof);
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.62, base.y - hgt);
      ctx.lineTo(base.x, base.y - hgt - w * 0.42);
      ctx.lineTo(base.x + w * 0.62, base.y - hgt);
      ctx.closePath();
      ctx.fill();
      if ((course.phase === 'night' || course.phase === 'dusk') && w > 7) {
        ctx.fillStyle = 'rgba(255,205,120,0.95)';
        const cols = Math.max(1, Math.floor(w / 9));
        const rows = Math.max(1, Math.floor(hgt / 11));
        for (let cx2 = 0; cx2 < cols; cx2++) {
          for (let ry = 0; ry < rows; ry++) {
            if (hash2(item.x * 3 + cx2, item.z + ry, 113) > 0.45) {
              ctx.fillRect(base.x - w / 2 + 3 + cx2 * 9, base.y - hgt + 4 + ry * 11, 3.4, 4.4);
            }
          }
        }
      }
    } else if (item.kind === 'barn') {
      const w = 17 * base.scale;
      const hgt = 11 * base.scale;
      if (w < 3) continue;
      ctx.fillStyle = css(fogged([150, 62, 48], p.fog, dz));
      ctx.fillRect(base.x - w / 2, base.y - hgt, w, hgt);
      ctx.fillStyle = css(fogged([96, 88, 84], p.fog, dz));
      ctx.beginPath();
      ctx.moveTo(base.x - w * 0.58, base.y - hgt);
      ctx.lineTo(base.x, base.y - hgt * 1.55);
      ctx.lineTo(base.x + w * 0.58, base.y - hgt);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,224,0.85)';
      ctx.lineWidth = Math.max(1, base.scale * 0.7);
      ctx.strokeRect(base.x - w * 0.16, base.y - hgt * 0.72, w * 0.32, hgt * 0.72);
    } else {
      const w = 6.5 * base.scale;
      const hgt = 24 * base.scale;
      if (w < 2) continue;
      ctx.fillStyle = css(fogged([196, 202, 208], p.fog, dz));
      ctx.fillRect(base.x - w / 2, base.y - hgt, w, hgt);
      ctx.beginPath();
      ctx.ellipse(base.x, base.y - hgt, w / 2, w * 0.34, 0, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = css(fogged([150, 62, 48], p.fog, dz));
      ctx.fillRect(base.x - w / 2, base.y - hgt * 0.8, w, hgt * 0.09);
    }
  }
  void t;
}

export function drawClouds(ctx, W, H, course, cam, project, t) {
  const p = course.palette;
  const clouds = [];
  const band = Math.floor(cam.z / 170);
  for (let b = band - 1; b < band + 9; b++) {
    for (let i = 0; i < 4; i++) {
      const x = -520 + hash2(b, i, 127) * 1040;
      const y = 252 + hash2(b, i, 131) * 128;
      const z = b * 170 + hash2(b, i, 137) * 170 + 120;
      clouds.push({ x: x + Math.sin(t * 0.05 + b) * 6, y, z, s: 0.7 + hash2(b, i, 139) * 1.1, seed: b * 10 + i });
    }
  }
  clouds.sort((a, b) => b.z - a.z);
  for (const cloud of clouds) {
    const c = project(cloud.x, cloud.y, cloud.z);
    if (!c || c.x < -320 || c.x > W + 320 || c.y < -160 || c.y > H * 0.72) continue;
    const w = 138 * cloud.s * c.scale;
    if (w < 14) continue;
    const dz = cloud.z - cam.z;
    const alpha = clamp(0.95 - dz / 1700, 0.22, 0.78);
    for (let puff = 0; puff < 9; puff++) {
      const px = c.x + (hash2(cloud.seed, puff, 149) - 0.5) * w * 1.5;
      const py = c.y + (hash2(cloud.seed, puff, 151) - 0.5) * w * 0.30;
      const pr = w * (0.20 + hash2(cloud.seed, puff, 157) * 0.22);
      const grad = ctx.createRadialGradient(px, py - pr * 0.35, pr * 0.1, px, py, pr);
      grad.addColorStop(0, css(p.cloud, alpha));
      grad.addColorStop(0.7, css(mixColor(p.cloud, p.cloudShade, 0.45), alpha * 0.85));
      grad.addColorStop(1, css(p.cloudShade, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.45, pr * 0.72, 0, 0, TAU);
      ctx.fill();
    }
    // Flat shaded cloud base.
    ctx.fillStyle = css(p.cloudShade, alpha * 0.35);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + w * 0.10, w * 0.78, w * 0.10, 0, 0, TAU);
    ctx.fill();
  }
}

export function drawRunway(ctx, W, H, course, cam, project, t) {
  const p = course.palette;
  const { thresholdZ, endZ, halfWidth } = RUNWAY;
  if (endZ < cam.z - 40 || thresholdZ > cam.z + 1500) return;
  const quad = (x0, x1, z0, z1, y = 0.4) => {
    const a = project(x0, y, z0);
    const b = project(x1, y, z0);
    const c = project(x1, y, z1);
    const d = project(x0, y, z1);
    if (!a || !b || !c || !d) return null;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    return { a, b, c, d };
  };

  // Apron and taxiway slabs first.
  ctx.fillStyle = css(fogged([104, 108, 112], p.fog, thresholdZ - cam.z));
  quad(-halfWidth - 46, halfWidth + 46, thresholdZ - 26, endZ + 30, 0.15);
  ctx.fill();
  ctx.fillStyle = css(fogged([88, 92, 98], p.fog, thresholdZ - cam.z));
  quad(halfWidth + 6, halfWidth + 30, thresholdZ - 120, endZ, 0.2);
  ctx.fill();

  // Asphalt strip with a subtle centre wear band.
  ctx.fillStyle = css(fogged([52, 56, 62], p.fog, thresholdZ - cam.z));
  quad(-halfWidth, halfWidth, thresholdZ, endZ, 0.45);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  quad(-halfWidth * 0.42, halfWidth * 0.42, thresholdZ, endZ, 0.5);
  ctx.fill();

  // Edge lines.
  ctx.fillStyle = 'rgba(244,248,250,0.92)';
  quad(-halfWidth, -halfWidth + 1.6, thresholdZ, endZ, 0.55);
  ctx.fill();
  quad(halfWidth - 1.6, halfWidth, thresholdZ, endZ, 0.55);
  ctx.fill();

  // Threshold piano keys.
  for (let i = 0; i < 8; i++) {
    const x = -halfWidth + 3 + i * ((halfWidth * 2 - 6) / 8);
    ctx.fillStyle = 'rgba(248,250,252,0.96)';
    quad(x, x + 3.4, thresholdZ + 6, thresholdZ + 46, 0.6);
    ctx.fill();
  }
  // Centreline dashes.
  for (let z = thresholdZ + 70; z < endZ - 30; z += 62) {
    ctx.fillStyle = 'rgba(248,250,252,0.94)';
    quad(-1.1, 1.1, z, z + 34, 0.6);
    ctx.fill();
  }
  // Touchdown zone bars.
  for (const zoff of [120, 175, 230]) {
    for (const sx of [-1, 1]) {
      ctx.fillStyle = 'rgba(248,250,252,0.9)';
      quad(sx * 9, sx * 15, thresholdZ + zoff, thresholdZ + zoff + 26, 0.6);
      ctx.fill();
    }
  }
  // Runway designator numerals, stretched by perspective.
  const numAt = project(0, 0.7, thresholdZ + 92);
  if (numAt && numAt.scale > 0.22) {
    ctx.save();
    ctx.translate(numAt.x, numAt.y);
    ctx.scale(1, 0.42);
    ctx.fillStyle = 'rgba(248,250,252,0.95)';
    ctx.font = `800 ${Math.round(30 * numAt.scale)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(RUNWAY.designator, 0, 0);
    ctx.restore();
  }

  // Edge lights and threshold green bar.
  for (let z = thresholdZ; z <= endZ; z += 48) {
    for (const sx of [-1, 1]) {
      const pt = project(sx * (halfWidth + 2.5), 1.2, z);
      if (!pt) continue;
      const r = clamp(2.6 * pt.scale, 1.1, 5);
      const glow = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r * 4);
      glow.addColorStop(0, 'rgba(255,236,180,0.95)');
      glow.addColorStop(1, 'rgba(255,236,180,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r * 0.55, 0, TAU);
      ctx.fill();
    }
  }
  for (let i = 0; i <= 10; i++) {
    const pt = project(-halfWidth + i * (halfWidth * 2 / 10), 1.2, thresholdZ - 2);
    if (!pt) continue;
    ctx.fillStyle = '#39e07a';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, clamp(2.4 * pt.scale, 1, 4.4), 0, TAU);
    ctx.fill();
  }
  // Sequenced approach flashers running toward the threshold.
  for (let i = 0; i < 9; i++) {
    const z = thresholdZ - 26 - i * 34;
    const pt = project(0, 1.4, z);
    if (!pt) continue;
    const phase = (t * 2.2 - i * 0.14) % 1;
    const on = phase > 0 && phase < 0.16;
    ctx.fillStyle = on ? '#ffffff' : 'rgba(255,240,200,0.55)';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, clamp((on ? 4.4 : 2.2) * pt.scale, 1, 6), 0, TAU);
    ctx.fill();
    // Crossbar
    const l = project(-9, 1.4, z);
    const r = project(9, 1.4, z);
    if (l && r) {
      ctx.strokeStyle = 'rgba(255,240,200,0.4)';
      ctx.lineWidth = Math.max(1, pt.scale);
      ctx.beginPath();
      ctx.moveTo(l.x, l.y);
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
    }
  }

  // PAPI boxes left of the touchdown zone: two white, two red on glidepath.
  for (let i = 0; i < 4; i++) {
    const pt = project(-halfWidth - 12 - i * 7, 2.2, thresholdZ + 150);
    if (!pt) continue;
    const s = clamp(5 * pt.scale, 2, 11);
    ctx.fillStyle = '#20262e';
    ctx.fillRect(pt.x - s, pt.y - s * 0.7, s * 2, s * 1.4);
    ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4438';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, s * 0.42, 0, TAU);
    ctx.fill();
  }

  drawAirfieldBuildings(ctx, course, cam, project, t);
  void W; void H;
}

function drawAirfieldBuildings(ctx, course, cam, project, t) {
  const p = course.palette;
  const { thresholdZ } = RUNWAY;
  const dz = thresholdZ - cam.z;
  const block = (x, z, w, hgt, depth, wall, roof) => {
    const a = project(x - w / 2, 0, z);
    const b = project(x + w / 2, 0, z);
    const c = project(x + w / 2, hgt, z);
    const d = project(x - w / 2, hgt, z);
    const e = project(x + w / 2, hgt, z + depth);
    const f = project(x - w / 2, hgt, z + depth);
    if (!a || !b || !c || !d || !e || !f) return;
    ctx.fillStyle = css(fogged(wall, p.fog, dz));
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = css(fogged(roof, p.fog, dz));
    ctx.beginPath();
    ctx.moveTo(d.x, d.y); ctx.lineTo(c.x, c.y); ctx.lineTo(e.x, e.y); ctx.lineTo(f.x, f.y);
    ctx.closePath(); ctx.fill();
  };

  // Two hangars with arched roofs and door stripes.
  block(96, thresholdZ + 190, 64, 22, 52, [168, 174, 180], [110, 118, 126]);
  block(96, thresholdZ + 300, 54, 19, 46, [178, 168, 152], [128, 96, 76]);
  const hangarDoor = project(96, 0, thresholdZ + 188);
  if (hangarDoor && hangarDoor.scale > 0.3) {
    ctx.strokeStyle = 'rgba(70,80,92,0.8)';
    ctx.lineWidth = Math.max(1, hangarDoor.scale);
    for (let i = -3; i <= 3; i++) {
      const top = project(96 + i * 8, 19, thresholdZ + 188);
      const bot = project(96 + i * 8, 0, thresholdZ + 188);
      if (top && bot) {
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(bot.x, bot.y);
        ctx.stroke();
      }
    }
  }

  // Control tower: shaft, glass cab, antenna and rotating beacon.
  block(-92, thresholdZ + 230, 17, 46, 17, [196, 192, 182], [90, 96, 104]);
  const cab = project(-92, 52, thresholdZ + 230);
  if (cab) {
    const s = cab.scale;
    ctx.fillStyle = css(fogged([38, 58, 78], p.fog, dz));
    ctx.fillRect(cab.x - 15 * s, cab.y - 9 * s, 30 * s, 12 * s);
    ctx.fillStyle = 'rgba(190,228,248,0.85)';
    for (let i = 0; i < 5; i++) ctx.fillRect(cab.x - 13 * s + i * 5.6 * s, cab.y - 7.4 * s, 4.2 * s, 8 * s);
    ctx.fillStyle = '#2c343e';
    ctx.fillRect(cab.x - 17 * s, cab.y - 12 * s, 34 * s, 3.4 * s);
    ctx.strokeStyle = '#2c343e';
    ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(cab.x, cab.y - 12 * s);
    ctx.lineTo(cab.x, cab.y - 30 * s);
    ctx.stroke();
    const beaconOn = (t % 1.6) < 0.8;
    ctx.fillStyle = beaconOn ? '#39e07a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(cab.x, cab.y - 32 * s, clamp(3.4 * s, 1.4, 6), 0, TAU);
    ctx.fill();
  }

  // Windsock on its pole, streaming with the course wind.
  const sockBase = project(-58, 0, thresholdZ + 90);
  const sockTop = project(-58, 17, thresholdZ + 90);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8ecf0';
    ctx.lineWidth = Math.max(1, 1.8 * sockTop.scale);
    ctx.beginPath();
    ctx.moveTo(sockBase.x, sockBase.y);
    ctx.lineTo(sockTop.x, sockTop.y);
    ctx.stroke();
    const wave = Math.sin(t * 4.2) * 3 * sockTop.scale;
    for (let i = 0; i < 4; i++) {
      const x0 = sockTop.x + i * 9 * sockTop.scale;
      const x1 = sockTop.x + (i + 1) * 9 * sockTop.scale;
      const r0 = (4.6 - i * 0.9) * sockTop.scale;
      const r1 = (4.6 - (i + 1) * 0.9) * sockTop.scale;
      const y0 = sockTop.y + wave * (i / 4);
      const y1 = sockTop.y + wave * ((i + 1) / 4) + i * 0.8 * sockTop.scale;
      ctx.fillStyle = i % 2 === 0 ? '#e8873a' : '#f4f0e6';
      ctx.beginPath();
      ctx.moveTo(x0, y0 - r0);
      ctx.lineTo(x1, y1 - r1);
      ctx.lineTo(x1, y1 + r1);
      ctx.lineTo(x0, y0 + r0);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Parked aircraft silhouettes on the apron.
  for (const [px, pz, tint] of [[64, thresholdZ + 120, '#b8432f'], [76, thresholdZ + 360, '#38618c']]) {
    const pt = project(px, 3, pz);
    if (!pt || pt.scale < 0.24) continue;
    const s = pt.scale;
    ctx.fillStyle = css(fogged([240, 236, 224], p.fog, dz));
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, 17 * s, 4.4 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = tint;
    ctx.fillRect(pt.x - 22 * s, pt.y - 1.6 * s, 44 * s, 3 * s);
    ctx.beginPath();
    ctx.moveTo(pt.x + 14 * s, pt.y - 2 * s);
    ctx.lineTo(pt.x + 19 * s, pt.y - 11 * s);
    ctx.lineTo(pt.x + 21 * s, pt.y - 2 * s);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawGates(ctx, W, H, course, cam, project, gates, t, nextIndex) {
  const sorted = [...gates].sort((a, b) => b.z - a.z);
  for (const gate of sorted) {
    if (gate.z < cam.z + 40 || gate.z > cam.z + 1350) continue;
    if ((gate.state === 'cleared' || gate.state === 'missed') && gate.z < cam.z + 175) continue;
    const c = project(gate.x, gate.y, gate.z);
    if (!c) continue;
    const r = gate.radius * c.scale;
    if (r < 3) continue;
    const isNext = gate.index === nextIndex;
    const cleared = gate.state === 'cleared';
    const missed = gate.state === 'missed';
    const pulse = isNext ? 1 + Math.sin(t * 4.4) * 0.045 : 1;
    const rr = r * pulse;

    // Soft glow disc inside the ring.
    const glow = ctx.createRadialGradient(c.x, c.y, rr * 0.2, c.x, c.y, rr);
    const tint = isNext ? '255,190,64' : cleared ? '80,230,140' : missed ? '255,90,80' : '90,210,240';
    glow.addColorStop(0, `rgba(${tint},${isNext ? 0.16 : 0.07})`);
    glow.addColorStop(0.85, `rgba(${tint},0.03)`);
    glow.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y, rr, 0, TAU);
    ctx.fill();

    // Ring body: dark casing, bright core, rotating chevron dashes.
    ctx.strokeStyle = 'rgba(16,24,34,0.75)';
    ctx.lineWidth = clamp(rr * 0.16, 2.4, 15);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rr, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(${tint},${missed ? 0.55 : 0.96})`;
    ctx.lineWidth = clamp(rr * 0.10, 1.8, 10);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rr, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = clamp(rr * 0.045, 1, 4.5);
    ctx.setLineDash([rr * 0.34, rr * 0.22]);
    ctx.lineDashOffset = -t * rr * (isNext ? 1.5 : 0.5);
    ctx.beginPath();
    ctx.arc(c.x, c.y, rr, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);

    // Cardinal pylon lights on the ring.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + t * (isNext ? 0.7 : 0.22);
      const lx = c.x + Math.cos(a) * rr;
      const ly = c.y + Math.sin(a) * rr;
      ctx.fillStyle = k % 2 === 0 ? '#ffffff' : `rgba(${tint},1)`;
      ctx.beginPath();
      ctx.arc(lx, ly, clamp(rr * 0.045, 1.1, 4.6), 0, TAU);
      ctx.fill();
    }

    // Gate number tab at the top of the ring.
    if (rr > 17) {
      const tabW = clamp(rr * 0.52, 24, 58);
      const tabH = clamp(rr * 0.30, 15, 32);
      ctx.fillStyle = isNext ? '#ffb454' : 'rgba(14,24,36,0.88)';
      ctx.beginPath();
      ctx.roundRect(c.x - tabW / 2, c.y - rr - tabH * 0.72, tabW, tabH, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = isNext ? '#2a1c08' : '#eaf4fb';
      ctx.font = `800 ${Math.round(tabH * 0.68)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cleared ? `✓${gate.number}` : String(gate.number), c.x, c.y - rr - tabH * 0.20);
      ctx.textBaseline = 'alphabetic';
    }
    void W; void H; void course;
  }
}

export function drawWeather(ctx, W, H, course, cam, t, speedKt) {
  if (course.phase === 'storm') {
    // Rain streaks slanting with the slipstream.
    ctx.strokeStyle = 'rgba(210,228,242,0.42)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 230; i++) {
      const rx = (hash2(i, 3, 163) * (W + 240) + t * (260 + speedKt * 1.6)) % (W + 240) - 120;
      const ry = (hash2(i, 7, 167) * (H + 160) + t * 880) % (H + 160) - 80;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 13 - speedKt * 0.05, ry + 30);
    }
    ctx.stroke();
    // Occasional distant lightning sheet.
    const flash = Math.max(0, Math.sin(t * 0.7) - 0.985) * 22;
    if (flash > 0.02) {
      ctx.fillStyle = `rgba(225,238,255,${clamp(flash, 0, 0.30)})`;
      ctx.fillRect(0, 0, W, H * 0.55);
    }
  }
  if (course.phase === 'dawn' || course.phase === 'dusk') {
    // A loose V of birds crossing the valley.
    ctx.strokeStyle = 'rgba(30,36,48,0.75)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const bx = ((t * 26 + i * 34) % (W + 320)) - 160;
      const by = H * 0.20 + Math.abs(i - 4) * 13 + Math.sin(t * 2 + i) * 4;
      const flap = Math.sin(t * 7 + i * 1.3) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx, by - 3, bx, by);
      ctx.quadraticCurveTo(bx, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
  }
  // Speed streaks at the frame edges when fast.
  if (speedKt > 150) {
    ctx.strokeStyle = `rgba(255,255,255,${clamp((speedKt - 150) / 260, 0, 0.30)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? 0 : W;
      const sy = hash2(i, 11, 173) * H;
      const len = 40 + hash2(i, 13, 179) * 90;
      const drift = (t * 900 + i * 137) % (W * 0.3);
      const x0 = side === 0 ? drift : W - drift;
      ctx.moveTo(x0, sy);
      ctx.lineTo(x0 + (side === 0 ? len : -len), sy + (sy - H / 2) * 0.06);
    }
    ctx.stroke();
  }
  void cam;
}

export function drawFilmGrain(ctx, W, H, seed) {
  // A whisper of grain keeps flat gradients from banding in screenshots.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 900; i++) {
    const gx = hash2(i, seed, 181) * W;
    const gy = hash2(i, seed + 4, 191) * H;
    ctx.fillRect(gx, gy, 1.3, 1.3);
  }
  ctx.fillStyle = 'rgba(10,14,20,0.05)';
  for (let i = 0; i < 700; i++) {
    const gx = hash2(i, seed + 9, 193) * W;
    const gy = hash2(i, seed + 14, 197) * H;
    ctx.fillRect(gx, gy, 1.3, 1.3);
  }
}
