# Phase 7 implementation plan

Preserve the existing TypeScript vehicle transition, saved guest data, room protocol for manual drivers and tests. Each workstream ends with npm run verify, its browser scenarios, a short report in docs, decision notes and a local commit. Record measurements only from actual runs.

## A. Independent neural drivers

- Add the versioned observations, reward breakdown, held-out split and shared action stepping in sim/neural.ts and the Gym bridge in sim/gym-worker.ts. Integrate with sim/policy.ts, src/training.ts, src/models.ts, src/academy.ts, src/race.ts, src/lobby.ts and server/rooms.ts. Keep the earlier offline experiments readable.
- Extend training/environment.py and training/service.py. Add a Python PPO CLI, configuration, imitation data, checkpoints, cancellation, ONNX export and evaluation scripts under training. Install dependencies via training/requirements.txt and package.json. Save small models and provenance under public/models.
- Validate bounded ONNX networks and normalisation in shared modules. Add isolated browser and Node inference, a loopback queue route, curriculum controls and comparisons.
- Test observation bounds, reward terms, seeded resets, cutoffs, model rejection, worker timeouts, PyTorch vs Python and browser ONNX vs Node outputs, closed-loop laps and the queue. Run the existing determinism, Gym, model, recording and browser training checks. Save five-seed scores and curves in docs/phase-7-a.md and its supporting files.

## B. Race presentation

- Change src/film.ts, src/sound.ts, src/race.ts, src/world.ts, src/scenery.ts, src/hud.ts, src/state.ts, src/main.ts and the room controls. Add timeline data, rig and crowd cues, procedural Web Audio music, options, captions and finish choreography. Register original work in ASSETS.md.
- Add timeline, crowd and audio event tests. Capture scene frame times and draw budgets plus keyboard skip, replay, reduced motion and a demo finish in browser tests. Save docs/phase-7-b.md.

## C. Local adapter

- Update extension/ manifest, panel, worker, adapter types, stop controls, tests and README. Package local ONNX WASM with the shared loader. Add an ApexLab practice page and a separate mock harness.
- Exercise normalisation, parity, permission gate, model loading, full lap, key release, timeout and stop in an isolated browser profile. Record browser constraints in docs/phase-7-c.md.

## D. Measurements and handoff

- Extend tests/, server/, Dockerfile, compose.yaml and .github/workflows/checks.yml for browser matrices, container smoke checks and a timed multiplayer soak. Add benchmark and controller pages and exports under src and public.
- Run available browser engines, determinism, Docker, throttled scene captures, eight-client latency and bot scenarios and CI validation. Record exact remaining manual steps in docs/benchmark.md, docs/playtest.md and docs/phase-7-d.md.
- Update README.md, docs/architecture.md, DECISIONS.md, CHANGELOG.md, ASSETS.md and docs/phase-7.md with results, constraints, commands, a storyboard and unverified hardware checks.
