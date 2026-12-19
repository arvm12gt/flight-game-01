# flight-game-01

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/arvm12gt/flight-game-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/arvm12gt/flight-game-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

**Emberwing Ring Run** — thread 12 numbered gates down a river valley with 2 wingmen in formation, manage wind, weather and fuel across 4 courses (dawn, storm, night, dusk), then land on runway 09. Chase view and lit cockpit, 9 live HUD instruments, route minimap, radio calls, synthesised engine and wind sound. Keyboard, mouse or touch; fully offline static files, no build step, no network.

- Arrows / WASD or mouse — pitch and roll; Shift / Ctrl or wheel — throttle; Space — boost
- F — flaps, C — cockpit / chase camera, L — landing light, 1–4 — course, P — pause, M — sound
- Score comes from gate accuracy, combo streaks, landing smoothness and beating par time; grades run D to S.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Screenshot scenes (real renders of the game code): `/?shot=dawn`, `/?shot=storm`, `/?shot=dusk`, `/?shot=night`.

Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
