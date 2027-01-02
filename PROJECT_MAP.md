# ApexLab project map

| Path | Purpose |
| --- | --- |
| `index.html`, `src/main.ts`, `src/state.ts` | Game entry, menus, feature loading and saved settings. |
| `src/race.ts`, `world.ts`, `scenery.ts`, `spielberg.ts` | Race loop, Three.js scene, track scenery, shared road and kerbs, Spielberg braking zone. |
| `src/gantry.ts`, `tools/spielberg_gantry.py`, `tools/pack-gantry.mjs` | Shared [start bridge and clock](art_source/references/index.html#gantry), circuit fit and signs, Blender source and four exports. |
| `src/chase.ts` | Chase camera springs, corner preview, vibration and track clearance. Settings live in `state.ts` and `main.ts`. |
| `src/replay.ts`, `replayControls.ts`, `replay.css` | Race recordings, automatic highlights, camera mounts, timeline and free flight. |
| `src/model.ts`, `rb22.ts`, `livery.ts`, `cockpit.ts` | Car assembly, RB22 geometry, paint, numbers and instruments. |
| `src/carShadow.ts` | Shared RB22 contact mask, wheel centres and selection of moving shadow casters. |
| `src/graphics.ts`, `budget.ts`, `pacing.ts`, `benchmark.ts`, `passTimer.ts` | Quality, resource limits, pacing, benchmarks and F3 GPU timings. |
| `src/gridFilm.ts`, `film.ts`, `celebration.ts`, `events.ts` | Pre-race video, live fallback, grid arrival, victory stop and podium. |
| `src/finishTransition.ts` | Finish fade and near-camera smoke for Victory Burnout. |
| `tools/video.mjs`, `tools/films/`, [video guide](docs/video.md) | HyperFrames exports, source inventory, opening and grid MP4s in `public/`. |
| `src/garageDirection.ts`, `filmStage.ts`, `filmSound.ts`, `filmSound.worker.ts` | Live and offline camera shots, driver poses, lighting and original effects. |
| `src/daylight.ts`, `sunset.ts`, `night.ts`, `shadowGrid.ts` | Lighting, atmosphere and shadow camera stabilization. |
| `src/rain.ts`, `rainSurface.ts`, `gpu.ts` | Rain and tyre spray, puddles and reflections, post-processing and shadows. |
| `src/tyreSmoke.ts` | Dry tyre smoke emission, world-space trails and depth-aware rendering. |
| `src/hud.ts`, `lobby.ts`, `roomSocket.ts`, `roomMotion.ts`, `training.ts` | Race UI, multiplayer lobby, room connection, pose interpolation and training UI. |
| `sim/` | 240 Hz handling in `physics.ts`, circuits in `tracks.ts` and `venues.json`, learning in `learn.ts` and `policy.ts`. |
| `shared/bots.ts`, `sim/botPace.ts` | Local and room difficulty levels and circuit speed planning. |
| `server/`, `shared/` | HTTP entry in `play.ts`, multiplayer in `rooms.ts`, records in `board.ts`. Shared grid and hosting rules. |
| `training/` | Python environment, PPO training, evaluation and job runners. |
| `extension/`, `adapter.html`, `mock.html` | Local driver extension and adapter test pages. |
| `hardware/` | RC controller examples and bench guide. |
| `art_source/`, `assets/`, `public/` | Blender sources, runtime assets and static web files. See [ASSETS.md](ASSETS.md) for credits. |
| `art_source/references/`, `art_source/mixamo/` | [Spielberg photos, portraits and clothing study](art_source/references/index.html#people) and private Mixamo FBXs. |
| `tools/spielberg_people.py`, `tools/pack-spectators.mjs` | Build `art_source/spielberg-spectators.blend` and compress local previews in `assets/spielberg-fans/`. |
| `tools/celebration_*.py`, `tools/pack-celebration.mjs` | Build [driver and podium studies](art_source/references/index.html#celebration) in `art_source/` and four runtime tiers in `assets/celebration/`. |
| `tools/spielberg_grandstand.py`, `tools/circuit_kit.py`, `tools/pack-grandstand.mjs` | Author and pack the shared [stands and paddock](art_source/references/index.html#kit). |
| `src/circuitKit.ts`, `grandstand.ts`, `venueBuildings.ts` | Fit the structures, animate crowds and place nearby buildings from the OpenStreetMap data prepared by `tools/venue-footprints.mjs`. |
| `tools/`, `tests/` | Art preparation, [local GPU timing](tools/effect-benchmark.mjs), unit tests and integration checks. |
| `PROGRESS.md`, `docs/`, `artifacts/` | [Original estimates](PROGRESS.md), [milestone log](docs/project-progress.md), [graphics checks](docs/graphics-progress.md) and local measurements. |
| `docs/rl-production-milestone.md` | RL production-readiness audit, current implementation status, release gates and next milestones. |
| `package.json`, `tsconfig.json`, `vite.config.ts` | Commands, dependencies, TypeScript checks and Vite configuration. |
| `Dockerfile`, `compose.yaml`, `render.yaml`, `vercel.json` | Container and deployment settings. |
| `.github/`, `.agents/` | CI workflows and project skills. |
| `dist/`, `node_modules/`, `.venv/` | Generated build, JavaScript dependencies and Python environment. |
