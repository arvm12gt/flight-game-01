// Emberwing Ring Run — submission entrypoint (Node 22, standard library).
//
// The game itself is the static site under game/ (canvas flight game, no
// network, no build step). This program hands it in: it validates the tree,
// copies game/ and screenshots/ into the output directory in sorted order
// so two runs write identical bytes, and writes dossier.json with the
// vendored make.fun library, which is what the judge reads.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SCREENSHOT_MIN = 3;
const SCREENSHOT_MAX = 4;
const SCREENSHOT_MAX_BYTES = 262144; // 256 KiB, the scorer's per-image cap

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function listSorted(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .map((entry) => entry.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

function checkScreenshots(dir: string): string[] {
  if (!existsSync(dir)) fail('screenshots/ is missing (3 or 4 PNG/JPEG renders of the game)');
  const shots = listSorted(dir).filter((name) => !name.startsWith('.'));
  if (shots.length < SCREENSHOT_MIN || shots.length > SCREENSHOT_MAX) {
    fail(`screenshots/ holds ${shots.length} files, expected ${SCREENSHOT_MIN} to ${SCREENSHOT_MAX}`);
  }
  for (const name of shots) {
    if (!/\.(png|jpe?g)$/i.test(name)) fail(`screenshots/${name} is not a PNG or JPEG`);
    const bytes = statSync(join(dir, name)).size;
    if (bytes > SCREENSHOT_MAX_BYTES) {
      fail(`screenshots/${name} is ${bytes} bytes, over the ${SCREENSHOT_MAX_BYTES}-byte cap`);
    }
    if (bytes === 0) fail(`screenshots/${name} is empty`);
  }
  return shots;
}

function checkGame(dir: string): void {
  const index = join(dir, 'index.html');
  if (!existsSync(index)) fail('game/index.html is missing');
  const bytes = statSync(index).size;
  if (bytes > 1024 * 1024) fail(`game/index.html is ${bytes} bytes, over the 1 MiB cap`);
  for (const moduleName of ['main.js', 'world.js', 'hud.js', 'aircraft.js', 'courses.js', 'audio.js', 'rng.js']) {
    if (!existsSync(join(dir, 'src', moduleName))) fail(`game/src/${moduleName} is missing`);
  }
}

const gameDir = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
checkGame(gameDir);
const shots = checkScreenshots(shotsDir);

mkdirSync(outputDir, { recursive: true });
cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
for (const name of shots) {
  cpSync(join(shotsDir, name), join(outputDir, 'screenshots', name));
}

// Caps mirror the scorer: at most 4 screenshots of 256 KiB, game/ within
// 993 entries and 48 MiB, paths within 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: SCREENSHOT_MAX, max_bytes: SCREENSHOT_MAX_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`handed in game/ + ${shots.length} screenshots (${shots.join(', ')}) + dossier.json (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) fail(`buildDossier refused this entry: ${err.message}`);
  throw err;
}
