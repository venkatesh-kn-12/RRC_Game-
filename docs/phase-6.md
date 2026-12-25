# Platform checks and local release

ApexLab runs as a guest application. The [driver guide](../public/guide.html) is available from the profile menu. Profiles can export their browser data and delete it with confirmation. The room server and the optional local training queue have separate, temporary storage. [Architecture and API](architecture.md) covers their limits and deployment settings. [Contributing](../CONTRIBUTING.md) explains how to add a car, a circuit, a lesson or a reward template.

## Demo script

1. Launch the game and open [Circuits](previews/circuits.png). Choose Melbourne for a [driver's view](previews/melbourne.png). Press C to cycle the views and F3 to inspect performance.
2. Open a [room](previews/room.png) and join from another browser. Select an oval, ready both drivers and start. Each client signals that the track is drawn before the shared launch. The host server limits this wait to 45 seconds.
3. In [Academy](previews/academy.png) open [Training](previews/training.png) and choose Learn from my driving. Record a clean time trial and return to fit an imitation policy. Use Models to race it.
4. Open [RC Studio](previews/rc.png) and compare two steering delays. Preview a tiled floor plan.
5. Open the guest menu. Show the guide and download a profile. Demonstrate deletion only in a disposable test profile.

## Checks on this Windows development machine

- The final verification passed lint at error level, 25 automated tests, strict TypeScript and the Vite build. The initial script was 52.21 kB gzipped. The separate Three.js chunk was 523.34 kB minified and 132.92 kB gzipped, which triggered a size warning.
- Chrome scenarios ran separately against the local server. They covered six venue launches, a solo finish, telemetry, the editor, invitations, simultaneous starts, Academy, training, model races, the RC viewer and profile controls. Two bugs surfaced during testing. A slow browser could miss the countdown, and launching a recording could remove the training controls during cleanup. Tests now cover both transitions.
- The [render limits](phase-1.md#medium-render-budget) passed in the sampled scenes. Samples across the later runs ranged from about 30 to 60 fps with automatic scaling. Sustained 60 fps on a mid-range integrated GPU remains unverified.
- Python environment checks, ONNX parity, queue cancellation and resumption, and the Python and C++ disarmed examples passed. The CI workflow has not run on a remote runner.

## Docker verification

Docker Compose built and started both services on Docker Engine 29.5.3. The first browser race uncovered a production server bug. Its file filter rejected dots within generated JavaScript names, blocking Three.js and the browser training worker. After the fix, all 18 generated assets loaded on port 4173. Two regression tests cover accepted filenames and rejected paths.

Chrome verified browser training, ONNX import and resume against the container. The two-browser multiplayer test timed out waiting for start lights once during concurrent build checks. On a separate run the clients joined, switched circuits, synchronised rules and accelerated past 80 km/h. These were two browser sessions on one computer.

The queue on port 8787 trained for two updates, resumed to three from the checkpoint, rejected an invalid job and cancelled a new one. Inside the training container, ONNX Runtime imported and the Gymnasium environment ran 50 steps with an 18-value observation. Both published ports bind to 127.0.0.1.

## Scope and remaining work

These are local development milestones. A public server, persistent accounts and cloud classroom services are outside this build. The room and ranking tests used one computer. Other browsers, physical controllers, extended multiplayer sessions and internet latency need separate testing.

The game uses scaled circuit outlines, estimated elevations and procedural surroundings. The [driving report](phase-1.md) records physics comparisons and outstanding visual work. The menu uses generated stills. The live cockpit, vehicles and tracks use WebGL. Some cinematic, spectator and weather effects are simplified. Accessibility and translations need broader coverage.

Students edit bounded numeric assignments. The [offline lab](phase-3.md) learns corrections to a reference driver. [Phase 7](phase-7-a.md) adds independent neural policies. The [extension](phase-7-c.md) has no third-party adapter and now has local browser tests. [RC Studio](phase-5.md) estimates transfer effects. Real-world calibration, hardware output and physical validation remain open.
