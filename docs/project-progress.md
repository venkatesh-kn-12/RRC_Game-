# ApexLab milestone log

The [original breakdown](../PROGRESS.md) is the planning baseline from 2027-01-02. It estimates **70% for graphics** and **75% for ApexLab overall**. Keep those estimates intact. Record subsequent work here with evidence, open checks and any revised estimate.

## 2027-01-02 · Multiplayer presentation, race setup and podium

The [client motion buffer](../src/roomMotion.ts) samples opponents against server simulation ticks, interpolates yaw over the short arc and limits extrapolation to 70 ms. Local prediction replays at most 150 ms of recent controls after an authoritative update. Small corrections ease into the rendered car and camera. The server sends a shared rounded display field and retains exact personal snapshots. Backpressure limits stale updates. Live resolution, secondary effects and frame limit controls work from Pause without reloading textures or the room. Saved graphics and the handling model are unchanged.

The [visual checks](graphics-progress.md#multiplayer-motion-garage-exit-and-victory-cameras--2027-01-02) cover independent film skipping, spectators, garage exit, two multiplayer windows, the two five-second victory shots and a one-second trophy hold after the stage is revealed. Type checking and 64 focused tests passed. The original progress estimates remain unchanged. Cross-network testing on the affected laptops, sustained frame times and physical phone review remain open.

## 2027-01-02 · Race opponents and presentation

**Bot pace.** Quick Race and room hosts now share Low, Normal and Hard. Existing Easy settings map to Low. Low retains the former Hard pilot at 1.04. Normal and Hard use a cyclic braking profile, speed-dependent corner limits, yaw damping and countersteer. Hard also follows more closely and commits to a pass with less excess speed. This changes the built-in drivers' decisions. The vehicle solver, car parameters, player handling and training pilot at its default skill are unchanged.

**Measured pace.** The [standing-start comparison](../tests/botPace.ts) uses the same car and starting slot at 240 Hz, one lap per circuit and surface, without traffic, draft or resets. Run `node --import tsx tests/botPace.ts` to write `artifacts/bot-pace.json`. Each circuit has equal weight in the mean percentage reduction in lap time. A missed finish, contact or departure from the road invalidates a baseline time.

| Surface | Comparable Low runs | Normal improvement | Hard improvement |
| --- | ---: | ---: | ---: |
| Dry | 38 of 38 | 4.02% | 8.78% |
| Wet | 23 of 38 | 2.51% | 5.61% |

Normal and Hard completed 76 of 76 solo track and surface combinations each. Hard was quicker than Normal on every layout in both conditions. Old Hard retained as Low has 15 invalid wet runs. In eight-car checks with a former Hard driver on pole and contact enabled, the fastest Hard driver finished Spielberg dry in 95.53 s against 104.12 s and Short Oval wet in 37.97 s against 38.29 s. The former Hard driver did not finish wet Spa or wet Long Oval in the mixed-field check. Contact occurred in traffic. A separate all-Hard wet Spa field finished with four cars recording contact. Human win rates, extended stints and field behaviour across every venue remain open.

**Presentation.** The [visual review log](graphics-progress.md#site-opening-new-grid-cut-and-victory-stop--2027-01-02) covers site-only playback, asset prefetch, the new [landscape and portrait edits](video.md#the-two-films), delayed countdown and three-second victory stop before the two-handed lift. The camera cut removes the entire driver entry. A supplied visor insert has unverified redistribution rights, documented in [ASSETS.md](../ASSETS.md#private-opening-film-inputs--2027-01-02). No changes to the original graphics estimates, human animation checklist or RL release gates.

## 2027-01-02 · RL production-readiness audit

The [RL production milestone](rl-production-milestone.md) audits the existing simulator bridge, observation and action contracts, reward terms, BC+PPO training, ONNX validation, inference parity, local queue and game integration. The repository has a working RL prototype and strong local verification. It does not yet have the multi-seed training evidence, production policy promotion and rollback, hosted-service controls, physical and human validation, or release certification needed for a production claim.

The immediate gate is a reproducible five-seed evaluation with a frozen manifest and explicit thresholds. Existing estimates in `PROGRESS.md` remain unchanged because this audit records measured evidence and open gates rather than a revised completion percentage.

## 2027-01-02 · Opening films and podium

The [video guide](video.md) records the HyperFrames, FFmpeg, Whisper and Edge TTS setup, four review movies and the game settings. The graphics loader stops as soon as the assets are ready. Quick Race and Time Trial use a twelve-second garage sequence. Online starts keep server timing. Sound effects follow game levels and Skip ends them.

The [graphics record](graphics-progress.md#opening-films-and-podium--2027-01-02) covers the immediate two-handed lift, applause and Blender checks. This advances the driver and podium portion of item three in the original checklist. Pit crew and broader realism work remain open. The original estimates are unchanged.

The type check, focused tests, four packed asset checks, video decoding, lint, 133 tests and production build passed locally. Chrome ran a three-car Quick Race through the podium and Highlights. Touch emulation covered portrait Time Trial, rotation and Skip. No browser errors were reported. Physical phone, reduced motion and multiplayer start checks remain open. This pass stays local for the user to push.

## 2027-01-02 · Advanced tyre smoke

The first item on the checklist is implemented for live dry driving. The player's car and nearby simulated opponents can leave separate trails from each slipping tyre. The [graphics record](graphics-progress.md#tyre-smoke--2027-01-02) covers quality settings, limitations and test conditions.

- **Passed** — Type checking and focused tests covering tyre telemetry, emission, visibility, particle limits, draw state and related graphics code.
- **Pending** — Confirm appearance in traffic and measure FPS with and without smoke under matching conditions. Keep the original percentages until review. Rain and the audience rollout still need their driving checks.
- **Follow-up** — The user reported that smoke was hard to see and requested a visual comparison. See the next entry.

## 2027-01-02 · Smoke comparison and first replay pass

The user drove and approved chase. Checklist items 1 and 2 are in review. [Comparison and timing evidence](graphics-progress.md#smoke-comparison-and-replay) includes all three smoke adjustments. The final image shows a rising plume and a separate low trail. First-use frame stalls need investigation before another smoke pass.

Replay now has a director, trackside, kerb, wheel, onboard, drone and free cameras, speed selection, pause and a timeline. Chrome checks covered a short run and retirement. Tests covered director choices for passes, contact and finish. A full race with traffic is still pending.

**Follow-up** — The user approved the smoke appearance and the investigation of first-use stalls.

## 2027-01-02 · First-use smoke performance

The first slide now reuses the nine shader programs prepared on the grid. The [matching Spielberg runs](graphics-progress.md#first-use-smoke-timings) measured a longest frame interval of 666.7 ms before the change and 16.9 ms on both repeats. Grid preparation used about 0.85–1.16 seconds for these passes. Type checking and 32 focused tests passed.

**Next checkpoint** — Review the first slide and replay director in traffic. Sustained performance and phone testing remain open. Other remaining priorities include celebrations, circuit detail, lighting, multiplayer and release validation. Original estimates are unchanged.

## 2027-01-02 · Helmeted podium

The [Blender preview](../art_source/references/celebration/podium.png) shows the three suit colours and parked RB22. The intro and ceremony use a shared helmeted rig with no face mesh. The game selects the winning car and supports smaller fields. All four asset tiers passed validation, type checking and 49 focused tests passed. [Coverage](graphics-progress.md#2027-01-02--podium-and-circuit-coverage) includes 608 layout, weather and quality combinations. Spielberg-specific lighting and road art remain local.

**Next checkpoint** — Review the ceremony after a finish with two or more rivals, then check the transition to replay. In-game visuals and performance await review. No new percentage estimate or deployment.

## 2027-01-02 · All circuits, tyre smoke and performance

Compared with the [original checklist](../PROGRESS.md), the shared Clear, Sunset, Night and dry surface packs now reach all 38 layouts. The wet shader remains separate. Layout geometry and lamp checks passed along with 608 combinations of circuit, condition and asset tier. The shared podium keeps the helmeted group and parked car. Liquid spray is deferred. Dry smoke now follows individual wheel speed, braking, throttle, angle, grip and temperature in driving and replay. Handling remains at 240 Hz.

Type checking and 62 focused tests passed, including motion sampling at 60, 120 and 144 Hz. The [GPU timing record](graphics-progress.md#effect-timings) covers local Chrome on Iris Xe, eight cars, a 1280 × 720 viewport, fixed settings at Monza and Spielberg and adaptive resolution at Monza. Screen-space beat planar in timing and is gated by measured headroom. Auto quality now includes the particle and vegetation steps. Clear averaged 7.69 ms of GPU work on Auto, Rain 9.38 ms. Both exceeded 8.3 ms at the 95th percentile. No screenshots, production build or deployment.

**Next checkpoint** — Review ordinary cornering, slides, podium and lighting in motion. Further work remains on sustained GPU cost, reflection appearance, full venue lighting bakes, landmarks, mobile and physical high-refresh validation. The planning percentages remain unchanged.

## 2027-01-02 · Spielberg landmark pilot

Started item four of the [planning snapshot](../PROGRESS.md) with the [Spielberg start bridge](graphics-progress.md#spielberg-start-lights). The clock and five pairs of lamps use existing race and replay timing. Other circuits keep their own starting structures. Four Blender levels passed the pack check, type checking and 35 focused tests. Dry road blur is opt-in across all layouts. The planning estimates are unchanged.

**Visibility follow-up** — The halo hid four central signals in Driver view. Split the lamps into two synchronized banks, moved the clock left and raised the landscape countdown. Added Motion blur and a Spielberg bridge hint to Race Setup. Both starting views passed the [local visibility and menu checks](graphics-progress.md#spielberg-start-lights) in Chrome. Type checking, the pack check and 35 focused tests passed again.

**One-time browser follow-up** — [Spielberg captures](graphics-progress.md#spielberg-start-lights) showed a front-row overlap in solo Chase. Repositioned the countdown and confirmed the new placement. The left bank remained visible through the halo with eight cars. Two solo runs at about 150 km/h confirmed a subtle difference in dry road blur. These short checks used Chrome on Iris Xe at 1024 × 576, High, Clear.

## 2027-01-02 · Shared bridge, lighting and GPU diagnostics

Continued items four through six of the [planning snapshot](../PROGRESS.md). [All 38 layouts](graphics-progress.md#bridge-and-lighting-on-38-layouts) now have the adapted start bridge, venue signs and clock. Spielberg retains its own braking boards. Shared paint uses the captured rear view orientation and key light. Stabilized dry and wet shadows and refreshed distant shadows on major camera cuts. Added F3 timings for separate GPU passes where supported.

Type checking and 58 focused tests passed, including 152 bridge fits, 608 asset selections, projection and camera math and simulated timer results. The browser check covered the earlier Spielberg pilot only. No timing claims for the rollout, production build, deployment or change to the original estimates.

**Next checkpoint** — Check the new lighting, wet reflections, sign placement and F3 on hardware. Sustained 8.3 ms performance, multiplayer, unique landmarks, full lighting bakes and release validation remain open.

## 2027-01-02 · Friends’ preview

The user approved a separate GitHub test branch, `experiment/friends-preview-20270102`. This preview covers items five and six of the [planning snapshot](../PROGRESS.md). It includes the existing unshipped race, car, replay, weather and environment work. The classic 240 Hz handling remains the default. The optional Jolt contact experiment stays on this experiment branch. Runtime models and credits are included. Private references, raw clips, editable sources and test captures stay local.

**Shadows and geometry** — The [graphics record](graphics-progress.md#rb22-shadows-and-spectator-detail) covers the original oval and depth error, the corrected contact and moving shadows, the initial grid budget failure and the repeat after spectator culling. Six full-resolution Medium asset grids passed the existing caps. The first lint pass flagged three assignments inside expressions. The graphics systems now use a shared seeded generator with their original seeds.

**Local verification** — Type checking, 60 focused checks and `npm run verify` passed, including lint, all 129 automated tests and the production build. All 11 Chrome scenarios in `npm run matrix` passed with the game on loopback port 4173 and the development parity check on 5197. They included an eight-car lap, podium, replay, two independent clients racing by invitation, six circuit starts, accessibility and neural drivers. Additional checks passed for asset delivery, simulated gamepad, touch, fullscreen, the unpacked extension, Python and C++ controller simulations, Gym, local training resume and cancellation, a neural room and 1,000 model parity cases.

**Multiplayer** — A 240-second local run of `npm run soak` with eight clients, 2% simulated loss and 50, 150 and 300 ms round trips accepted 32 finishes in four completed rounds. Each included one reconnect. A fifth round was in progress at cutoff. There were zero replica mismatches. Of 9,542 server tick samples, 15 exceeded 16.67 ms. The 95th percentile was 4.45 ms and the maximum was 89.68 ms. The stress harness includes extra bots beyond the regular eight-seat limit. See the local `artifacts/soak-short.json` report.

**Open** — Run a [real internet race](playtest.md) from separate networks and validate a hosted server. Automatic deployment is off. Physical phones, high-refresh hardware, sustained frame times, wet reflections over crests, longer replays and venue-specific lighting and landmarks still need work. The snapshot percentages remain historical estimates.

## 2027-01-02 · Friends’ preview hosting and browser checks

The [first GitHub run](https://github.com/venkatesh-kn-12/RRC_Game-/actions/runs/53257232071) passed verification and Docker Compose. All three Linux browser jobs failed on missing F3 samples. Chromium and WebKit also timed out in the garage and Firefox reported an error on invite navigation. See the [timing changes](graphics-progress.md#slow-browser-timing-in-the-friends-preview). A suspended audio context can now handle cancellation when the browser leaves a page.

**Local repeat** — Type checking, 74 focused checks, lint, 129 tests and production build passed. Chrome repeated the race, replay, invitations and six-course budget checks. WebKit completed the race and replay with the software-runner viewport settings. Firefox completed a two-client room, invitation and race. These Windows checks used the local production build. Linux CI and hosted checks are separate.

**Hosting** — The existing Render Blueprint and its single web service both followed `main` at inspection. The previous live commit was `f930324`. The [preview configuration](../render.yaml) selects `experiment/friends-preview-20270102` with automatic deployments still off. Review the Blueprint plan, verify the live commit and test a room on the deployed build before sharing. Keep the real-device and separate-network checks open.

## 2027-01-02 · Friends’ preview live

The approved Render sync changed one service branch and deployed [42f0a7c](https://github.com/venkatesh-kn-12/RRC_Game-/commit/42f0a7ceb9a823686cea81fd04db1d268d18218d) to [ApexLab](https://apexlab.onrender.com). The Blueprint and service follow the preview, and this release enables automatic deployments for later commits on the preview branch. GitHub main stayed at `f930324`. The GitHub archive matched all 334 tracked files. Private artwork and captures remain local.

**Release checks** — [All five GitHub jobs](https://github.com/venkatesh-kn-12/RRC_Game-/actions/runs/53274317545) passed, including verification, Docker Compose and eleven scenarios each in Chromium, Firefox and WebKit. Each engine also passed the simulated wheel, export and benchmark controls. The deployed health endpoint, client assets, [visual check](graphics-progress.md#hosted-preview-checks), full race and replay passed in Chrome. Two browser sessions on one computer tested room code entry, leaving, rejoining by invitation, host controls, readiness and driving past 80 km/h over the hosted connection.

**Next checkpoint** — For checklist item six, run a full eight-driver race over separate networks, test a reconnect and compare results. Check physical phones and high-refresh screens. Items two, four and five still need longer replay review, venue-specific detail and wet driving checks. No new completion percentage has been measured.
