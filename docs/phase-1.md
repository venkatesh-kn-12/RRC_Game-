# Standalone racing milestone · 0.1.0

ApexLab is playable locally. This is a development milestone in Phase 1. The broader educational and training platform has not started.

## What works

Quick Race supports a player and up to 19 computer drivers. Time Trial stores a local best-lap ghost. Invite rooms support up to eight humans with a shared track, conditions, countdown, assists, contact rules and up to 12 bots. The server accepts driving inputs and computes the race. The client predicts local movement and smooths remote poses. Reconnecting uses an in-memory key. The editor draws, validates, saves, imports, exports and shares local layouts.

**Track coverage.** All 25 locations on [Formula Timer](https://formula-timer.com/circuit) are available, along with Imola, nine fictional circuits and three ovals. The [source register](../ASSETS.md) gives every lap length, corner count and source file. The same curve drives the rendered road, maps, barriers, timing, driving line and AI. World distances along the spline are scaled to the stated lap length. The start positions, road widths, height profiles and kerb positions are estimates. Sectors default to thirds. Sampled diagrams simplify certain chicanes and bend radii. This is suitable for learning the sequence of turns. It has no survey-grade geometry, timing certification or venue-specific telemetry validation.

The two stretches of Suzuka's figure eight are separated vertically. [Zandvoort's banking reference](https://www.formula1.com/en/latest/article/first-look-images-of-zandvoorts-new-banked-corners-revealed.5BXXjRKQadkAX35ZOIWR2F) informed two banked bends. Monaco has a tunnel after Portier, informed by [Monaco Life's circuit tour](https://monacolife.net/f1-touring-the-iconic-monaco-grand-prix-circuit/). City skylines, forest scenery and desert terrain are procedural. The grid and grandstands share a kit of parts.

## Vehicle calibration

Use `node --import tsx tests/calibrate.ts` with the default car. The test uses a long dry straight at 240 Hz, constant throttle and full braking. The lateral sample applies a short steering input from 250 km/h. These checks compare the scale of the outputs with different public single-seater examples. The tolerances are regression limits chosen for this game.

| Check | Simulation | Comparison | Acceptance range |
| --- | ---: | ---: | --- |
| 0–100 km/h | 2.63 s | 2.90 s | 2–3.5 s |
| 0–200 km/h | 5.23 s | — | Report only |
| Top speed | 312.7 km/h | 335 km/h, low drag with DRS | 275–360 km/h and residual acceleration below 0.01 m/s² |
| 289–92 km/h | 95.85 m | About 100 m | 75–125 m |
| Peak braking | 4.40 g | 3.5 g | 3–5 g |
| Peak lateral transient | 3.20 g | 3.9 g maximum | 2.5–4.5 g |

The published comparisons come from [FIA Formula 2's car specifications](https://www.fiaformula2.com/en/information/the-car-and-engine-f2%26lang%3Den.14LCsEEMG9yyx5DkhcN1J8) and [Brembo's Suzuka Turn 16 reference](https://mediakit.brembo.com/component/phocadownload/category/520-inglese?download=2304%3A04-gp-giappone-suzuka-international-racing-course#page=1) for braking distance. Different aero packages, tyres and manoeuvres limit direct comparisons. [Racecar Engineering's tyre dynamics overview](https://www.racecar-engineering.com/tech-explained/tyre-dynamics/) informed the shared longitudinal and lateral grip budget.

The simulator uses body velocities, yaw, heave, pitch and roll with per-corner spring and damper forces. Load, temperature, wear, slip, surface, aero, slipstream and gear selection affect acceleration. Wheel rotation and combined slip are approximated. The model uses small-angle body dynamics, simplified impact shapes, a road-relative vertical model and a simplified differential. It lacks an unrestricted 3D rigid-body solver, calibrated racing-wheel force feedback and measured tyre curves. Aids and the automatic gearbox make it accessible from a keyboard. Bot lap times reflect a conservative controller.

## Verification

- TypeScript and the production build passed. The initial script is about 52 kB gzipped. The lazy 3D chunk is about 157 kB gzipped and triggers Vite's 500 kB raw-chunk warning. Stills use WebP. Meshes are generated locally.
- All 18 tests passed, covering analytic cases, combined grip, heating-related model outputs through state comparisons, dry versus wet braking, grade and banking, contact, input bounds, start authority, reconnect, the bridge, fuel and layout validation.
- A single pilot finished all 38 courses at 120 and 240 Hz. The largest lap difference was 0.00834 seconds, inside the 0.1 second threshold. In a local headless benchmark the slowest 120 Hz run reached 421 times real time. A 20-car simulation with pilots averaged 0.0125 ms per car per step, below the 1 ms target. These exclude drawing, Python transport and network time.
- Repeated Node state hashes matched. Chrome and a Python worker each matched the same 580-step Node state exactly. Other browsers and CPU architectures remain unverified.
- Chrome automation exercised menus, the editor, setup, a complete solo race, pause, all three views, telemetry, highlights, a Monza time trial and reset. Two independent browser contexts joined by invite, changed to Spa and a medium oval, confirmed the rules and accelerated together. This was on one machine. Public-internet latency and a full eight-person event are untested.
- Chrome launch checks covered Melbourne, Monaco, Sakhir at sunset, Singapore at night, Suzuka in rain and Spa. Screenshots are under the ignored artifacts directory when tests run.

### Medium render budget

| Measure | Limit or target | Sample results |
| --- | ---: | ---: |
| Main pass draw calls | ≤340 | 226 in chase, 246–253 at sampled real grids |
| Main pass triangles | ≤550,000 | 426k in chase, 446k–498k at sampled grids |
| Estimated colour texture storage | ≤96 MiB | 25–27 MiB |
| Display rate | 60 fps | 60 fps in a 1280×720 chase sample. The last six cockpit launch samples ranged from 44 to 60 fps at 1366×768. Camera changes can briefly drop lower |

The browser tests enforce the first three limits. The texture estimate counts unique material and environment maps, with mipmaps where applicable. It excludes backbuffers, depth, multisampling and driver caches. Main pass counts exclude mirror rendering. The auto-tuner sometimes reduced resolution to 82%. Timing is sampled on this machine. Sustained 60 fps on integrated graphics remains unverified.

## Making it feel real

- [x] Show the front tyres, structural hoop, gloves, mirror view, shift lights and live wheel display.
- [x] Give the driver visible braking landmarks, a surface-dependent grip budget and feedback through the suspension.
- [x] Keep the route, minimap and AI on the same spline and preserve the Suzuka crossover.
- [x] Link the countdown, race timing and position updates to the simulation.
- [ ] Calibrate elevations, road widths, kerbs, local architecture and car response against detailed measurements.
- [ ] Validate extended races, mixed-device networking, physical controllers and sustained frame rates across browsers.
- [ ] Finish richer character animation, crowd events, atmospheric effects, ceremony, spatial sound and accessibility work. The menu hero is a generated still. The garage and racing views are live 3D. The celebration currently features drivers, a trophy and confetti. There is no music track.

## Demo video script

| Time | Shot and action |
| --- | --- |
| 00–10 s | Open Circuits. Compare Monaco and Spa, then pick Melbourne. Point out the start marker and lap length. |
| 10–20 s | Rotate the car in Garage, change paint, and open the wing and tyre controls. |
| 20–35 s | Show a cut from the live garage intro to the grid. Capture the crowd and five lights from the driver's seat. |
| 35–50 s | Launch with W. Show the live mirrors and instruments. Brake at a distance board. Press C for the overhead view and C again for chase. |
| 50–65 s | Open Physics Lab. Show tyre load and combined grip as the pilot enters a corner. Take over and compare braking in rain. |
| 65–80 s | Cut to the host creating a room. Join on a second browser and change to a banked oval. Ready up on both. |
| 80–95 s | Cut to a one-lap finish, the podium, confetti and trophy. Select Highlights to close with trackside and aerial replay shots. |

The standalone game still has open quality items above. The RL lessons, model training, model racing, browser extension, RC materials and full platform release are outside this milestone.
