// Heads-up display for Emberwing Ring Run.
// Nine live instruments stay on screen while flying: compass ribbon, speed
// tape, altitude tape, artificial horizon, throttle/RPM/G cluster, fuel and
// hull bars, mission checklist, weather card and a route minimap, plus the
// next-gate target marker, radio ticker and warning banners.

import { clamp, lerp, formatClock, headingLabel, TAU } from './rng.js';
import { RUNWAY } from './courses.js';

const PANEL = 'rgba(10,18,28,0.88)';
const PANEL_EDGE = 'rgba(150,205,235,0.38)';
const INK = '#eaf4fb';
const DIM = 'rgba(196,218,234,0.78)';
const GOLD = '#ffb454';
const CYAN = '#6fd8f2';
const GREEN = '#5fe08c';
const RED = '#ff6a5e';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 11, color = DIM, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

function value(ctx, text, x, y, size = 20, color = INK, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `800 ${size}px ui-monospace, SFMono-Regular, monospace`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function drawCompass(ctx, W, headingDeg) {
  const w = Math.min(460, W * 0.42);
  const x = W / 2 - w / 2;
  const y = 14;
  panel(ctx, x, y, w, 44, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, 38, 8);
  ctx.clip();
  const pxPerDeg = w / 92;
  for (let d = -60; d <= 60; d += 5) {
    const deg = Math.round((headingDeg + d) / 5) * 5;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const tx = W / 2 + offset * pxPerDeg;
    if (tx < x + 6 || tx > x + w - 6) continue;
    const major = ((deg % 360) + 360) % 30 === 0;
    ctx.strokeStyle = major ? INK : DIM;
    ctx.lineWidth = major ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(tx, y + 30);
    ctx.lineTo(tx, y + (major ? 18 : 24));
    ctx.stroke();
    if (major) {
      const norm = ((deg % 360) + 360) % 360;
      const text = norm % 90 === 0 ? headingLabel(norm) : String(norm / 10).padStart(2, '0');
      label(ctx, text, tx, y + 15, 12, norm % 90 === 0 ? GOLD : INK, 'center', 800);
    }
  }
  ctx.restore();
  // Lubber line and digital heading.
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 7, y + 44);
  ctx.lineTo(W / 2 + 7, y + 44);
  ctx.lineTo(W / 2, y + 34);
  ctx.closePath();
  ctx.fill();
  panel(ctx, W / 2 - 34, y + 46, 68, 26, 7);
  value(ctx, `${String(Math.round(headingDeg) % 360).padStart(3, '0')}°`, W / 2, y + 65, 16, GOLD, 'center');
}

function tape(ctx, x, y, w, h, current, step, fmt, title, accent) {
  panel(ctx, x, y, w, h, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8);
  ctx.clip();
  const pxPerUnit = h / (step * 6);
  const base = Math.round(current / step) * step;
  for (let i = -4; i <= 4; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const ty = y + h / 2 - (v - current) * pxPerUnit;
    ctx.strokeStyle = DIM;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x + w - 16, ty);
    ctx.lineTo(x + w - 6, ty);
    ctx.stroke();
    value(ctx, fmt(v), x + w - 20, ty + 4, 12, DIM, 'right');
  }
  ctx.restore();
  label(ctx, title, x + w / 2, y - 7, 10, INK, 'center');
  // Current-value bug.
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(x + 5, y + h / 2 - 15, w - 10, 30, 7);
  ctx.fill();
  value(ctx, fmt(Math.round(current)), x + w / 2, y + h / 2 + 6, 17, '#10161f', 'center');
}

export function drawTapes(ctx, W, H, state) {
  const y = H * 0.30;
  const h = H * 0.34;
  tape(ctx, 16, y, 86, h, state.speedKt, 20, (v) => String(v), 'SPEED kt', CYAN);
  tape(ctx, W - 102, y, 86, h, state.altFt, 200, (v) => String(v), 'ALT ft', GREEN);
  // Vertical speed needle beside the altitude tape.
  const vsX = W - 122;
  panel(ctx, vsX, y, 14, h, 7);
  const vsT = clamp(state.verticalFpm / 1800, -1, 1);
  ctx.fillStyle = state.verticalFpm >= 0 ? GREEN : RED;
  const midY = y + h / 2;
  ctx.fillRect(vsX + 3, Math.min(midY, midY - vsT * h * 0.44), 8, Math.abs(vsT) * h * 0.44);
  label(ctx, 'VS', vsX + 7, y - 6, 10, DIM, 'center');
}

export function drawHorizon(ctx, x, y, r, roll, pitch) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.clip();
  ctx.translate(x, y);
  ctx.rotate(-roll);
  const pitchPx = clamp(pitch, -0.6, 0.6) * r * 1.5;
  ctx.fillStyle = '#4d86b8';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a6a44';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-r * 1.6, pitchPx);
  ctx.lineTo(r * 1.6, pitchPx);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.4;
  for (const off of [-0.5, -0.25, 0.25, 0.5]) {
    const wLine = r * (Math.abs(off) === 0.5 ? 0.34 : 0.5);
    ctx.beginPath();
    ctx.moveTo(-wLine, pitchPx + off * r);
    ctx.lineTo(wLine, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.58, y);
  ctx.lineTo(x - r * 0.18, y);
  ctx.lineTo(x - r * 0.10, y + r * 0.12);
  ctx.moveTo(x + r * 0.58, y);
  ctx.lineTo(x + r * 0.18, y);
  ctx.lineTo(x + r * 0.10, y + r * 0.12);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, TAU);
  ctx.fill();
  // Bank pointer.
  const ba = -Math.PI / 2 + roll;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(ba) * (r - 2), y + Math.sin(ba) * (r - 2));
  ctx.lineTo(x + Math.cos(ba + 0.16) * (r - 13), y + Math.sin(ba + 0.16) * (r - 13));
  ctx.lineTo(x + Math.cos(ba - 0.16) * (r - 13), y + Math.sin(ba - 0.16) * (r - 13));
  ctx.closePath();
  ctx.fill();
}

export function drawMissionCard(ctx, state, course) {
  const x = 16;
  const y = 14;
  const w = 252;
  const h = 158;
  panel(ctx, x, y, w, h, 12);
  label(ctx, course.name.toUpperCase(), x + 14, y + 24, 13, GOLD);
  label(ctx, state.objective, x + 14, y + 44, 12, INK);
  value(ctx, `${state.cleared}/${course.gates}`, x + 14, y + 80, 30, INK);
  label(ctx, 'GATES', x + 108, y + 80, 11, DIM);
  value(ctx, formatClock(state.elapsed), x + 160, y + 80, 24, CYAN);
  label(ctx, `PAR ${formatClock(course.parSeconds)}`, x + 160, y + 98, 10, DIM);
  value(ctx, String(state.score).padStart(5, '0'), x + 14, y + 116, 22, GOLD);
  label(ctx, 'SCORE', x + 104, y + 116, 10, DIM);
  if (state.combo > 1) {
    label(ctx, `COMBO ×${state.combo}`, x + 148, y + 116, 13, GREEN);
  }
  // Checklist ticks.
  const checks = [
    ['Gates', state.cleared >= course.gates],
    ['Formation', state.formationOk],
    ['Land 09', state.landed],
  ];
  checks.forEach((check, i) => {
    const cx = x + 14 + i * 80;
    ctx.strokeStyle = check[1] ? GREEN : DIM;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cx, y + h - 30, 13, 13);
    if (check[1]) {
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + 2, y + h - 23);
      ctx.lineTo(cx + 5.5, y + h - 19);
      ctx.lineTo(cx + 11, y + h - 28);
      ctx.stroke();
    }
    label(ctx, check[0], cx + 17, y + h - 19, 10.5, check[1] ? GREEN : DIM);
  });
}

export function drawWeatherCard(ctx, W, state, course) {
  const w = 228;
  const x = W - w - 16;
  const y = 14;
  const h = 158;
  panel(ctx, x, y, w, h, 12);
  label(ctx, 'WEATHER', x + 14, y + 24, 12, GOLD);
  label(ctx, course.phase.toUpperCase(), x + w - 14, y + 24, 12, CYAN, 'right');
  // Wind arrow.
  const ax = x + 42;
  const ay = y + 62;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ax, ay, 27, 0, TAU);
  ctx.stroke();
  label(ctx, 'N', ax, ay - 32, 10, DIM, 'center');
  const windAngle = ((course.windFrom + 180) * Math.PI) / 180 - Math.PI / 2;
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ax - Math.cos(windAngle) * 17, ay - Math.sin(windAngle) * 17);
  ctx.lineTo(ax + Math.cos(windAngle) * 17, ay + Math.sin(windAngle) * 17);
  ctx.stroke();
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.moveTo(ax + Math.cos(windAngle) * 24, ay + Math.sin(windAngle) * 24);
  ctx.lineTo(ax + Math.cos(windAngle + 2.6) * 13, ay + Math.sin(windAngle + 2.6) * 13);
  ctx.lineTo(ax + Math.cos(windAngle - 2.6) * 13, ay + Math.sin(windAngle - 2.6) * 13);
  ctx.closePath();
  ctx.fill();
  value(ctx, `${course.windKt} kt`, x + 84, y + 54, 20, INK);
  label(ctx, `FROM ${String(course.windFrom).padStart(3, '0')}°`, x + 84, y + 70, 11, DIM);
  label(ctx, `${course.tempC}°C · VIS ${course.visibilityKm} km`, x + 84, y + 86, 11, DIM);
  if (course.stormCells) label(ctx, `${course.stormCells} STORM CELLS`, x + 84, y + 102, 11, RED);
  else label(ctx, 'NO STORM CELLS', x + 84, y + 102, 11, GREEN);

  // Fuel and hull bars.
  const bar = (by, frac, text, color) => {
    label(ctx, text, x + 14, by + 4, 10.5, DIM);
    ctx.fillStyle = 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.roundRect(x + 62, by - 8, w - 116, 13, 6);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x + 62, by - 8, Math.max(8, (w - 116) * clamp(frac, 0, 1)), 13, 6);
    ctx.fill();
    value(ctx, `${Math.round(frac * 100)}%`, x + w - 12, by + 4, 12, INK, 'right');
  };
  bar(y + h - 38, state.fuel / 100, 'FUEL', state.fuel < 25 ? RED : GOLD);
  bar(y + h - 16, state.hull / 100, 'HULL', state.hull < 40 ? RED : GREEN);
}

export function drawEngineCluster(ctx, W, H, state) {
  const w = 330;
  const h = 74;
  const x = W / 2 - w / 2;
  const y = H - h - 34;
  panel(ctx, x, y, w, h, 12);
  // Throttle lever track.
  label(ctx, 'THROTTLE', x + 16, y + 22, 10.5, DIM);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 30, 150, 15, 7);
  ctx.fill();
  const thrGrad = ctx.createLinearGradient(x + 16, 0, x + 166, 0);
  thrGrad.addColorStop(0, '#3fa7c4');
  thrGrad.addColorStop(0.75, GOLD);
  thrGrad.addColorStop(1, RED);
  ctx.fillStyle = thrGrad;
  ctx.beginPath();
  ctx.roundRect(x + 16, y + 30, Math.max(10, 150 * state.throttle), 15, 7);
  ctx.fill();
  value(ctx, `${Math.round(state.throttle * 100)}%`, x + 16, y + 64, 14, INK);
  label(ctx, state.boost ? 'BOOST!' : 'SHIFT / CTRL', x + 76, y + 64, 10.5, state.boost ? GOLD : DIM);
  // RPM, G and vertical speed readouts.
  const cells = [
    ['RPM', String(Math.round(900 + state.throttle * 1500))],
    ['G', state.gForce.toFixed(1)],
    ['VS fpm', `${state.verticalFpm >= 0 ? '+' : ''}${Math.round(state.verticalFpm)}`],
  ];
  cells.forEach((cell, i) => {
    const cx = x + 188 + i * 48;
    label(ctx, cell[0], cx, y + 22, 10, DIM, 'center');
    value(ctx, cell[1], cx, y + 48, 16, i === 1 && state.gForce > 3.4 ? RED : INK, 'center');
  });
  // Flap / gear / light annunciators.
  const flags = [['FLAP', state.flaps], ['GEAR', true], ['LIGHT', state.landingLight]];
  flags.forEach((flag, i) => {
    const fx = x + 188 + i * 48;
    label(ctx, flag[0], fx, y + 66, 10, flag[1] ? GREEN : DIM, 'center');
  });
}

export function drawMinimap(ctx, W, H, state, gates, course) {
  const w = 196;
  const h = 196;
  const x = W - w - 16;
  const y = H - h - 34;
  panel(ctx, x, y, w, h, 12);
  label(ctx, 'ROUTE MAP', x + 12, y + 20, 11, GOLD);
  label(ctx, course.name.split(' ')[0].toUpperCase(), x + w - 12, y + 20, 10, DIM, 'right');
  const mapX = (wx) => x + w / 2 + wx * 0.30;
  const mapY = (wz) => y + h - 16 - (wz / (RUNWAY.endZ + 160)) * (h - 48);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 6, y + 26, w - 12, h - 34, 9);
  ctx.clip();
  // Terrain tint: ocean left, ridge right.
  ctx.fillStyle = 'rgba(52,110,160,0.55)';
  ctx.fillRect(x + 6, y + 26, w * 0.24, h);
  ctx.fillStyle = 'rgba(74,120,72,0.42)';
  ctx.fillRect(x + w * 0.30, y + 26, w * 0.42, h);
  ctx.fillStyle = 'rgba(128,108,92,0.55)';
  ctx.beginPath();
  ctx.moveTo(x + w * 0.72, y + h);
  for (let i = 0; i <= 8; i++) {
    ctx.lineTo(x + w * (0.72 + (i % 2) * 0.10), y + h - i * (h / 8));
  }
  ctx.lineTo(x + w, y + 26);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();
  // River line.
  ctx.strokeStyle = 'rgba(120,200,240,0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let z = 0; z <= RUNWAY.endZ; z += 160) {
    const rx = -88 + Math.sin(z * 0.0038 + 1.1) * 46;
    const px = mapX(rx);
    const py = mapY(z);
    if (z === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  // Town dots.
  ctx.fillStyle = 'rgba(255,205,130,0.9)';
  for (let i = 0; i < 26; i++) {
    const tx = mapX(104 + (i % 6) * 18);
    const ty = mapY(1200 + Math.floor(i / 6) * 60);
    ctx.fillRect(tx, ty, 3, 3);
  }
  // Storm cells.
  if (course.stormCells) {
    for (let i = 0; i < course.stormCells; i++) {
      const sx = mapX(-170 + i * 60);
      const sy = mapY(700 + i * 620);
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 26);
      grad.addColorStop(0, 'rgba(255,90,80,0.75)');
      grad.addColorStop(0.6, 'rgba(255,180,84,0.45)');
      grad.addColorStop(1, 'rgba(255,180,84,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, 26, 0, TAU);
      ctx.fill();
    }
  }
  // Route polyline through the gates to the runway.
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(0), mapY(0));
  for (const gate of gates) ctx.lineTo(mapX(gate.x), mapY(gate.z));
  ctx.lineTo(mapX(0), mapY(RUNWAY.thresholdZ + 200));
  ctx.stroke();
  ctx.setLineDash([]);
  // Gate dots.
  for (const gate of gates) {
    const gx = mapX(gate.x);
    const gy = mapY(gate.z);
    ctx.fillStyle = gate.state === 'cleared' ? GREEN : gate.state === 'missed' ? RED : gate.state === 'next' ? GOLD : CYAN;
    ctx.beginPath();
    ctx.arc(gx, gy, gate.state === 'next' ? 5 : 3.4, 0, TAU);
    ctx.fill();
    if (gate.state === 'next') {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gx, gy, 8.5, 0, TAU);
      ctx.stroke();
    }
  }
  // Runway strip.
  ctx.fillStyle = '#e8eef4';
  ctx.fillRect(mapX(0) - 3.5, mapY(RUNWAY.endZ), 7, mapY(RUNWAY.thresholdZ) - mapY(RUNWAY.endZ));
  label(ctx, '09', mapX(0) + 9, mapY(RUNWAY.thresholdZ) + 4, 10, INK);
  // Wingmen and player arrows.
  const arrow = (wx, wz, color, size, heading) => {
    const px = mapX(wx);
    const py = mapY(wz);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(heading);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.72, size * 0.85);
    ctx.lineTo(0, size * 0.4);
    ctx.lineTo(-size * 0.72, size * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  arrow(state.x - 55, state.z + 40, 'rgba(180,220,245,0.9)', 6, state.roll * 0.4);
  arrow(state.x + 55, state.z + 40, 'rgba(180,220,245,0.9)', 6, state.roll * 0.4);
  arrow(state.x, state.z, GOLD, 9, state.roll * 0.4);
  ctx.restore();
  // North arrow.
  label(ctx, 'N ↑', x + w - 30, y + 42, 11, INK, 'center', 800);
}

export function drawTargetMarker(ctx, W, H, target, t) {
  if (!target) return;
  const x = clamp(target.x, 46, W - 46);
  const y = clamp(target.y, 92, H - 130);
  const off = x !== target.x || y !== target.y;
  const s = 17 + Math.sin(t * 5) * 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-s / 1.6, -s / 1.6, s * 1.25, s * 1.25);
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(x, y, 2.6, 0, TAU);
  ctx.fill();
  panel(ctx, x - 52, y + s + 6, 104, 24, 7);
  value(ctx, `${target.label} · ${target.distance}m`, x, y + s + 23, 12.5, GOLD, 'center');
  if (off) {
    const angle = Math.atan2(target.y - y, target.x - x);
    ctx.fillStyle = GOLD;
    ctx.save();
    ctx.translate(x + Math.cos(angle) * 30, y + Math.sin(angle) * 30);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -6);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

export function drawFlightPathMarker(ctx, W, H, state) {
  const x = W / 2 + state.roll * W * 0.10;
  const y = H * 0.44 - state.pitch * H * 0.20;
  ctx.strokeStyle = 'rgba(140,240,180,0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 30, y);
  ctx.lineTo(x - 14, y);
  ctx.moveTo(x + 14, y);
  ctx.lineTo(x + 30, y);
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y - 22);
  ctx.stroke();
}

export function drawRadioTicker(ctx, W, H, message, t) {
  const w = Math.min(640, W * 0.62);
  const x = W / 2 - w / 2;
  const y = H - 30;
  panel(ctx, x, y, w, 24, 8);
  const blink = (t % 1.4) < 0.9;
  ctx.fillStyle = blink ? GREEN : 'rgba(95,224,140,0.35)';
  ctx.beginPath();
  ctx.arc(x + 16, y + 12, 4.4, 0, TAU);
  ctx.fill();
  label(ctx, message, x + 30, y + 16.5, 12.5, INK);
}

export function drawWarnings(ctx, W, state, t) {
  const warnings = [];
  if (state.stall) warnings.push(['STALL — NOSE DOWN, ADD POWER', RED]);
  if (state.terrainWarn) warnings.push(['TERRAIN — PULL UP', RED]);
  if (state.fuel < 18) warnings.push(['LOW FUEL — LAND SOON', GOLD]);
  if (state.gForce > 4.2) warnings.push(['OVER-G — EASE THE STICK', GOLD]);
  warnings.forEach((warning, i) => {
    if ((t * 2 + i * 0.3) % 1 > 0.72 && warning[1] === RED) return;
    const w = 380;
    const x = W / 2 - w / 2;
    const y = 118 + i * 40;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 34, 9);
    ctx.fillStyle = warning[1] === RED ? 'rgba(150,32,24,0.88)' : 'rgba(128,88,16,0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    label(ctx, `⚠ ${warning[0]}`, W / 2, y + 22, 14, '#ffffff', 'center', 800);
  });
}

export function drawGateFlash(ctx, W, H, flash) {
  if (!flash || flash.age > 1.25) return;
  const t = flash.age / 1.25;
  const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  const scale = 1 + (1 - t) * 0.12;
  ctx.translate(W / 2, H * 0.30);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.fillStyle = flash.good ? GREEN : RED;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 14;
  ctx.fillText(flash.text, 0, 0);
  ctx.shadowBlur = 0;
  if (flash.sub) {
    ctx.fillStyle = INK;
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText(flash.sub, 0, 32);
  }
  ctx.restore();
}

export function drawHud(ctx, W, H, state, course, gates, target, t) {
  drawMissionCard(ctx, state, course);
  drawWeatherCard(ctx, W, state, course);
  drawCompass(ctx, W, state.headingDeg);
  drawTapes(ctx, W, H, state);
  drawHorizon(ctx, 86, H - 118, 58, state.roll, state.pitch);
  label(ctx, 'ATTITUDE', 86, H - 42, 10, DIM, 'center');
  if (state.camera !== 'cockpit') drawEngineCluster(ctx, W, H, state);
  drawMinimap(ctx, W, H, state, gates, course);
  drawFlightPathMarker(ctx, W, H, state);
  drawTargetMarker(ctx, W, H, target, t);
  drawWarnings(ctx, W, state, t);
  drawRadioTicker(ctx, W, H, state.radio, t);
  drawGateFlash(ctx, W, H, state.flash);
  void lerp;
}
