// Course definitions for Emberwing Ring Run.
// A course is one valley run: thread every numbered gate in order, keep the
// two wingmen in formation, then put the aircraft down on the lit runway.
// Three courses share the valley but change light, weather and gate line.

export const COURSES = [
  {
    id: 'dawn-valley',
    name: 'Dawn Valley Run',
    phase: 'dawn',
    gates: 12,
    parSeconds: 150,
    windKt: 8,
    windFrom: 240,
    gust: 0.25,
    tempC: 14,
    visibilityKm: 18,
    stormCells: 0,
    briefing: 'First light over the river. Twelve gates, then runway 09.',
    palette: {
      skyTop: [38, 62, 118], skyMid: [238, 138, 92], skyLow: [255, 205, 140],
      fog: [246, 184, 138], sun: [255, 214, 150], cloud: [255, 226, 205],
      cloudShade: [196, 132, 128], water: [26, 92, 148], waterGlint: [255, 190, 130],
      fieldA: [96, 150, 72], fieldB: [172, 168, 84], fieldC: [72, 128, 66],
      forest: [44, 92, 58], rock: [122, 104, 96], snow: [250, 240, 232],
      sand: [226, 196, 146], town: [214, 178, 150], roof: [150, 84, 70],
      ambient: 1.0,
    },
  },
  {
    id: 'storm-coast',
    name: 'Storm Coast Run',
    phase: 'storm',
    gates: 14,
    parSeconds: 165,
    windKt: 24,
    windFrom: 285,
    gust: 1.0,
    tempC: 11,
    visibilityKm: 7,
    stormCells: 3,
    briefing: 'Three storm cells sit on the coast. Fourteen gates in the rain.',
    palette: {
      skyTop: [30, 42, 66], skyMid: [84, 104, 128], skyLow: [150, 164, 170],
      fog: [138, 154, 160], sun: [220, 226, 230], cloud: [168, 178, 188],
      cloudShade: [74, 88, 106], water: [34, 84, 110], waterGlint: [190, 210, 220],
      fieldA: [70, 118, 62], fieldB: [128, 132, 70], fieldC: [54, 102, 58],
      forest: [34, 74, 50], rock: [96, 92, 94], snow: [226, 232, 238],
      sand: [188, 172, 138], town: [182, 160, 140], roof: [116, 72, 64],
      ambient: 0.82,
    },
  },
  {
    id: 'night-town',
    name: 'Night Town Run',
    phase: 'night',
    gates: 12,
    parSeconds: 150,
    windKt: 6,
    windFrom: 90,
    gust: 0.15,
    tempC: 9,
    visibilityKm: 22,
    stormCells: 0,
    briefing: 'Town lights below, moon up. Twelve gates to a night landing.',
    palette: {
      skyTop: [8, 14, 38], skyMid: [24, 38, 78], skyLow: [64, 74, 112],
      fog: [44, 56, 92], sun: [238, 242, 255], cloud: [92, 104, 140],
      cloudShade: [40, 50, 84], water: [18, 44, 78], waterGlint: [200, 220, 255],
      fieldA: [36, 72, 44], fieldB: [62, 84, 44], fieldC: [28, 62, 40],
      forest: [20, 48, 34], rock: [58, 58, 74], snow: [210, 220, 240],
      sand: [110, 100, 84], town: [96, 84, 78], roof: [66, 46, 48],
      ambient: 0.62,
    },
  },
  {
    id: 'dusk-approach',
    name: 'Dusk Approach',
    phase: 'dusk',
    gates: 10,
    parSeconds: 130,
    windKt: 11,
    windFrom: 200,
    gust: 0.4,
    tempC: 17,
    visibilityKm: 15,
    stormCells: 1,
    briefing: 'Golden hour final. Ten gates, PAPI lights on runway 09.',
    palette: {
      skyTop: [52, 48, 104], skyMid: [214, 102, 92], skyLow: [255, 178, 104],
      fog: [232, 150, 118], sun: [255, 196, 120], cloud: [255, 196, 168],
      cloudShade: [150, 92, 110], water: [52, 96, 140], waterGlint: [255, 176, 110],
      fieldA: [84, 132, 64], fieldB: [158, 146, 74], fieldC: [62, 112, 58],
      forest: [38, 80, 52], rock: [110, 88, 88], snow: [246, 226, 216],
      sand: [216, 182, 132], town: [200, 162, 136], roof: [138, 76, 66],
      ambient: 0.94,
    },
  },
];

export const RUNWAY = {
  thresholdZ: 2680,
  endZ: 3160,
  halfWidth: 26,
  heading: 90,
  designator: '09',
};

export function buildGates(course) {
  const gates = [];
  const count = course.gates;
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1);
    const z = 340 + i * ((RUNWAY.thresholdZ - 560) / Math.max(1, count - 1));
    // A readable S-line down the valley: swing wide early, settle onto the
    // runway centreline for the last three gates so the approach flows.
    const swing = Math.sin(i * 1.15 + 0.4) * 118 * (1 - t * 0.72);
    const settle = t > 0.72 ? (t - 0.72) / 0.28 : 0;
    const x = swing * (1 - settle);
    const y = 118 + Math.sin(i * 0.9 + 1.2) * 44 - settle * 58;
    gates.push({
      index: i,
      number: i + 1,
      x: Math.round(x),
      y: Math.round(Math.max(46, y)),
      z: Math.round(z),
      radius: 30 - Math.round(t * 5),
      state: 'waiting', // waiting | next | cleared | missed
      accuracy: 0,
    });
  }
  if (gates.length) gates[0].state = 'next';
  return gates;
}

export const RADIO_LINES = [
  'Tower: Emberwing, wind steady, runway 09 in use.',
  'Wingman Two: holding your left wing, looking good.',
  'Tower: next gate is lit gold, mind the ridge line.',
  'Wingman Three: holding formation, runway lights in sight.',
  'Tower: town lights below, keep the river on your left.',
  'Wingman Two: nice line, gate coming up fast.',
  'Tower: PAPI lights are on, four whites is too high.',
  'Tower: cleared to land runway 09, report final.',
];

export function radioForGate(gateNumber, total) {
  if (gateNumber >= total) return RADIO_LINES[7];
  return RADIO_LINES[(gateNumber - 1) % (RADIO_LINES.length - 1)];
}

export function gradeForRun(score, cleared, total, landed) {
  if (!landed) return cleared >= total * 0.8 ? 'B' : cleared >= total * 0.5 ? 'C' : 'D';
  if (cleared === total && score >= 4200) return 'S';
  if (cleared >= total - 1 && score >= 3400) return 'A';
  if (cleared >= total * 0.75) return 'B';
  return 'C';
}
