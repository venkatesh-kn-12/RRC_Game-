# Phase 7 · Independent drivers and verification

[Implementation plan](phase-7-plan.md) · [Training](phase-7-a.md) · [Presentation](phase-7-b.md) · [Extension](phase-7-c.md) · [Reproduction commands](phase-7-d.md) · [Demo storyboard](demo.md)

## Driving results

The default neural driver takes observations directly to steering and signed pedal. A local duel can optionally blend 20% or 40% pilot input into each neural seat. This is off by default and absent from the measurements. The automatic gearbox and the existing deterministic vehicle transition remain shared. In the Academy, select Models, put the mixed BC+PPO driver in the first seat and choose a track. Older residual policies remain available.

### Held-out evaluation

Five dry, seeded starts per circuit. Each entry gives completions out of five and mean seconds among finishers. The PPO budget was 2,048 steps. Behaviour cloning used additional teacher data. [Raw episodes](measurements/evaluation.csv), [training curves](measurements/learning.svg) and [per-track returns](phase-7-a.md) are included.

| Driver | Short Oval | Sierra Crest | Monza | Total | Excursions / hits |
|---|---|---|---|---:|---:|
| Rule-based pilot | 5 · 30.910 | 5 · 64.588 | 5 · 128.302 | 15/15 | 0 / 0 |
| BC | 5 · 37.070 | 5 · 74.850 | 5 · 185.513 | 15/15 | 0 / 0 |
| PPO from scratch | 0 · timeout | 0 · timeout | 0 · timeout | 0/15 | 0 / 0 |
| BC+PPO mixed | 5 · 37.178 | 5 · 73.078 | 5 · 181.703 | 15/15 | 0 / 0 |
| BC+PPO single | 5 · 44.545 | 5 · 82.595 | 0 · crash | 10/15 | 5 / 5 |

The full-pace pilot was fastest on all three. The mixed policy finished every lap and improved on the clone on two circuits. The single-track policy consistently failed on Monza. Scratch PPO did not finish a lap in this short training run.

### Inference parity

One thousand seeded observations, tolerance 0.00001 on either control and one 120 Hz step on closed-loop lap time. [Benchmark data](measurements/parity.json) and [extension results](phase-7-c.md).

| Runtime | Maximum error vs PyTorch | Short Oval seconds |
|---|---:|---:|
| PyTorch | reference | 37.191667 |
| Python ONNX Runtime | 0.000000298 | 37.191667 |
| Node WASM worker | 0.000000298 | 37.191667 |
| Chrome WASM worker | 0.000000298 | 37.191667 |
| Chrome for Testing extension | 0.000000298 | 37.191667 |
| Edge extension | 0.000000298 | 37.191667 |

The separate 240 Hz live server race completed in 37.920833 s with a matching second simulation. That run uses twice the physics rate. The Windows installed Chrome 159 channel did not expose a working action in the extension automation profile. The toolbar flow passed in Chrome for Testing 161 and Edge 159. Firefox extension support is unverified.

## Production transfer sizes

Decimal kB. The earlier column uses the [phase 6 build report](phase-6.md). Phase 7 uses [measured HTTP responses](measurements/delivery.json) with build-time gzip. The entry calculation includes the shared physics module that the page preloads. The two builds partition modules differently.

| Component | Earlier gzip kB | Phase 7 gzip kB | When used |
|---|---:|---:|---|
| Initial JavaScript | 52.21 | 53.57 | Menu and physics |
| Three.js | 132.92 | 132.61 | First 3D view |
| Race code | unrecorded | 29.25 | Lazy race module |
| Neural worker | absent | 17.41 | Model selected |
| ONNX WASM loader | absent | 8.43 | Worker startup |
| ONNX WASM | absent | 2,892.50 | Worker startup |
| Benchmark JS | absent | 2.39 | Benchmark URL |
| Audio files | 0 | 0 | Web Audio synthesis |

The score and mixer source files compress individually to 1.26 and 1.62 kB using gzip level 9. They are part of JavaScript above. Each uncompressed actor is 23,573 bytes plus metadata. The shared Three.js chunk still triggers Vite’s warning at 523,783 uncompressed bytes. It is lazy, tree-shaken and reused by the garage, RC viewer and race. The compressed response passed byte comparison against the original, as did all other generated JS, CSS and WASM files. Requests declining gzip were checked on the entry point, Three.js and WASM.

## Rendering and presentation

Each cell gives median / p95 frame interval in milliseconds. Scale is the minimum observed during racing. The linked files include draw counts, triangles, estimated mapped texture memory, event times and frame histograms with upper boundaries at 16.7, 33.4, 50 and 100 ms. The last bin covers longer intervals. Timing includes initial stalls. Some runs included other work on the same machine.

| Capture | Garage | Opening | Grid | Racing | Finish | Podium | Replay | Scale |
|---|---|---|---|---|---|---|---|---:|
| [normal-Medium](measurements/normal-Medium.json) | 16.7 / 1166.57 | 16.7 / 16.8 | 16.7 / 16.9 | 16.7 / 16.9 | 16.7 / 16.8 | 16.7 / 16.9 | 16.7 / 16.9 | 1.00 |
| [software-Low](measurements/software-Low.json) | 133.4 / 3283.4 | 133.3 / 233.4 | 233.3 / 2083.2 | 183.4 / 233.3 | 200 / 250 | 200 / 333.3 | 200 / 200 | 0.62 |
| [software-Medium](measurements/software-Medium.json) | 266.7 / 2742.67 | 250 / 633.3 | 433.5 / 2383.3 | 283.4 / 533.4 | 416.7 / 516.7 | 383.3 / 716.6 | 366.7 / 399.9 | 0.62 |
| [software-High](measurements/software-High.json) | 333.3 / 3900.1 | 216.7 / 700 | 366.6 / 2499.9 | 333.3 / 549.9 | 466.7 / 649.9 | 400.1 / 883.3 | 366.7 / 799.9 | 0.62 |
| [limited-Low](measurements/limited-Low.json) | 133.4 / 2750 | 133.3 / 216.7 | 233.4 / 1466.6 | 166.7 / 216.7 | 183.4 / 250.1 | 183.4 / 266.6 | 183.4 / 366.7 | 0.62 |
| [limited-Medium](measurements/limited-Medium.json) | 266.6 / 3666.7 | 216.6 / 383.2 | 500 / 2083.2 | 300 / 516.6 | 400 / 483.3 | 366.7 / 450 | 283.3 / 366.6 | 0.62 |
| [limited-High](measurements/limited-High.json) | 266.7 / 2750.1 | 249.9 / 616.7 | 450 / 2033.2 | 266.7 / 500 | 400 / 500.1 | 366.7 / 450 | 283.4 / 750 | 0.62 |

The normal capture was 1100 × 650 in local headless Chrome during workstream B, before the timing adjustment. The six software tests ran on the updated build at 800 × 450 in headless Chromium with SwiftShader. Each reached the 0.62 scale floor during the opening. Limited also disabled accelerated rasterisation and 2D canvas and applied 2× CPU throttling. These are approximations. Even after the resolution change, software-rendered racing was very slow. The first music start cue occurred 29.2–33.1 seconds after capture initialisation, including construction, first render, the garage sequence and the countdown. Some software runs therefore exceeded 30 seconds to launch. The short garage sample includes an initial loading stall. Slow rendering exposed a presentation clock bug. The opening and countdown now follow elapsed time with a 750 ms cap on a single jump. Physics retains the original 120 ms catch-up cap per rendered frame. Resolution can now fall during the opening. On Medium the tested limits are 340 main-pass draws, 550,000 triangles and an estimated 96 MiB of colour textures. [Original scene results and limitations](phase-7-b.md).

The low-preset browser benchmark smoke lap measured 57.6 average FPS, 13.8 FPS for the slowest 1% and 16.9 ms p95 over 1,912 racing frames. The test exported the partial report and stopped during the next lap. A software controller fixture exercised logging and download. See [the procedure](benchmark.md) for the full nine-lap laptop and physical-device tests.

## Browser matrix

Final observed outcomes per scenario, including focused reruns. The [timings and versions](measurements/browsers.json) include the state hash. Room tests used two separate contexts on this computer. WebKit on Windows had no Web Audio context. Menu clicks now continue silently when unavailable. Print layout is checked in all engines. PDF generation is also exercised in Chromium. Some scenarios timed out with multiple builds, software rendering and browser tests active together. The worker startup test once exceeded its 15 s limit under that load. Verification passed when run separately with the same timeouts. The matrix aggregates successful runs across the workstream, including checks before the last presentation timing change. After that change the full six-run software suite passed and keyboard launch, captions, skip and reduced motion passed again on Chromium, Firefox and WebKit.

| Scenario | Chromium 161 | Firefox 162 | WebKit 27.2 | Chrome 159 | Edge 159 |
|---|---|---|---|---|---|
| determinism | Pass | Pass | Pass | Pass | Pass |
| browser | Pass | Pass | Pass | Pass | Pass |
| friends | Pass | Pass | Pass | Pass | Pass |
| academy | Pass | Pass | Pass | Pass | Pass |
| training | Pass | Pass | Pass | Pass | Pass |
| models | Pass | Pass | Pass | Pass | Pass |
| rc | Pass | Pass | Pass | Pass | Pass |
| courses | Pass | Pass | Pass | Pass | Pass |
| profile | Pass | Pass | Pass | Pass | Pass |
| access | Pass | Pass | Pass | Pass | Pass |
| neural-browser | Pass | Pass | Pass | Pass | Pass |

The determinism test hashes 60 full serialized vehicle states during 14,400 simulation steps over three layouts. All five matched Node with SHA-256 `36fe33fe343f8040a7153fe50e78a7a68ff8081854aa5dc7f8b82c4d042d7115`. The Python bridge uses the same transition and passed its Node comparison.

## Multiplayer under load

[Full measurement](measurements/multiplayer.json) · [Harness and units](phase-7-d.md) · [Eight-person internet plan](playtest.md)

In 1800.2 seconds, 16 of 20 races finished with all eight drivers. 3 reached the 220-second limit. The final race ran for 123.86 seconds at the deadline. Across 20 reconnects and 250,552 attempted application messages, 4,997 were discarded (1.99%). 130 records passed, 3 were rejected and 3 of those had damage. There were 0 timing or progress mismatches. Maximum replica separation was 0 m.

Callback time across 55,188 samples was 2.86 ms median, 22.51 ms p95 and 96.12 ms p99. The worst callback took 796.04 ms. 3929 callbacks exceeded 16.67 ms. RSS went from 74 to 49 MiB and peaked at 94 MiB. The largest individual forecast correction was 4.84 m.

| RTT ms | Bots | Starts | All 8 finished | Finishes | Rejoins | Accepted | Rejected | Mean position error m | Mean speed error m/s | Corrections over 25 cm |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 50 | 0 | 4 | 3 | 25 | 4 | 24 | 1 | 0.0089 | 0.0647 | 349 |
| 50 | 12 | 3 | 3 | 24 | 3 | 24 | 0 | 0.0020 | 0.0418 | 14 |
| 150 | 0 | 3 | 2 | 20 | 3 | 18 | 2 | 0.0057 | 0.0571 | 102 |
| 150 | 12 | 4 | 3 | 24 | 4 | 24 | 0 | 0.0023 | 0.0394 | 8 |
| 300 | 0 | 3 | 3 | 24 | 3 | 24 | 0 | 0.0019 | 0.0363 | 0 |
| 300 | 12 | 3 | 2 | 16 | 3 | 16 | 0 | 0.0267 | 0.1915 | 378 |

Each direction received ±10 ms jitter and approximately 2% application-message loss. This was loopback with a disconnect and reconnect per race. The clients extrapolated from earlier snapshots. A correction is the difference between a forecast and the newest state at a matching tick. Server verification uses a separate vehicle advanced with authoritative inputs. RSS includes clients and server. Durations cover callback work at a nominal 60 Hz, including catch-up steps. The simulation itself runs at 240 Hz.

The most severe stalls coincided with simultaneous software rasterisation, browser automation and builds on this machine. Separating those tasks allowed subsequent eight-driver finishes. The server now skips work for entirely disconnected, finished grids during the reconnect grace period. Overloaded hosts can still fall behind and produce large corrections. No production capacity claim follows from this test.

## Build, Docker and CI

| Check | Result |
|---|---|
| Local npm run verify | Lint, 34 tests, strict TypeScript and production build passed |
| Local Python | Gymnasium checks, seeded resets, truncation, ONNX reference, checkpoint and queue tests passed |
| Compose configuration and images | Validated, built game and CPU trainer, started on loopback |
| Container smoke | [Both health checks, room with two bots, original trainer and PPO](measurements/containers.json) passed. PPO went from 256 to 512 steps, cancelled at 1138 and resumed to 1394. |
| Workflow YAML | yamllint passed with the line length rule disabled |
| GitHub Actions | No remote run. [First push and run instructions](phase-7-d.md#continuous-integration) |

## Open checks and scope

- No physical gamepad, wheel, integrated laptop GPU, native Safari or eight-person internet test was verified. There was no public deployment. Headless WebKit cannot establish native Safari performance.
- The route outlines are scaled approximations. Elevation, scenery and vehicle handling are modelled. No survey or physical telemetry validation is claimed.
- The driver and crew use stylised rigs, the garage exit cuts to the grid, and the cooldown is a short sequence. Individual crowd behaviour and rain clothing are simplified. Camera and audio comfort still need human review.
- The Academy displays benchmark results for the shipped networks. Full new-job evaluation is a CLI operation. The short PPO trials do not establish robustness across training seeds. Model workers limit computation but do not provide OS-level isolation.
- See the [demo storyboard](demo.md), [private test guide](playtest.md) and [device checklist](benchmark.md) for remaining practical checks.
