# Platform checks and local release

ApexLab runs as a guest application. The [driver guide](../public/guide.html) is available from the profile menu. Profiles can export their browser data and delete it with confirmation. The room server and the optional local training queue have separate, temporary storage. [Architecture and API](architecture.md) covers their limits and deployment settings. [Contributing](../CONTRIBUTING.md) explains how to add a car, a circuit, a lesson or a reward template.

## Demo script

1. Launch the game and open [Circuits](previews/circuits.png). Choose Melbourne for a [driver's view](previews/melbourne.png). Press C to cycle the views and F3 to inspect performance.
2. Open a [room](previews/room.png) and join from another browser. Select an oval, ready both drivers and start. Each client signals that the track is drawn before the shared launch. The host server limits this wait to 45 seconds.
3. In [Academy](previews/academy.png) open [Training](previews/training.png) and choose Learn from my driving. Record a clean time trial and return to fit an imitation policy. Use Models to race it.
4. Open [RC Studio](previews/rc.png) and compare two steering delays. Preview a tiled floor plan.
5. Open the guest menu. Show the guide and download a profile. Demonstrate deletion only in a disposable test profile.

## Checks on this Windows development machine

- The final verification passed lint at error level, 23 automated tests, strict TypeScript and the Vite build. The initial script was 52.21 kB gzipped. The separate Three.js chunk was 523.34 kB minified and 132.92 kB gzipped, which triggered a size warning.
- Chrome scenarios ran separately against the local server. They covered six venue launches, a solo finish, telemetry, the editor, invitations, simultaneous starts, Academy, training, model races, the RC viewer and profile controls. Two bugs surfaced during testing. A slow browser could miss the countdown, and launching a recording could remove the training controls during cleanup. Tests now cover both transitions.
- The [render limits](phase-1.md#medium-render-budget) passed in the sampled scenes. Samples across the later runs ranged from about 30 to 60 fps with automatic scaling. Sustained 60 fps on a mid-range integrated GPU remains unverified.
- Python environment checks, ONNX parity, queue cancellation and resumption, and the Python and C++ disarmed examples passed. Compose configuration validation passed. Docker's engine was unavailable, so container startup is unverified. The CI workflow has not run on a remote runner.

## Scope and remaining work

These are local development milestones. A public server, persistent accounts and cloud classroom services are outside this build. The room and ranking tests used one computer. Other browsers, physical controllers, extended multiplayer sessions and internet latency need separate testing.

The game uses scaled circuit outlines, estimated elevations and procedural surroundings. The [driving report](phase-1.md) records physics comparisons and outstanding visual work. The menu uses generated stills. The live cockpit, vehicles and tracks use WebGL. Some cinematic, spectator and weather effects are simplified. Accessibility and translations need broader coverage.

Students edit bounded numeric assignments. The [training system](phase-3.md) learns corrections to a reference driver. Exported policies require that driver. The [extension](phase-4.md) has no third-party adapter and was syntax-checked only. [RC Studio](phase-5.md) estimates transfer effects. Real-world calibration, hardware output and physical validation remain open.
