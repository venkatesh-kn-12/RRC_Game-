# Architecture and interfaces

## Shared components

| Location | Responsibility |
| --- | --- |
| sim/tracks.ts and sim/venues.json | Track definitions, projection onto the local road, elevation, curvature, banking and editor validation |
| sim/physics.ts | Deterministic state transition, combined grip, contact, assistance and reference drivers |
| src/main.ts and src/state.ts | Menu navigation, settings, lazy feature loading, local profile and deletion |
| src/race.ts, model.ts, cockpit.ts, world.ts and scenery.ts | Three.js scene, car, instruments, timing, sound and cleanup |
| server/rooms.ts, board.ts and play.ts | Room authority, record checks and HTTP serving |
| sim/learn.ts and sim/policy.ts | Observations, bounded reward program, residual policies, regression fitting and clipped training |
| training and sim/gym-worker.ts | Python worker queue and Gymnasium interface to the original TypeScript dynamics |
| sim/rc.ts and src/rc.ts | Disturbance tests, physical estimates and printable layouts |

## Simulation

Create a Circuit from a trusted layout, use grid to create a car and supply normalized steer, gas and brake values to step. The renderer interpolates between fixed updates. The online server steps at 240 Hz, independently of drawing. The gym interface takes one signed pedal and one steering input every eight physics steps at 120 Hz. Independent ONNX actors issue both controls at 15 Hz. The legacy offline lab can still apply corrections to a reference driver. See sim/car.json for the baseline parameters.

The game, lessons, editor, model comparisons and workspace are modules of the same repository. Small independent rendering resources are loaded on entry and released on exit. The primary scene reuses materials, batches non-moving objects and instances the crowd. The menu uses precompressed original stills. A dedicated worker owns the compute loop during browser training.

## Network API

The local HTTP host serves compiled files. The /rooms endpoint upgrades to WebSocket and accepts JSON. Start with create or join. Send a driver name, optional validated model and code for join. Hosts can configure a track index, laps, AI count and pace, weather, contact and aids. Any settings change clears readiness. Send ready to toggle. A host start is accepted only with everyone present and ready. The server broadcasts the clock for a common start. Clients send drive with normalised inputs or request reset. They receive public car snapshots and their own complete state. Rejoining uses a private key within the grace period. A board request with a track index returns category results without joining.

Driver registration permits up to 240,000 bytes for a network. Controls have an 8 KiB cap. Inputs are clamped, connection count is capped and high message rates cause disconnection. The server owns lap state, contacts and model execution. The server holds room data in memory only. The verification rules compare a second simulation under ghost settings. Records are informal. They do not prove a person's identity or input device.

## Experiments and data boundaries

See the [training report](phase-3.md) for queue endpoints, offline dependencies, checkpoint formats and supported observations. Workers receive numeric settings, never executable student scripts. The assignment parser bounds both length and numeric range. The actor loader validates a dense ONNX subset and a matching JSON file. The legacy importer checks its exact graph. A mismatched or oversized input is rejected. A custom track is validated before it becomes a race. A class code simply encodes a lesson and group number. The dashboard processes local files, without connecting to a classroom service.

A browser profile can export or clear keys prefixed with apex. Data includes display settings, driver alias, circuit JSON, time-trial ghosts, class progress, weight matrices, notes and manual demonstration samples. The host receives race aliases and controls. No analytics service or persistent account exists. Server records cannot be cleared through a browser profile.

## Operations

- The host uses PORT with 4173 as its default. It binds loopback by default. Set HOST for managed hosting or use --lan for local network testing. See [hosting](hosting.md) for the room origin allowlist, service limits and deployment checks. The development server should stay local.
- The optional Python queue listens at 127.0.0.1 on port 8787. APEX_CONTAINER=1 changes the container bind. Compose publishes both ports to loopback only. Python is optional for racing. The queue accepts browser requests from the two local app ports on localhost and 127.0.0.1. GET /health reports queue depth. POST /jobs with type neural accepts steps 256, 512, 2048 or 8192, a method of ppo, bc or hybrid, and a mixed or numeric track. Use resume with an existing job id to continue. GET /jobs/{id} returns progress and the final network.
- npm run train runs the standalone Python service. It keeps up to twenty jobs, processes one at a time, allows three waiting and terminates a worker after 180 seconds. Each request is capped at 64 KB and 200 updates. Poll individual jobs for progress. Cancelling retains the latest completed update.
- npm run verify runs lint, tests and build. npm run e2e requires the app server and Chrome. CI additionally checks Gymnasium, inference, queue operations and the hardware guard examples.
- This is a guest application for local use. An internet service would need deployment review, TLS, authentication, abuse controls, resource isolation and backup policy. No cloud project was configured.

## Roadmap

Prioritise device profiling, landmarks and elevation measurements, more precise controller feedback, model-versus-human analysis, translatable labels and durable classroom deployments. The same lesson structure can later serve a lander or runner, with separate observations and actions. Other possible experiments include touring cars and lower-powered open-wheel cars.

## Verification interfaces

- GET /health on the game reports process readiness. Requests for generated JS, CSS and WASM support precompressed gzip responses when the client accepts them. The build writes adjacent compressed files. The server rejects direct requests for .gz paths and falls back to the plain version if compression is absent.
- The optional room probe is an in-process callback used by tests/soak.ts. It reports loop work time, substeps and completed one-lap comparisons. It adds no public data endpoint.
- The benchmark and controller monitor are local test pages. Frame and input data stay in the active tab until explicitly downloaded. The input monitor does not write to devices. See [benchmark procedure](benchmark.md).
