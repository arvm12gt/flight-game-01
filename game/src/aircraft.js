// Aircraft rendering for Emberwing Ring Run.
// The player aircraft is drawn from a chase camera behind and slightly above
// the left wing: tapered fuselage, glass canopy, striped wing, tail feathers,
// propeller blur, exhaust puffs, navigation lights and a landing-light cone.
// Wingmen reuse a smaller silhouette so formation flight reads at a glance.

import { clamp, TAU } from './rng.js';

function roundedPanel(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawPlayerAircraft(ctx, cx, cy, scale, roll, pitch, t, opts = {}) {
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(roll * 0.82);
  ctx.translate(0, pitch * -26 * s);

  // Landing-light cone reaching forward-down from the nose.
  if (opts.landingLight) {
    const cone = ctx.createLinearGradient(0, -70 * s, 0, -330 * s);
    cone.addColorStop(0, 'rgba(255,240,190,0.30)');
    cone.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(-7 * s, -72 * s);
    ctx.lineTo(-120 * s, -340 * s);
    ctx.lineTo(120 * s, -340 * s);
    ctx.lineTo(7 * s, -72 * s);
    ctx.closePath();
    ctx.fill();
  }

  // Exhaust puffs trailing from both cowling stacks.
  for (let i = 0; i < 7; i++) {
    const age = ((t * 1.7 + i / 7) % 1);
    const px = (i % 2 === 0 ? -17 : 17) * s + Math.sin(t * 3 + i) * 4 * s;
    const py = (-38 + age * 96) * s;
    const r = (5 + age * 17) * s;
    ctx.fillStyle = `rgba(235,238,242,${0.20 * (1 - age)})`;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.62, 0, 0, TAU);
    ctx.fill();
  }

  // Main wing, drawn first so the fuselage sits over its centre section.
  const wingGrad = ctx.createLinearGradient(-215 * s, 0, 215 * s, 0);
  wingGrad.addColorStop(0, '#b8432f');
  wingGrad.addColorStop(0.32, '#e8e2d4');
  wingGrad.addColorStop(0.5, '#f6f0df');
  wingGrad.addColorStop(0.68, '#e8e2d4');
  wingGrad.addColorStop(1, '#b8432f');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-218 * s, 34 * s);
  ctx.lineTo(-58 * s, -6 * s);
  ctx.lineTo(58 * s, -6 * s);
  ctx.lineTo(218 * s, 34 * s);
  ctx.lineTo(206 * s, 58 * s);
  ctx.lineTo(52 * s, 30 * s);
  ctx.lineTo(-52 * s, 30 * s);
  ctx.lineTo(-206 * s, 58 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,34,0.55)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  // Wing stripes, aileron hinge lines and registration letters.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(184,67,47,0.9)';
  ctx.fillRect(-218 * s, 40 * s, 66 * s, 22 * s);
  ctx.fillRect(152 * s, 40 * s, 66 * s, 22 * s);
  ctx.fillStyle = 'rgba(38,64,96,0.85)';
  ctx.fillRect(-150 * s, 44 * s, 10 * s, 18 * s);
  ctx.fillRect(140 * s, 44 * s, 10 * s, 18 * s);
  ctx.strokeStyle = 'rgba(70,60,52,0.45)';
  ctx.lineWidth = 1.2 * s;
  for (const fx of [-180, -120, -70, 70, 120, 180]) {
    ctx.beginPath();
    ctx.moveTo(fx * s, 6 * s);
    ctx.lineTo((fx + (fx < 0 ? 8 : -8)) * s, 56 * s);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(38,52,74,0.92)';
  ctx.font = `700 ${19 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('FG-01', -112 * s, 38 * s);
  ctx.fillText('EMBER', 112 * s, 38 * s);

  // Horizontal stabiliser and elevators.
  ctx.fillStyle = '#d9d0bc';
  ctx.beginPath();
  ctx.moveTo(-88 * s, 118 * s);
  ctx.lineTo(-16 * s, 96 * s);
  ctx.lineTo(16 * s, 96 * s);
  ctx.lineTo(88 * s, 118 * s);
  ctx.lineTo(80 * s, 134 * s);
  ctx.lineTo(-80 * s, 134 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,34,0.5)';
  ctx.stroke();
  ctx.fillStyle = '#b8432f';
  ctx.fillRect(-88 * s, 118 * s, 26 * s, 14 * s);
  ctx.fillRect(62 * s, 118 * s, 26 * s, 14 * s);

  // Fuselage: a long tapered body from spinner to tail post.
  const bodyGrad = ctx.createLinearGradient(-34 * s, 0, 34 * s, 0);
  bodyGrad.addColorStop(0, '#c9bda2');
  bodyGrad.addColorStop(0.28, '#f4ecd9');
  bodyGrad.addColorStop(0.52, '#fffaf0');
  bodyGrad.addColorStop(0.78, '#e2d6bd');
  bodyGrad.addColorStop(1, '#b3a284');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -118 * s);
  ctx.bezierCurveTo(24 * s, -104 * s, 34 * s, -62 * s, 33 * s, -14 * s);
  ctx.bezierCurveTo(32 * s, 44 * s, 20 * s, 96 * s, 8 * s, 128 * s);
  ctx.lineTo(-8 * s, 128 * s);
  ctx.bezierCurveTo(-20 * s, 96 * s, -32 * s, 44 * s, -33 * s, -14 * s);
  ctx.bezierCurveTo(-34 * s, -62 * s, -24 * s, -104 * s, 0, -118 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,54,40,0.55)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();

  // Cheatline stripe and panel seams down the spine.
  ctx.strokeStyle = 'rgba(184,67,47,0.95)';
  ctx.lineWidth = 5 * s;
  ctx.beginPath();
  ctx.moveTo(-30 * s, -34 * s);
  ctx.bezierCurveTo(-28 * s, 30 * s, -16 * s, 86 * s, -7 * s, 122 * s);
  ctx.moveTo(30 * s, -34 * s);
  ctx.bezierCurveTo(28 * s, 30 * s, 16 * s, 86 * s, 7 * s, 122 * s);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,76,60,0.4)';
  ctx.lineWidth = 1.1 * s;
  for (const fy of [-58, -18, 26, 66, 98]) {
    ctx.beginPath();
    ctx.ellipse(0, fy * s, (30 - Math.abs(fy) * 0.12) * s, 5 * s, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Vertical fin with a flame roundel.
  ctx.fillStyle = '#b8432f';
  ctx.beginPath();
  ctx.moveTo(-4 * s, 66 * s);
  ctx.lineTo(2 * s, 8 * s);
  ctx.quadraticCurveTo(16 * s, 34 * s, 13 * s, 92 * s);
  ctx.lineTo(4 * s, 126 * s);
  ctx.lineTo(-6 * s, 126 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6f0df';
  ctx.beginPath();
  ctx.ellipse(4 * s, 58 * s, 6.5 * s, 15 * s, 0.12, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8873a';
  ctx.beginPath();
  ctx.ellipse(4 * s, 63 * s, 3.6 * s, 9 * s, 0.12, 0, TAU);
  ctx.fill();

  // Glass canopy with a sky reflection and a visible pilot helmet.
  const glass = ctx.createLinearGradient(-20 * s, -66 * s, 22 * s, 6 * s);
  glass.addColorStop(0, '#bfe6f2');
  glass.addColorStop(0.45, '#4d7fa6');
  glass.addColorStop(1, '#22364e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -74 * s);
  ctx.bezierCurveTo(19 * s, -66 * s, 23 * s, -34 * s, 18 * s, -2 * s);
  ctx.bezierCurveTo(14 * s, 16 * s, -14 * s, 16 * s, -18 * s, -2 * s);
  ctx.bezierCurveTo(-23 * s, -34 * s, -19 * s, -66 * s, 0, -74 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,246,250,0.75)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-8 * s, -44 * s, 5 * s, 17 * s, 0.35, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.ellipse(1 * s, -22 * s, 8 * s, 9.5 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#b8432f';
  ctx.fillRect(-7 * s, -27 * s, 16 * s, 3.4 * s);
  // Canopy frame bars.
  ctx.strokeStyle = 'rgba(34,44,58,0.85)';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.moveTo(-19 * s, -30 * s);
  ctx.quadraticCurveTo(0, -22 * s, 19 * s, -30 * s);
  ctx.moveTo(0, -74 * s);
  ctx.lineTo(0, -30 * s);
  ctx.stroke();

  // Cowling intakes and spinner.
  ctx.fillStyle = '#2c3440';
  ctx.beginPath();
  ctx.ellipse(-15 * s, -88 * s, 8 * s, 12 * s, 0.2, 0, TAU);
  ctx.ellipse(15 * s, -88 * s, 8 * s, 12 * s, -0.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8873a';
  ctx.beginPath();
  ctx.ellipse(0, -112 * s, 10 * s, 15 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.ellipse(-3.5 * s, -118 * s, 3 * s, 6 * s, 0.3, 0, TAU);
  ctx.fill();

  // Propeller blur disc with two ghost blades at the current angle.
  const propAngle = t * 46;
  ctx.strokeStyle = 'rgba(40,44,52,0.30)';
  ctx.lineWidth = 7 * s;
  ctx.beginPath();
  ctx.ellipse(0, -112 * s, 104 * s, 15 * s, 0, 0, TAU);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40,44,52,0.55)';
  ctx.lineWidth = 5 * s;
  for (const off of [0, Math.PI]) {
    const a = propAngle + off;
    ctx.beginPath();
    ctx.moveTo(0, -112 * s);
    ctx.lineTo(Math.cos(a) * 102 * s, -112 * s + Math.sin(a) * 14.5 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2c94c';
  for (const off of [0, Math.PI]) {
    const a = propAngle + off;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 97 * s, -112 * s + Math.sin(a) * 13.8 * s, 6 * s, 2.6 * s, 0, 0, TAU);
    ctx.fill();
  }

  // Navigation lights: red left, green right, white strobe on the tail.
  const blink = (t % 1.1) < 0.09;
  const nav = (x, y, color, on) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 26 * s);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.globalAlpha = on ? 0.95 : 0.35;
    ctx.beginPath();
    ctx.arc(x, y, 26 * s, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x, y, 3.2 * s, 0, TAU);
    ctx.fill();
  };
  nav(-212 * s, 44 * s, 'rgba(255,60,50,0.9)', true);
  nav(212 * s, 44 * s, 'rgba(60,255,140,0.9)', true);
  nav(0, 130 * s, 'rgba(255,255,255,0.95)', blink);

  // Fixed gear legs and wheel spats, visible in the chase view.
  ctx.strokeStyle = 'rgba(52,56,64,0.9)';
  ctx.lineWidth = 4.5 * s;
  ctx.beginPath();
  ctx.moveTo(-44 * s, 34 * s);
  ctx.lineTo(-56 * s, 66 * s);
  ctx.moveTo(44 * s, 34 * s);
  ctx.lineTo(56 * s, 66 * s);
  ctx.stroke();
  ctx.fillStyle = '#39424e';
  for (const gx of [-56, 56]) {
    ctx.beginPath();
    ctx.ellipse(gx * s, 72 * s, 9 * s, 13 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.ellipse(gx * s, 72 * s, 3.6 * s, 5.4 * s, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#39424e';
  }

  ctx.restore();
}

export function drawWingman(ctx, cx, cy, scale, roll, t, tint) {
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 1.6 + cx) * 3 * s);
  ctx.rotate(roll * 0.8);
  // Wing
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(-96 * s, 16 * s);
  ctx.lineTo(-24 * s, -4 * s);
  ctx.lineTo(24 * s, -4 * s);
  ctx.lineTo(96 * s, 16 * s);
  ctx.lineTo(90 * s, 27 * s);
  ctx.lineTo(-90 * s, 27 * s);
  ctx.closePath();
  ctx.fill();
  // Fuselage
  const g = ctx.createLinearGradient(-14 * s, 0, 14 * s, 0);
  g.addColorStop(0, '#a99c82');
  g.addColorStop(0.5, '#f2ead8');
  g.addColorStop(1, '#a99c82');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -54 * s);
  ctx.bezierCurveTo(13 * s, -40 * s, 15 * s, 6 * s, 5 * s, 56 * s);
  ctx.lineTo(-5 * s, 56 * s);
  ctx.bezierCurveTo(-15 * s, 6 * s, -13 * s, -40 * s, 0, -54 * s);
  ctx.closePath();
  ctx.fill();
  // Canopy + fin + tailplane
  ctx.fillStyle = '#33506e';
  ctx.beginPath();
  ctx.ellipse(0, -14 * s, 8.5 * s, 17 * s, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(-2 * s, 26 * s);
  ctx.lineTo(1 * s, 2 * s);
  ctx.lineTo(6 * s, 44 * s);
  ctx.lineTo(-3 * s, 56 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-38 * s, 46 * s, 76 * s, 8 * s);
  // Prop blur + nav light
  ctx.strokeStyle = 'rgba(40,44,52,0.35)';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.ellipse(0, -52 * s, 46 * s, 7 * s, 0, 0, TAU);
  ctx.stroke();
  const blink = ((t + cx * 0.01) % 1.3) < 0.1;
  ctx.fillStyle = blink ? '#ffffff' : 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(0, 57 * s, 2.6 * s, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export function drawCockpit(ctx, W, H, state, t) {
  // Windshield frame pillars.
  ctx.fillStyle = '#1d232c';
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, H * 0.30);
  ctx.lineTo(W * 0.16, H * 0.62);
  ctx.lineTo(W * 0.20, H);
  ctx.closePath();
  ctx.moveTo(W, H);
  ctx.lineTo(W, H * 0.30);
  ctx.lineTo(W * 0.84, H * 0.62);
  ctx.lineTo(W * 0.80, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(W * 0.485, 0, W * 0.03, H * 0.16);

  // Glareshield and instrument panel.
  const panelY = H * 0.70;
  const panelGrad = ctx.createLinearGradient(0, panelY, 0, H);
  panelGrad.addColorStop(0, '#39424e');
  panelGrad.addColorStop(0.12, '#232a33');
  panelGrad.addColorStop(1, '#141920');
  ctx.fillStyle = panelGrad;
  ctx.beginPath();
  ctx.moveTo(W * 0.10, H);
  ctx.lineTo(W * 0.16, panelY + 14);
  ctx.quadraticCurveTo(W * 0.5, panelY - 26, W * 0.84, panelY + 14);
  ctx.lineTo(W * 0.90, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,190,120,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Six-pack of lit round gauges.
  const gauges = [
    ['ASI', `${Math.round(state.speedKt)}`, 'kt', state.speedKt / 220],
    ['ATT', `${Math.round(state.pitch * 57)}°`, 'pitch', 0.5 + state.pitch * 1.4],
    ['ALT', `${Math.round(state.altFt)}`, 'ft', (state.altFt % 1000) / 1000],
    ['HDG', `${String(Math.round(state.headingDeg) % 360).padStart(3, '0')}°`, '', (state.headingDeg % 360) / 360],
    ['RPM', `${Math.round(900 + state.throttle * 1500)}`, '', state.throttle],
    ['FUEL', `${Math.round(state.fuel)}%`, '', state.fuel / 100],
  ];
  const gw = W * 0.085;
  gauges.forEach((g, i) => {
    const gx = W * 0.235 + i * W * 0.106;
    const gy = panelY + H * 0.085;
    ctx.fillStyle = '#0c1016';
    ctx.beginPath();
    ctx.arc(gx, gy, gw * 0.52, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,196,110,0.85)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // Tick ring
    ctx.strokeStyle = 'rgba(230,238,246,0.75)';
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * TAU - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * gw * 0.42, gy + Math.sin(a) * gw * 0.42);
      ctx.lineTo(gx + Math.cos(a) * gw * 0.48, gy + Math.sin(a) * gw * 0.48);
      ctx.stroke();
    }
    // Needle
    const na = -Math.PI * 0.75 + clamp(g[3], 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffb454';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * gw * 0.40, gy + Math.sin(na) * gw * 0.40);
    ctx.stroke();
    ctx.fillStyle = '#e8eef4';
    ctx.beginPath();
    ctx.arc(gx, gy, 4, 0, TAU);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd9a0';
    ctx.font = `700 ${Math.max(11, W * 0.011)}px system-ui, sans-serif`;
    ctx.fillText(g[0], gx, gy - gw * 0.20);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.max(13, W * 0.014)}px ui-monospace, monospace`;
    ctx.fillText(g[1], gx, gy + gw * 0.34);
    if (g[2]) {
      ctx.fillStyle = 'rgba(220,230,240,0.8)';
      ctx.font = `${Math.max(10, W * 0.009)}px system-ui, sans-serif`;
      ctx.fillText(g[2], gx, gy + gw * 0.52);
    }
  });

  // Warning annunciators row.
  const lamps = [
    ['STALL', state.stall], ['GEAR', true], ['FLAP', state.flaps],
    ['PITOT', true], ['FUEL LO', state.fuel < 25], ['TERRAIN', state.terrainWarn],
  ];
  lamps.forEach((lamp, i) => {
    const lx = W * 0.30 + i * W * 0.082;
    const ly = panelY + H * 0.205;
    roundedPanel(ctx, lx - W * 0.034, ly - 13, W * 0.068, 26, 5);
    ctx.fillStyle = lamp[1] ? (lamp[0] === 'STALL' || lamp[0] === 'TERRAIN' ? '#c0392b' : '#8a6d1f') : '#222a33';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = lamp[1] ? '#fff6e0' : 'rgba(200,212,224,0.55)';
    ctx.font = `700 ${Math.max(10, W * 0.0095)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(lamp[0], lx, ly + 4);
  });

  // Control yoke.
  ctx.save();
  ctx.translate(W * 0.5, H * 0.985);
  ctx.rotate(state.roll * 0.7);
  ctx.strokeStyle = '#10141a';
  ctx.lineWidth = W * 0.014;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-W * 0.075, 0);
  ctx.quadraticCurveTo(0, -H * 0.045, W * 0.075, 0);
  ctx.stroke();
  ctx.fillStyle = '#232a33';
  roundedPanel(ctx, -W * 0.030, -H * 0.052, W * 0.060, H * 0.045, 8);
  ctx.fill();
  ctx.fillStyle = '#e8873a';
  ctx.font = `800 ${Math.max(11, W * 0.011)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('EMBER', 0, -H * 0.022);
  ctx.restore();

  // Compass ball on top of the glareshield.
  ctx.fillStyle = '#0c1016';
  ctx.beginPath();
  ctx.arc(W * 0.5, panelY - 8, 26, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,110,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.headingLabel, W * 0.5, panelY - 2);
  void t;
}
