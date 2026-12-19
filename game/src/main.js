// Emberwing Ring Run — a complete valley flight game.
// Thread the numbered gates down a river valley with two wingmen in
// formation, manage speed, fuel, wind and weather, then land on runway 09.
// Keyboard and mouse (or touch drag) fly the aircraft; C swaps between the
// chase view and a lit cockpit. Four courses change light and weather.

import { clamp, lerp, formatClock, headingLabel } from './rng.js';
import { COURSES, RUNWAY, buildGates, radioForGate, gradeForRun } from './courses.js';
import { makeProjector, drawSky, drawTerrain, drawTreesAndTown, drawClouds, drawRunway, drawGates, drawWeather, drawFilmGrain, terrainHeight } from './world.js';
import { drawPlayerAircraft, drawWingman, drawCockpit } from './aircraft.js';
import { drawHud } from './hud.js';
import { FlightAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new FlightAudio();

let W = 1280;
let H = 720;
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W;
  canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');

const keys = new Set();
let pointer = null;
let courseIndex = 0;
let course = COURSES[0];
let gates = buildGates(course);
let nextGate = 0;

const state = {
  mode: 'menu', // menu | flying | landed | crashed | paused
  x: 0, y: 128, z: 0,
  speedKt: 128, throttle: 0.62, pitch: 0, roll: 0,
  headingDeg: 90, altFt: 0, verticalFpm: 0, gForce: 1,
  fuel: 100, hull: 100, score: 0, cleared: 0, combo: 0,
  elapsed: 0, objective: '', radio: '', flash: null,
  stall: false, terrainWarn: false, flaps: false, boost: false,
  landingLight: true, formationOk: true, landed: false,
  camera: 'chase', shake: 0, warnCooldown: 0, grade: '',
  headingLabel: 'E',
};

function resetRun(index) {
  courseIndex = ((index % COURSES.length) + COURSES.length) % COURSES.length;
  course = COURSES[courseIndex];
  gates = buildGates(course);
  nextGate = 0;
  Object.assign(state, {
    mode: 'menu', x: 0, y: 128, z: 0, speedKt: 128, throttle: 0.62,
    pitch: 0, roll: 0, headingDeg: 90, fuel: 100, hull: 100, score: 0,
    cleared: 0, combo: 0, elapsed: 0, flash: null, stall: false,
    terrainWarn: false, flaps: false, boost: false, landed: false,
    formationOk: true, grade: '', shake: 0,
    objective: `Thread ${course.gates} gates, land runway 09`,
    radio: `Tower: Emberwing, ${course.briefing}`,
  });
  syncDerived();
}

function syncDerived() {
  state.altFt = Math.max(0, state.y * 9.5);
  state.headingLabel = headingLabel(state.headingDeg);
}

function startFlight() {
  if (state.mode === 'landed' || state.mode === 'crashed') resetRun(courseIndex);
  state.mode = 'flying';
  audio.ensureStarted();
  setStatus(`${course.name}. ${course.briefing}`);
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function flash(text, sub, good = true) {
  state.flash = { text, sub, good, age: 0 };
}

// ---- deterministic screenshot scenes -------------------------------------
// ?shot=dawn|storm|dusk|night freezes a rich mid-run moment: gates ahead,
// wingmen in formation, town or runway in frame, every instrument lit.
// These are real renders of the same code path free flight uses.
function applyShotScene(name) {
  const scenes = {
    dawn: { course: 0, z: 678, x: -40, y: 124, speed: 142, throttle: 0.72, roll: -0.30, pitch: 0.05, cleared: 3, score: 1450, combo: 3, elapsed: 47, fuel: 86, camera: 'chase' },
    storm: { course: 1, z: 1078, x: 28, y: 124, speed: 158, throttle: 0.84, roll: 0.38, pitch: -0.04, cleared: 6, score: 2680, combo: 4, elapsed: 83, fuel: 71, camera: 'chase' },
    dusk: { course: 3, z: 1942, x: -8, y: 96, speed: 112, throttle: 0.48, roll: 0.14, pitch: -0.08, cleared: 8, score: 3560, combo: 6, elapsed: 104, fuel: 58, camera: 'chase', flaps: true },
    night: { course: 2, z: 2238, x: 2, y: 66, speed: 104, throttle: 0.44, roll: -0.08, pitch: -0.10, cleared: 11, score: 4180, combo: 8, elapsed: 121, fuel: 49, camera: 'cockpit', flaps: true },
  };
  const scene = scenes[name] || scenes.dawn;
  resetRun(scene.course);
  state.mode = 'flying';
  state.x = scene.x;
  state.y = scene.y;
  state.z = scene.z;
  state.speedKt = scene.speed;
  state.throttle = scene.throttle;
  state.roll = scene.roll;
  state.pitch = scene.pitch;
  state.cleared = scene.cleared;
  state.score = scene.score;
  state.combo = scene.combo;
  state.elapsed = scene.elapsed;
  state.fuel = scene.fuel;
  state.camera = scene.camera;
  state.flaps = Boolean(scene.flaps);
  state.headingDeg = 90 + scene.roll * 34;
  gates.forEach((gate, i) => {
    if (i < scene.cleared) { gate.state = 'cleared'; gate.accuracy = 0.8; }
    else if (i === scene.cleared) gate.state = 'next';
    else gate.state = 'waiting';
  });
  nextGate = scene.cleared;
  const gate = gates[nextGate];
  state.objective = gate ? `Gate ${gate.number} of ${course.gates} — then runway 09` : 'Land on runway 09';
  state.radio = radioForGate(Math.max(1, scene.cleared), course.gates);
  state.verticalFpm = scene.pitch * 2600;
  state.gForce = 1 + Math.abs(scene.roll) * 1.9;
  syncDerived();
}

// ---- input ----------------------------------------------------------------
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  audio.ensureStarted();
  if (key === 'enter' && state.mode !== 'flying') startFlight();
  if (key === 'p' || key === 'escape') {
    if (state.mode === 'flying') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'flying';
  }
  if (key === 'r') { resetRun(courseIndex); startFlight(); }
  if (key === 'c') state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
  if (key === 'f') state.flaps = !state.flaps;
  if (key === 'l') state.landingLight = !state.landingLight;
  if (key === 'm') {
    const muted = audio.toggleMute();
    flash(muted ? 'SOUND OFF' : 'SOUND ON', '', true);
  }
  if (['1', '2', '3', '4'].includes(key)) {
    resetRun(Number(key) - 1);
    startFlight();
  }
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener('pointerdown', (event) => {
  audio.ensureStarted();
  pointer = { x: event.clientX, y: event.clientY };
  if (state.mode !== 'flying' && state.mode !== 'paused') startFlight();
});
canvas.addEventListener('pointermove', (event) => {
  if (pointer) pointer = { x: event.clientX, y: event.clientY };
});
window.addEventListener('pointerup', () => { pointer = null; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.throttle = clamp(state.throttle - Math.sign(event.deltaY) * 0.06, 0, 1);
}, { passive: false });

// ---- simulation ------------------------------------------------------------
function stepPhysics(dt, t) {
  const rollInput = (keys.has('arrowleft') || keys.has('a') ? -1 : 0)
    + (keys.has('arrowright') || keys.has('d') ? 1 : 0);
  const pitchInput = (keys.has('arrowup') || keys.has('w') ? 1 : 0)
    + (keys.has('arrowdown') || keys.has('s') ? -1 : 0);

  let targetRoll = rollInput * 0.85;
  let targetPitch = pitchInput * 0.42;
  if (pointer) {
    targetRoll = clamp((pointer.x / W - 0.5) * 2.1, -0.95, 0.95);
    targetPitch = clamp((0.52 - pointer.y / H) * 1.15, -0.5, 0.5);
  }
  if (keys.has('shift')) state.throttle = clamp(state.throttle + dt * 0.55, 0, 1);
  if (keys.has('control')) state.throttle = clamp(state.throttle - dt * 0.55, 0, 1);
  state.boost = keys.has(' ') && state.fuel > 4;

  const gust = Math.sin(t * 1.7) * Math.sin(t * 0.43 + 2) * course.gust;
  state.roll = lerp(state.roll, targetRoll + gust * 0.10, 1 - Math.exp(-dt * 4.2));
  state.pitch = lerp(state.pitch, targetPitch + gust * 0.03, 1 - Math.exp(-dt * 3.6));

  const flapDrag = state.flaps ? 16 : 0;
  const targetSpeed = 58 + state.throttle * 128 + (state.boost ? 34 : 0) - state.pitch * 66 - flapDrag;
  state.speedKt = lerp(state.speedKt, clamp(targetSpeed, 44, 224), 1 - Math.exp(-dt * 0.85));
  state.stall = state.speedKt < (state.flaps ? 62 : 74);
  if (state.stall) state.pitch = lerp(state.pitch, -0.34, dt * 1.4);

  const prevZ = state.z;
  const forward = state.speedKt * 0.62;
  state.z += forward * dt;
  state.x += (state.roll * state.speedKt * 0.34 + Math.sin(t * 0.9) * course.windKt * 0.22) * dt;
  const climb = state.pitch * state.speedKt * 0.30 - (state.stall ? 13 : 0);
  state.y += climb * dt;
  state.verticalFpm = lerp(state.verticalFpm, climb * 118, dt * 3);
  state.headingDeg = 90 + state.roll * 42 + Math.sin(state.z * 0.001) * 3;
  state.gForce = lerp(state.gForce, 1 + Math.abs(state.roll) * 2.6 + Math.max(0, state.pitch) * 2.2, dt * 4);
  state.x = clamp(state.x, -330, 330);
  state.y = clamp(state.y, 4, 330);
  state.elapsed += dt;
  state.fuel = clamp(state.fuel - dt * (0.30 + state.throttle * 0.55 + (state.boost ? 0.9 : 0)), 0, 100);
  if (state.fuel <= 0) state.throttle = Math.max(0, state.throttle - dt * 0.2);
  state.shake = course.phase === 'storm' ? 0.6 + Math.abs(gust) * 1.6 : Math.abs(gust) * 0.5;
  state.formationOk = Math.abs(state.roll) < 0.78;

  // Gate crossings.
  const gate = gates[nextGate];
  if (gate && prevZ < gate.z && state.z >= gate.z) {
    const dx = state.x - gate.x;
    const dy = state.y - gate.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= gate.radius) {
      gate.state = 'cleared';
      gate.accuracy = 1 - dist / gate.radius;
      state.cleared += 1;
      state.combo += 1;
      const points = Math.round(240 + gate.accuracy * 260 + state.combo * 25);
      state.score += points;
      flash(`GATE ${gate.number} CLEAR`, `+${points} · ${gate.accuracy > 0.72 ? 'dead centre' : 'through the ring'} · combo ×${state.combo}`);
      audio.gateCleared(state.combo);
      state.radio = radioForGate(gate.number + 1, course.gates);
    } else {
      gate.state = 'missed';
      state.combo = 0;
      state.hull = clamp(state.hull - 4, 0, 100);
      flash(`GATE ${gate.number} MISSED`, 'combo lost — next ring is lit gold', false);
      audio.gateMissed();
      state.radio = 'Tower: that gate is behind you, take the next one.';
    }
    nextGate += 1;
    if (gates[nextGate]) {
      gates[nextGate].state = 'next';
      state.objective = `Gate ${gates[nextGate].number} of ${course.gates} — then runway 09`;
    } else {
      state.objective = 'All gates done — land on runway 09';
      state.radio = 'Tower: cleared to land runway 09, report final.';
    }
  }

  // Terrain and landing.
  const ground = terrainHeight(state.x, state.z);
  state.terrainWarn = state.y - ground < 30 && state.z < RUNWAY.thresholdZ - 60;
  const overRunway = state.z >= RUNWAY.thresholdZ && state.z <= RUNWAY.endZ && Math.abs(state.x) <= RUNWAY.halfWidth + 8;
  if (overRunway && state.y <= 9) {
    const smooth = state.speedKt < 132 && Math.abs(state.x) < 16 && state.verticalFpm > -950;
    state.landed = true;
    state.mode = 'landed';
    const landingPoints = smooth ? 900 : 480;
    const timeBonus = Math.max(0, Math.round((course.parSeconds - state.elapsed) * 6));
    state.score += landingPoints + timeBonus;
    state.grade = gradeForRun(state.score, state.cleared, course.gates, true);
    flash(smooth ? 'GREASED IT' : 'DOWN SAFE', `landing +${landingPoints} · time bonus +${timeBonus} · grade ${state.grade}`);
    audio.touchdown(smooth);
    setStatus(`Landed. Score ${state.score}, grade ${state.grade}. Press Enter to fly again.`);
  } else if (state.y <= ground + 4 && state.z > 120) {
    state.mode = 'crashed';
    state.hull = Math.max(0, state.hull - 55);
    state.grade = gradeForRun(state.score, state.cleared, course.gates, false);
    flash('HARD ARRIVAL', `the valley wins this one · grade ${state.grade}`, false);
    audio.touchdown(false);
    setStatus(`Crashed. Score ${state.score}. Press Enter to retry.`);
  } else if (state.z > RUNWAY.endZ + 260) {
    state.mode = 'crashed';
    state.grade = gradeForRun(state.score, state.cleared, course.gates, false);
    flash('OVERSHOT THE FIELD', 'runway 09 is behind you · grade ' + state.grade, false);
    setStatus('Overshot the runway. Press Enter to retry.');
  }

  state.warnCooldown -= dt;
  if ((state.stall || state.terrainWarn) && state.warnCooldown <= 0) {
    audio.warning();
    state.warnCooldown = 1.15;
  }
  syncDerived();
}

// ---- overlays ---------------------------------------------------------------
function drawMenuOverlay(t) {
  const w = Math.min(680, W * 0.86);
  const h = 330;
  const x = W / 2 - w / 2;
  const y = H * 0.16;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = 'rgba(8,16,26,0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,180,84,0.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb454';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('EMBERWING RING RUN', W / 2, y + 62);
  ctx.fillStyle = '#eaf4fb';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(`Thread ${course.gates} numbered gates down the valley, keep 2 wingmen`, W / 2, y + 98);
  ctx.fillText('in formation, beat the weather, land on runway 09.', W / 2, y + 124);
  ctx.font = '500 15.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(205,226,240,0.92)';
  const lines = [
    'Arrows / WASD or mouse — pitch and roll      Shift / Ctrl or wheel — throttle',
    'Space — boost      F — flaps      C — cockpit / chase      L — landing light',
    '1–4 — course (dawn · storm · night · dusk)      P — pause      M — sound',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, y + 162 + i * 27));
  const pulse = 0.75 + Math.sin(t * 3.4) * 0.25;
  ctx.fillStyle = `rgba(255,180,84,${pulse})`;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO FLY', W / 2, y + h - 34);
}

function drawEndOverlay() {
  const w = Math.min(560, W * 0.84);
  const h = 252;
  const x = W / 2 - w / 2;
  const y = H * 0.22;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fillStyle = 'rgba(8,16,26,0.82)';
  ctx.fill();
  ctx.strokeStyle = state.landed ? 'rgba(95,224,140,0.7)' : 'rgba(255,106,94,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = state.landed ? '#5fe08c' : '#ff6a5e';
  ctx.font = '900 38px system-ui, sans-serif';
  ctx.fillText(state.landed ? 'RUN COMPLETE' : 'RUN OVER', W / 2, y + 56);
  ctx.fillStyle = '#eaf4fb';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`Gates ${state.cleared}/${course.gates} · Time ${formatClock(state.elapsed)} · Fuel ${Math.round(state.fuel)}%`, W / 2, y + 100);
  ctx.font = '900 34px ui-monospace, monospace';
  ctx.fillStyle = '#ffb454';
  ctx.fillText(`${state.score} PTS · GRADE ${state.grade}`, W / 2, y + 148);
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(205,226,240,0.92)';
  ctx.fillText('Enter — fly it again      1–4 — change course', W / 2, y + 196);
}

// ---- frame ------------------------------------------------------------------
let lastTime = performance.now();
let clock = 0;

function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0, 0.05);
  lastTime = now;
  if (!shotMode) clock += dt;
  const t = shotMode ? 12.35 : clock;

  if (state.mode === 'flying' && !shotMode) stepPhysics(dt, t);
  if (state.flash && !shotMode) state.flash.age += dt;
  audio.update(state.throttle, state.speedKt, state.mode === 'flying');

  const shakeX = state.mode === 'flying' && !shotMode ? (Math.random() - 0.5) * state.shake * 2.2 : 0;
  const shakeY = state.mode === 'flying' && !shotMode ? (Math.random() - 0.5) * state.shake * 1.8 : 0;
  const cam = {
    x: state.x * 0.58 + shakeX * 0.2,
    y: state.y + 7 + shakeY * 0.2,
    z: state.z - 30,
    pitch: state.pitch,
    roll: state.roll,
  };
  const project = makeProjector(W, H, cam);

  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, W, H, course, cam, t);
  drawClouds(ctx, W, H, course, cam, project, t);
  drawTerrain(ctx, W, H, course, cam, project, t);
  drawRunway(ctx, W, H, course, cam, project, t);
  drawTreesAndTown(ctx, W, H, course, cam, project, t);
  drawGates(ctx, W, H, course, cam, project, gates, t, nextGate);

  // Wingmen hold station off both wings, ahead of the player.
  for (const side of [-1, 1]) {
    const wx = state.x + side * 41;
    const wy = state.y + 5 + Math.sin(t * 1.5 + side) * 1.6;
    const wz = state.z + 98;
    const pt = project(wx, wy, wz);
    if (pt) {
      drawWingman(ctx, pt.x, pt.y, clamp(pt.scale * 0.085, 0.30, 0.62), state.roll, t + side * 0.7,
        side < 0 ? '#38618c' : '#3f7d5a');
    }
  }

  if (state.camera === 'chase') {
    const planeScale = clamp(H / 720, 0.62, 1.25) * 0.94;
    drawPlayerAircraft(ctx, W / 2, H * 0.665, planeScale, state.roll, state.pitch, t,
      { landingLight: state.landingLight });
  } else {
    drawCockpit(ctx, W, H, state, t);
  }

  drawWeather(ctx, W, H, course, cam, t, state.speedKt);
  ctx.restore();

  // Vignette for depth.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(4,8,14,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // Next-gate target marker data.
  let target = null;
  const gate = gates[nextGate];
  if (gate && state.mode !== 'menu') {
    const pt = project(gate.x, gate.y, gate.z);
    if (pt) {
      target = {
        x: pt.x, y: pt.y,
        label: `GATE ${gate.number}`,
        distance: Math.max(0, Math.round(gate.z - state.z)),
      };
    }
  } else if (!gate && state.mode === 'flying') {
    const pt = project(0, 4, RUNWAY.thresholdZ + 80);
    if (pt) {
      target = {
        x: pt.x, y: pt.y, label: 'RWY 09',
        distance: Math.max(0, Math.round(RUNWAY.thresholdZ - state.z)),
      };
    }
  }

  drawHud(ctx, W, H, state, course, gates, target, t);
  drawFilmGrain(ctx, W, H, shotMode ? 7 : Math.floor(t * 24) % 40);

  if (state.mode === 'menu') drawMenuOverlay(t);
  if (state.mode === 'landed' || state.mode === 'crashed') drawEndOverlay();
  if (state.mode === 'paused') {
    ctx.fillStyle = 'rgba(6,10,16,0.45)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#eaf4fb';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — P TO RESUME', W / 2, H / 2);
  }

  requestAnimationFrame(frame);
}

if (shotMode) applyShotScene(shotMode);
else resetRun(0);
requestAnimationFrame(frame);
