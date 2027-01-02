# ApexLab graphics progress

Updated 2027-01-02 · Three.js 0.180.0 · WebGL 2 · TypeScript · Vite

**Current checkpoint** — Review the [opening films](video.md#the-two-films) in both orientations and the [trophy lift](previews/films/podium.png) after a three-car finish. The [RB22 shadow and spectator checks](#rb22-shadows-and-spectator-detail), physical phone tests and sustained 8.3 ms target remain open. See the [milestone log](project-progress.md) for the original estimates.

## Multiplayer motion, garage exit and victory cameras · 2027-01-02

- [Both new video edits](video.md#the-two-films) include an animated spectator close-up and an 8.6 m drive through the garage opening. Verified all 288 frames decode at 24 fps in both review and silent runtime MP4s (1280 × 720 and 720 × 1280). Runtime sizes are 5,541,942 and 4,865,563 bytes. Invitation links now retain the opening. A new multiplayer start offers each participant the pre-race film and Skip independently.
- Local Vite, Chrome 159.0.8154.113, Intel Iris Xe via ANGLE D3D11. Two 920 × 560 clients on one machine, Short Oval, Clear, Medium, two drivers and two Hard bots. The guest received one delayed snapshot every six packets, skipped the film and waited while the host watched. Both reached the first red and exceeded 80 km/h. Pause → Graphics changed the host to Low and a 60 Hz limit without restarting. The host sample includes this change. Host 381 frames, guest 389 frames, median 33.3 ms each, 95th percentile 50.0 and 50.1 ms. These are short local samples with both windows rendering. No matched before/after benchmark or guarantee of 60 FPS. Evidence in `artifacts/room-check-1798910703271/`.
- Same browser and GPU, solo Short Oval, Medium at 880 × 500, 651 × 370 internally. The ordinary finish reached the podium after 5.052 s. The final burnout pass measured 4.996 s to the stage and 1.001 s from full visibility to lift. Reviewed overhead, kerb, spinning rear tyre, smoke cover, chest pose and lift. Evidence in `artifacts/film-check-1798910793197/` and `artifacts/film-check-1798911024387/`. These supersede the earlier timings.
- Next check is a remote room on separate machines, including the reported RTX 2050, with sustained racing, traffic and network variation. Physical phone video, in-race graphics controls and supplied visor redistribution rights remain open.

## Site opening, new grid cut and victory stop · 2027-01-02

- Night run now plays once per ordinary visit or refresh while the game fetches the car and selected graphics. The garage, circuit menu and restart paths use a progress screen. Reduced motion and direct room joins bypass the opening.
- [Garage to grid](video.md#the-two-films) now uses two 12-second, 24 fps H.264 edits (1280 × 720 and 720 × 1280). The runtime encodes are approximately 3.1 and 2.8 MiB. The supplied closed-visor detail sits between four shots captured with the game camera rig and full-detail car. Both versions cut away to the front wheel, so no cockpit entry appears. FFmpeg decoded all 288 frames in each review and runtime export. The pre-race shader applies paint, helmet and weather colours. Circuit and field remain live. The fallback uses the same cuts.
- First local Vite run in Chrome 159.0.8154.113, Intel Iris Xe via ANGLE D3D11, Clear, Medium, Short Oval. Desktop 1024 × 600 with a 757 × 444 buffer. A one-car Quick Race reached first red 610 ms after camera settlement and podium start 3,032 ms after the flag. Checked the three-quarter slide, smoke, trophy and return from Highlights. Results and Highlights retain the actual race poses. This pass measures presentation timing, not sustained FPS.
- Touch emulation covered portrait 390 × 844, refresh, blue paint, rotation to 844 × 390 and Skip into Time Trial (624 × 288 buffer). The first pass showed tyre clipping on a tall phone and a late first video frame. The player now fits the complete picture and primes the decoder while preparing graphics. Evidence in `artifacts/film-check-1798907240978/` and `artifacts/film-check-1798907912931/`.
- Follow-up desktop check with two Hard rivals in the same conditions confirmed the car request during the opening, both local video requests, a first video draw 119 ms after the initial shot event and the first red 477 ms after the settled camera. Reduced motion went directly to the menu. Evidence in `artifacts/film-check-1798908554892/`.
- Next review covers the new edits on physical phones, perceptual timing, multiplayer synchronization and confirmation of the supplied insert's distribution rights. No new model or handling changes in this pass.

## Opening films and podium · 2027-01-02

Earlier pass. The site opening, camera handoff and winner timing above supersede the original sequence.

- The red night loop ends when graphics are ready. The skippable garage scene adapts to the event and runs before local starts. [Four review films](video.md#the-two-films) passed full decoding at 24 fps in 1280 × 720 and 720 × 1280. These are offline renders with sound. The game uses a compact loading video and a live garage scene.
- The podium starts on the finish frame. The winner raises the original gold cup using both hands. Both runners-up turn inward and clap at different times. Reduced motion shows the raised pose. The stage includes the winning car and three distinct helmeted drivers for a full field.
- Blender 5.3.1 checks covered the [front](previews/films/award-front.png), [side](previews/films/award-side.png), [three-quarter angle](previews/films/award-three-quarter.png) and [full stage](previews/films/podium.png). The first bowl overlapped the visor and the centre panel crowded the raised cup. The final pass raised the bowl by 72 mm and the panel by 200 mm. The cup ranges from 1,444 to 5,476 triangles across four tiers.
- All four packed tiers passed validation. The [motion test](../tests/celebration.test.ts) sampled 121 poses per tier over two seconds. Each hand stayed within 35 mm of its grip, the cup rose over 570 mm and both claps repeated. Driver and stage together weigh 193,968 bytes at Low and 343,088 bytes at Ultra.
- Local production preview in isolated Chrome 159.0.8154.113 on Intel Iris Xe via ANGLE D3D11, Medium, Clear, Short Oval. At 1024 × 600 with a 757 × 444 drawing buffer, a three-car Quick Race ran through eight shots, the live countdown and a 30.967 s auto-driven lap. The winner held the cup overhead with both runners-up visible and clapping. Highlights returned to the raised pose. The close tracking shot crops the top of the helmet in landscape.
- Chrome touch emulation at 390 × 844 showed the portrait loop and blue single-car Time Trial. Rotation to 844 × 390 kept the captions and Skip button accessible. Tapping Skip reached the live grid at 624 × 288 internal resolution. Both video requests returned HTTP 200. No page or console errors. Local evidence is in `artifacts/film-check-1798902459188/`. Physical phone checks, reduced motion, online timing and sustained FPS remain open.

## How to maintain this file

Keep this as the project record for graphics work. Update the relevant rows and the checkpoint after each pass. Add the tested build, device, browser, viewport, actual render size, sample duration, field size, visibility and links to evidence. Keep failures and repeats. Record the next decision and whether anything was published. Local screenshots under `artifacts/` are ignored by Git. Keep the summary and reproduction commands here in the repository.

Historical estimates were 50–55% after Sunset and 55–60% after Night. The later [planning snapshot](../PROGRESS.md) and [milestone log](project-progress.md) track the shared rollout. No measured completion percentage is available.

## Roadmap

| Pass | State | Scope and remaining work |
| --- | --- | --- |
| Runtime graphics | Implemented | Auto, Low, Medium, High, Ultra and Custom. Per-device settings, benchmark, contextual warnings, per-tier downloads, cache, progress, phone memory limits, WebGL recovery, touch layout, FPS meter, F3 and Ultra photo. Test on physical phones. |
| RB22 and cockpit | Implemented with limits | Blender, PBR, KTX2, Meshopt, opponent LODs, animated wheels, steering, gauges, unbranded markings and player #12. The cockpit uses reference photos. A verified cockpit scan is still missing. |
| [Clear](clear.md) | Shared | HDRI clouds, heat shimmer and scanned asphalt. Spielberg retains its authored Turn 1 strip. |
| [Sunset](sunset.md) | Shared | Low sun, warm probe, tree transmission, longer shadows and optional depth-based shafts. |
| [Night](night.md) | Shared | Lamp pairs follow each lap, with 90 at Spielberg. Relit sky, reflections, diffuse pools and filtered LED panels. High and Ultra add two local lights. Ultra and Custom support bloom. |
| Rain | Shared, live modes measured | Wet asphalt, ripples, GPU streaks, spray, sky and ridge reflections, overcast lighting and grading. Screen-space capture requires spare GPU time. |
| Smoke | Revised after appearance approval | Volumes in dry driving and replay use per-wheel slip, force, temperature and speed. Check the new thresholds in traffic. |
| Chase camera | User drove and approved | Spring follow, corner anticipation, speed FOV, load and kerb movement, high-speed vibration and clearance checks. |
| Replay | First pass in review | Director, TV, kerb, wheel, onboard, drone and free camera. One-lap finish, overtake replay and results return checked. Longer races and shot obstructions remain open. |
| Audience and grandstand | Spielberg approved, 38 layouts fitted | Eight bases, three viewing distances, four quality levels and four environment themes. Per-bay culling and projected spectator detail passed the six-course grid check. |
| Environment | Shared bridge | All 38 layouts have a running clock, two synchronized light banks and circuit signs. More venue-specific buildings, landmarks and vegetation remain open. |
| Driver and podium | Motion review due | Closed visors, three suit colours, stepped podium, parked winning RB22, immediate trophy lift and applause. Liquid spray remains deferred. |
| Circuit rollout | Shared features checked on 38 layouts | Automated pack, geometry, lamp, camera and smoke checks. Local landmarks, exact braking marks and boards are venue-specific. Remaining layouts need visual and timing checks. |
| Performance and release | Friends’ preview live | [Hosted checks](#hosted-preview-checks) passed. Measure sustained laptop performance and effect costs. Verify high-refresh displays, physical phones and multiplayer across networks. |

## Rendering checklist

| Feature | Current coverage |
| --- | --- |
| Detailed geometry, PBR, normals, compression | Shared RB22, roads, stands, crews and audience use Blender assets, LODs, Meshopt and KTX2 where applicable. Player geometry stays at full detail. See [ASSETS.md](../ASSETS.md). |
| Photogrammetry | CC0 Asphalt 030 reduced for the web. Further scanned environment assets remain open. |
| Lighting and shadows | Shared RB22 contact texture on all tiers, live car shadows in the nearby dry pass, two stabilized road cascades on higher tiers and wet shadow stabilization. Full venue-specific baked global illumination remains open. |
| Paint, lights and reflections | Key light tint on clearcoat and flakes, emissive rear light and a live reflection aligned to the captured rear view. Night adds trackside lamps. Dynamic reflections outside the rear camera’s field remain open. |
| Road relief | Parallax occlusion inside 12 metres on detailed dry road and kerbs across all layouts. |
| Adaptive quality | Auto reduces resolution, reflections, atmospheric effects including rays and haze, shadows, particles, then vegetation distance. It recovers in reverse. Motion blur stays optional and off by default. |

## RB22 shadows and spectator detail

2027-01-02 · Local Vite and production builds of the friends’ preview. Headless Chrome 159.0.8154.113 on Intel Iris Xe via ANGLE D3D11, Three.js r180. The [hosted repeat](#hosted-preview-checks) followed the local checks. Screenshots are local and excluded from Git.

The old ellipse extended beyond the RB22 wheels. Clear weather also used a depth bias of about 51 cm along the light ray, which lost low parts. The [new contact mask](../src/carShadow.ts) projects the fitted mesh at rest, including four tyres, into one shared 256 × 128 texture. It replaces five player contact draws with one. The steering and suspension affect the live directional shadow. Low, Medium and disabled dynamic shadows retain only soft contact. The mask itself does not change with steering or suspension.

Dry dynamic shadows use filtered depth comparisons with about 2 cm of depth bias. The near map covers 44 m horizontally at 1024 pixels. It draws moving shells, wings and wheels each frame. From 15 to 20 m, the road blends to the less frequent scenery map, avoiding shadows trailing distant cars. Rain includes the same parts in its live shadow map. The translucent time-trial ghost casts no solid shadow.

**Appearance checks** — At Spielberg, use Chase, one car, no intro or racing line, 896 × 504 at High. Compare Clear and Sunset immediately after lights out. The Clear comparison shows open space outside the tyres and a distinct wing projection. Sunset extends toward the left. See local [before](../artifacts/shadow-check/before.png), [after](../artifacts/shadow-check/preview.png) and [sunset](../artifacts/shadow-check/preview-sunset.png) captures. Four-car throttle and steering checks also covered Clear Low at 573 × 322 internal and Rain and Night High at 896 × 504. Opponents moved in and out of view. The Night run ended against a barrier. These are short visual checks, with overlapping local tests, unsuitable for FPS comparisons.

**Geometry** — The first Sierra Crest Chase test exceeded the 550,000-triangle check. A read-only draw breakdown counted 1,128,220 triangles including 717,456 for the stand and crowd. Giving each bay a separate bounding volume and selecting animated spectator cards by visibility and projected size reduced the same grid to 468,954 triangles, including 58,190 for the stand and crowd. The player mesh was unchanged. Chrome at 1280 × 720 with Medium rendered at 947 × 532. The production browser run reported 469k triangles, 128 draws and 33 MiB. F3 showed 8.5 ms GPU in one window. This does not establish sustained timing.

The [six-course test](../tests/courses.ts) selects Medium assets at 100% using Custom to keep a fixed 1366 × 768 buffer. The regular Medium preset uses 74%. Initial eight-car grids measured 439,837 triangles at Melbourne, 354,577 at Monaco, 428,974 at Sakhir, 412,963 at Singapore, 436,524 at Suzuka and 452,587 at Spa. Driver view shows part of the field. All six passed the existing triangle, draw and texture limits at the start and under acceleration. See [contact tests](../tests/rb22.test.ts), [caster tests](../tests/trackLight.test.ts) and [crowd tests](../tests/grandstand.test.ts).

### Slow browser timing in the friends’ preview

On [GitHub’s Linux runners](https://github.com/venkatesh-kn-12/RRC_Game-/actions/runs/53257232071), all three software WebGL engines reached the first Melbourne acceleration with a blank F3 readout. The game discarded the whole measurement window on every frame over 150 ms. It now resets on a visibility change, pause or context restoration and counts slow visible frames. The course test waits for both speed and an actual draw report. Grid, draw, triangle and texture limits are unchanged. The garage test checks both selected liveries and uses a 960 × 540 viewport on software runners. Repeat on the hosted build and physical devices before treating any run as a sustained performance result.

### Hosted preview checks

2027-01-02 · [Render preview](https://apexlab.onrender.com) at [42f0a7c](https://github.com/venkatesh-kn-12/RRC_Game-/commit/42f0a7ceb9a823686cea81fd04db1d268d18218d). Chrome on the same Intel laptop reproduced the contact and wing shadows at Spielberg, solo, Clear, Chase, High, 896 × 504, ten race frames sampled for the capture. Compare [before](../artifacts/shadow-check/before.png) and [live](../artifacts/shadow-check/live.png) in the [local report](../artifacts/shadow-check/ApexLab-preview.html). A separate hosted Chrome run finished the race and replay on Auto Medium, 1280 × 720 viewport and 947 × 532 buffer. Its F3 window showed 128 draws, 469k triangles and 33 MiB. This is a functional check. Sustained performance, banked wet sections, longer replays and physical devices remain open.

## Spielberg start lights

2027-01-02 · Landmark pilot on one circuit. [Driver-height view](../art_source/references/gantry/driver.png) · [Front, side and three-quarter views](../art_source/references/index.html#gantry) · [Assets and licence](../ASSETS.md#spielberg-start-light-gantry).

Blender 5.3.1 Cycles, five samples, 640 × 290 landscape and 256 × 384 side views. The first front and oblique checks showed trim over the letters and gaps at the lens housings. Moved the trim, closed the gaps and adjusted the suspension brackets and end panels in one fix round. The studio approach view uses the front-row offset at 1.01 m eye height. Its clock shows sample digits. The game clock uses elapsed race time and seeks with replay. The geometry follows the game’s straight and is not a venue survey.

The default eight-car grid exposed a sightline problem. In Driver view the halo blocked four of five central signals. The second Blender fix split the signals into two synchronized banks and moved the clock left. The landscape countdown now sits higher on Spielberg. The cockpit camera and physics are unchanged.

The initial isolated Chrome check at 1366 × 768 in Clear with eight cars and the intro skipped passed in Driver and Chase. WebGL visibility queries detected the sign, clock and all five signal groups. Each group reached red and the countdown cleared the sign on that grid. The queries could not establish digit legibility or visibility of each lamp. Type checking, the [pack check](../tools/pack-gantry.mjs) and 35 focused tests passed on the Spielberg pilot.

**Motion blur** is an optional speed-dependent texture effect on nearby dry road and detailed kerbs. The setting defaults off. Reduced motion and the automatic atmosphere cut suppress it. Clear, Sunset and Night share it on all layouts. Rain, the car, scenery and HUD have no full-frame blur. Settings saves the toggle across reloads. Race Setup shows it directly below Circuit and its hint changes with Rain. The [earlier Monza comparison](#effect-timings) did not isolate a reliable cost.

**One-time screenshot check, 2027-01-02.** Local Vite, isolated Chrome 159.0.8154.113, Intel Iris Xe via ANGLE D3D11, High, Clear, 1024 × 576 viewport and drawing buffer. At the eight-car grid the Driver halo obscured part of the bridge but the left bank was visible. Solo Chase exposed an overlap with the launch prompt on the front row. Moving the countdown below the bridge for the front rows in landscape cleared both banks, the clock and the sign in the repeat. The cockpit camera stayed unchanged.

Two solo Chase launches used W from the grid with the intro off. The captures show 150 km/h on and 152 km/h off at about 3.9 seconds. The clock reached four seconds. The peak road blur uniform was 0.01452 on and zero off. The visible difference was subtle. No browser or asset errors were recorded. These short checks do not establish sustained FPS or GPU cost. Local files under `artifacts/gantry/` include `setup-check.png`, `grid-Driver.png`, `grid-Chase.png` (overlap), `grid-check-Chase.png` (corrected) and `blur-on.png` / `blur-off.png`. The one-time permission ended before the rollout.

## Bridge and lighting on 38 layouts

2027-01-02 · All 38 layouts now select one [Blender bridge](../ASSETS.md#spielberg-start-light-gantry) at the requested detail level. The other 37 use local names and theme colours. The supports follow the start direction and the middle span expands on wide circuits. The original fascia and Turn 1 braking boards stay at Spielberg. Race, replay and Ultra photo use the same fitting code. This is a shared structure, with individual landmarks still to come.

[Geometry checks](../tests/gantry.test.ts) cover 152 fits and the original lens dimensions. The Medium lens has ten sides, so its height and width differ slightly. An initial check for equal dimensions failed. Comparing each tier against its own source verifies that fitting preserves the exported shape. The [pack selection test](../tests/circuitGraphics.test.ts) covers 608 layout, tier and weather combinations.

[Lighting checks](../tests/trackLight.test.ts) cover rear-view reflection projection with multiple viewing angles, the paint shader setup, shadow alignment and replay cuts. The paint now uses the active directional light colour and strength. Dry and wet maps align to the light’s texel grid. A large viewpoint jump can refresh the far cascade early. Ordinary far updates still run every fourth draw.

**F3 GPU timings** — [Separate queries](../src/passTimer.ts) measure active cascades, rear view, live rain capture and main rendering with post-processing. Values are contributions in milliseconds per sampled frame over the reporting window, including zero for skipped passes. The rear view includes mirrors. Wet shadow work and shader effects such as blur are included in the main draw. Sampled frames differ from the whole-frame timer used for adaptive quality, so the numbers may differ from its total. Devices without timer support retain the unavailable reading. No hardware timings were collected for this pass.

Type checking and 58 focused tests passed. No additional browser checks, build or deployment. Next review the signs on a narrow and a wide layout, lighting changes during a camera cut and F3 during sustained runs. The 8.3 ms requirement remains unverified.

## Shared graphics on 38 layouts

2027-01-02. The [coverage script](../tests/circuitGraphics.test.ts) checks all 608 combinations of 38 layouts, four conditions and four texture tiers. All 456 dry cases request one HDR and one material pack. The 152 rain cases use the dedicated wet surface. Race and Ultra photo use the same selection. Shared assets retain their original Spielberg filenames. Each circuit supplies its own road geometry, curvature, bank, elevation, kerbs and light positions. A first spacing check found 18 tracks with light pairs about 40 m apart, within the 43 m fade. Spreading whole pairs around each lap corrected the overlap. Timing checks are limited to the tracks listed below.

The [smoke tests](../tests/tyreSmoke.test.ts) use the signed wheel ratio calculated along the rolling direction. A lock-up needs over 40 km/h, at least 70% braking and 30% underspeed. Powered rear spin needs under 120 km/h, over 70% throttle and over 25% overspeed. Base longitudinal demand rises linearly from 25% to 75% slip. A lateral slide is independent, above 60 km/h with high tyre force and over 8° of measured tyre slip. It reaches quarter demand at 15° and full demand at 20°. Both routes need loaded dry tarmac contact. Heat scales the result about the simulation's 92 °C reference and the wake inherits car velocity before drag slows it.

These are ApexLab visual settings. [Formula 1's lock-up explanation](https://www.formula1.com/en/latest/article/f1-glossary-k-o.6g2hrWHA2pyxbXoe8FT9Db) and [Pirelli's tyre temperature discussion](https://www.pirelli.com/global/en-ww/race/racingspot/seeing-through-the-window-50931/) explain the mechanisms without prescribing universal smoke thresholds. The assisted setup limits longitudinal slip to 10%, so normal launches and braking stay clear. The previous assisted rear turn peaked near 5° and now stays clear too. The unassisted test fixture verifies both longitudinal triggers. No handling change.

## 2027-01-02 · Podium and circuit coverage

The first reference guided the standing pose, charcoal and cyan on the left, navy in the centre, red on the right and the car across the foreground. Blender 5.3.1 checks covered the driver and podium from the front, side and three-quarter views. Corrections moved hands clear of the visor, refined suit piping, separated the dark suits and widened the framing to include both wings. [Front view at 640 × 410](../art_source/references/celebration/podium.png) · [Other angles](../art_source/references/index.html#celebration) · [Sources](../ASSETS.md#helmeted-drivers-and-winners-podium).

One helmeted MPFB rig supplies the driver and crew, with scripted crew movements. The podium uses up to three entrants with independent poses. The winner opens both arms after the group pose. Reduced motion holds the group pose. The game reuses the winning car and loads one pair of driver and stage GLBs, 154,604 to 286,392 bytes by quality.

- The [circuit check](../tests/circuitGraphics.test.ts) covers 38 layouts × 4 conditions × 4 quality levels. With ceremonies enabled, all 608 combinations select the car, stand, crowd, paddock and podium assets. Each dry grid also passed smoke and chase/replay camera checks. Spielberg retains its local braking boards, scanned surface and sky packs for dry conditions and its detailed night lights.
- The [ceremony check](../tests/celebration.test.ts) loads all four Meshopt pairs, checks opaque visors, independent poses and KTX2 headers, and checks framing at four screen sizes. Type check, pack validation and 49 focused tests passed. These checks do not measure GPU texture decoding, gameplay appearance or FPS. No browser run, build or deployment for this pass.
- Next review the front pose, results panel clearance, victory gesture and replay return in a race with at least three cars. Device timings and visual checks away from Spielberg remain open.

## Effect timings

2027-01-02 · Local Vite and headless Chrome 159.0.8154.113 · Intel Iris Xe via ANGLE D3D11 · 1280 × 720 viewport · eight cars, automated chase view. Visibility of all eight was not verified. No screenshots. GPU time, CPU callback time and display intervals overlap. The 8.3 ms render target is independent of the 60 Hz presentation interval. These are short samples on one device. No release build or deployment.

### Monza

[Fixed runs](../artifacts/effects/dry-23-1798859112419.json) used Custom with High textures and a 1280 × 720 render buffer on battery. Each run sampled four seconds after twelve race frames. Clear uses incremental measurement switches. The baseline uses fallback materials and regular car settings, so the sky comparison includes other changes. Negative differences reflect run variability or changed rendering paths. They do not establish savings. Per-feature numbers are estimates from adjacent passes, not stand-alone GPU timings.

| Condition and change | Frame ms | CPU ms | GPU ms | GPU difference ms |
| --- | ---: | ---: | ---: | ---: |
| Clear fallback | 16.66 | 6.40 | 13.58 | — |
| HDR sky | 16.67 | 5.68 | 10.16 | Mixed changes |
| Detailed surface and kerbs | 16.67 | 6.38 | 9.96 | −0.20 |
| Paint | 16.74 | 6.51 | 9.80 | −0.16 |
| Player reflection | 16.67 | 6.99 | 10.85 | +1.05 |
| Heat haze | 16.66 | 8.60 | 10.04 | −0.81 |
| Cascaded shadows | 16.88 | 10.84 | 11.96 | +1.92 |
| Optional motion blur | 17.69 | 11.89 | 11.64 | −0.32 |
| Sunset | 17.24 | 11.07 | 12.86 | — |
| Sunset with rays | 17.62 | 11.15 | 13.62 | +0.76 |
| Night | 17.02 | 11.11 | 13.17 | — |
| Night with bloom | 18.77 | 12.23 | 13.62 | +0.45 |

The [particle comparison](../artifacts/effects/particles-23-1798859674151.json) used the same buffer and four-second intervals on mains power. The first attempt stopped after the [control run](../artifacts/effects/particles-23-1798859583216.json) because a test row contained only one car. The repeat supplied all eight entries and held both rear smoke channels of car one at maximum through the replay input. This is a stress test. The automatic pilot did not have to slide. Rain toggled streaks, tyre mist and ripples together. The small negative rain difference is inconclusive.

| Monza comparison | Frame ms | CPU ms | GPU ms | GPU difference ms |
| --- | ---: | ---: | ---: | ---: |
| Clear, normal | 16.67 | 5.85 | 10.39 | — |
| Sustained two-tyre plume | 19.04 | 5.61 | 16.92 | +6.53 |
| Rain, particles off | 16.67 | 4.31 | 12.45 | — |
| Rain, particles on | 17.02 | 3.00 | 12.26 | −0.19 |

[Auto](../artifacts/effects/auto-23-1798859384732.json) selected Medium on battery. Two 12-second runs measured the following results. Both varied resolution. Only Clear met the GPU target on average. Neither met it consistently.

| Condition | Final buffer | FPS | Mean frame ms | Mean GPU ms | GPU p95 ms |
| --- | --- | ---: | ---: | ---: | ---: |
| Clear | 729 × 410 | 60.0 | 16.67 | 7.69 | 11.79 |
| Rain | 665 × 374 | 56.0 | 17.86 | 9.38 | 12.73 |

### Spielberg rain

[Rain measurements](../artifacts/effects/rain-18-1798858998563.json) used the same fixed settings on battery. Two four-second runs per mode in forward and reverse order. Both live modes captured at a 512-pixel long edge. The test checked the active shader mode. The timing comparison does not settle image quality.

| Reflection mode | Mean frame ms | Mean GPU ms | GPU cost over sky ms |
| --- | ---: | ---: | ---: |
| Sky | 22.55 | 15.13 | — |
| Screen-space | 27.33 | 20.20 | +5.07 |
| Planar | 31.65 | 22.94 | +7.81 |

Sky is the initial response on all tracks. With reflections enabled, normal racing can try screen-space after three one-second windows with CPU and GPU work below 60% of the 8.3 ms target. A missing timer or an overrun returns the race to the sky. Planar stays available for controlled comparisons. The [benchmark](../tools/effect-benchmark.mjs) accepts `dry 23 4`, `rain 18 4` and `auto 23 12`. Further checks include hardware at 120/144 Hz, stable mains power, visual comparisons and sustained driving. Material costs shared between effects remain unisolated.

## Performance record

Targets are 60 FPS on the HP 15s i5 with Iris Xe and 120 FPS at 1080p High on an RTX 4060-class laptop. The second target and physical phones are **untested**. Keep the 240 Hz simulation unchanged. Never reduce High or Ultra because of the development laptop. Normal grids stop at eight cars, including multiplayer. Twenty cars are reserved for measurement.

**Sunset baseline** — Local Chrome on Intel Iris Xe, eight cars, cockpit, partial field. At a 1366 × 768 viewport the built-in 12-second test measured 33.9 and 35.3 FPS on Low (874 × 491), and 59.9, 59.5 and 32.6 FPS on Medium (1010 × 568). Stable 60 FPS is unresolved. At 1920 × 1080 High a 10-second drive measured 45.4 FPS, 22.0 ms per frame. The separate six-second High studio test with all cars visible measured 59.7 FPS solo and 53.0 FPS with 20. The charging state changed during effect comparisons. Do not treat those differences as isolated costs.

Local reviews are in `artifacts/clear/review.html` and `artifacts/sunset/review.html`. See [Sunset test commands](sunset.md#testing). Follow the [testing rules](../AGENTS.md#token-and-testing-rules) after rendering changes. For requested browser benchmarks, include a full-grid launch in existing Rain and matching one-car and 20-car renders. Separate CPU submission, GPU timer samples and actual presentation intervals.

### First-use smoke timings

**2027-01-02** — The user approved the smoke appearance. The first visible plume previously switched the main scene to a depth render target for the first time. Seven new car and track shader programs took 562 ms in the measured scene draw. The composite and smoke passes added 106 ms for two more programs. The game now prepares those passes on the first grid frame. Zero smoke instances keep the grid clear. Preparation runs again after graphics context restoration. Rain and particles-off modes skip smoke preparation.

Each run used a fresh headless Chrome 159.0.8154.113 session, Intel Iris Xe with ANGLE D3D11, local Vite source, Three.js r180, 864 × 486 viewport and drawing buffer, Clear High, Spielberg and one visible player in chase view. Hold W from the grid, then hold A at 31 m/s. The sample starts at the first visible plume and covers 30 consecutive smoke frames, or 29 frame intervals. The local [timing script](../artifacts/tyre-smoke/timing.mjs) recorded frame timestamps, render passes and new program counts without screenshots.

| Local evidence | New programs during slide | Longest gap | Sample duration | Mean FPS |
| --- | ---: | ---: | ---: | ---: |
| [Before](../artifacts/tyre-smoke/cold-before.json) | 9 | 666.7 ms | 1,133.3 ms | 25.6 |
| [After](../artifacts/tyre-smoke/warm-after.json) | 0 | 16.9 ms | 483.6 ms | 60.0 |
| [Repeat](../artifacts/tyre-smoke/warm-repeat.json) | 0 | 16.9 ms | 483.4 ms | 60.0 |

The extra passes occupied about 0.85 s and 1.16 s during grid preparation. Subsequent clean frames skipped both the composite and smoke passes in both runs. No browser errors. The [focused tests](../tests/tyreSmoke.test.ts) cover clean frames, existing bloom, reset, context restoration and render-state recovery. The measurements cover a short first slide only. No sustained FPS claim, power-state control, physical phone or full-grid measurement. No build or deployment.

**Next checkpoint** — Review the first slide and automatic replay cuts in a normal race with other cars. Check for any extra loading delay on the target device.

### Smoke comparison and replay

**2027-01-02** — Local Vite source, Three.js r180, headless Chrome 159.0.8154.113, Intel Iris Xe via ANGLE D3D11, 864 × 486 viewport and drawing buffer, Clear High, Spielberg, one player in view. Real throttle and steering input, with a local read-only observer for timing and camera data. No shader or page errors. No build or deployment.

The original threshold missed the assisted rear slide. The updated effect uses lateral scrub at high tyre usage and drive demand. The shader integrates 3D density through overlapping volumes stretched along the wake. High and Ultra also estimate shading from density above each sample. This is a procedural effect. The supplied photo guided colour and shape. No flames or livery were copied.

| Local image | Observation | Live steering sample | Longest frame gap |
| --- | --- | ---: | ---: |
| [Before](../artifacts/tyre-smoke/before.png) | Almost invisible at 128 km/h | 31 frames in 1.617 s | 950 ms |
| [Round 1](../artifacts/tyre-smoke/pass1.png) | White trails, overbright and too uniform | 41 in 1.467 s | 800 ms |
| [Round 2](../artifacts/tyre-smoke/pass2.png) | Clearer rear wing, more depth and irregular edges | 34 in 1.650 s | 983 ms |
| [Kerb check](../artifacts/tyre-smoke/kerb.png) | Side view exposed a low plume before the last adjustment | 32 in 3.000 s | 2,017 ms |
| [Round 3](../artifacts/tyre-smoke/replay-final.png) | Low trail and lifted rolls above the wing, paused near 3.51 s | 71 in 4.783 s | 3,183 ms |

The first three captures used the same left turn at 31 m/s. The two replay images used right turns starting at 31 and 29 m/s respectively and different playback instants. The timings refer to live steering before retirement. The median frame interval was 17 ms on each run. Stalls followed the first visible smoke draw. The last live sample averaged 14.6 FPS including stalls. The HUD reading of 60 FPS excludes long intervals. This is a short diagnostic with varying inputs and unrecorded power conditions. Sustained performance and the cause of the stalls are unverified.

**Replay** — After chase approval, the director gained close passes involving the player, player impacts and the finish. Select Highlights after finishing or retiring. Space toggles playback, C cycles shots and Escape returns to results. Scrubbing pauses and rebuilds the recent plume from recorded wheel demand. Free mode uses drag, WASD, Q/E and wheel zoom. The recording holds roughly 17 minutes 47 seconds at 15 samples per second, with interpolated poses. Wheels use estimated spin. The recording omits remote tyre telemetry.

**Checks** — Type checking and focused tests passed, including [smoke](../tests/tyreSmoke.test.ts) and [replay](../tests/replay.test.ts). Chrome exercised retirement, pause, quarter speed, shot switching, free movement, timeline seek, smoke reconstruction and exit. Only the kerb view was captured in replay. Full-race director events were tested with scripted data. Check scene obstructions, other tiers, touch, slow motion and traffic in a longer race. The podium visibility guard was added after the retirement check.

**Follow-up** — The final appearance was approved. The [first-use timing pass](#first-use-smoke-timings) preserved the visual settings.

### Tyre smoke · 2027-01-02

[Tyre smoke](../src/tyreSmoke.ts) uses wheel load, slip angle, wheelspin, speed and grip use from the existing simulation. Each trail starts at the tyre contact area, drifts, rises and fades. A procedural density field gives it a pale, uneven core and soft edges. The shader samples the scene depth to stop smoke at opaque surfaces. Rain keeps its existing spray. Impact sparks are independent.

Low and phones allow 40 puffs, Medium 88, High 160 and Ultra 256. Reduced motion lowers emission, lifetime and opacity. Disabling particles removes the effect. Clean driving without visible trails skips the smoke pass. The initial pass covered the live main camera. Replay support followed during visual review. Mirrors and remote snapshots have no dedicated smoke pass.

**Evidence** — Type check and [focused smoke tests](../tests/tyreSmoke.test.ts) passed, including 240 Hz wheel telemetry, 60 and 120 Hz emission schedules, simulated 20-car capacity checks and a mock renderer. The standalone graphics library lacked the required EGL entry point, so shader compilation remains unverified. No browser, in-game render, FPS sample, build or deployment in this pass.

**Driving review** — At Spielberg in Clear, use chase view with particles enabled. Compare a straight run with a hard slide, then follow traffic and check whether the road and cars remain readable. For F3 comparisons keep device, power, quality, resolution, grid, camera and sample duration fixed. Check Rain separately for spray.

### Chase camera and audience prerequisites · 2027-01-01

**Chase** — Settings → Chase camera controls distance, height, vertical FOV and shake. Speed adds up to 6° of FOV. Shake at zero disables kerb vibration and high-speed vibration. Reduced motion also removes spring lag, speed widening, load movement and corner lead. The barrier check uses the track ribbons and samples banked ground along the camera arm. It does not detect arbitrary scenery meshes. Cockpit, Top and replay behaviour remain unchanged.

**Checks** — Type check and six focused tests passed locally. The scripted Spielberg drive covers 32 simulated seconds at 240 Hz with one car and a camera update every four ticks. This is a simulation check without browser rendering. No measured FPS, hardware, resolution or visual clearance result. The next checkpoint is the user's drive.

**Art setup** — Installed MPFB 2.0.18 for Blender 5.3.1 and loaded the CC0 MakeHuman system pack through MCP. Verified the rig, weights and three local photos in `art_source/spielberg-references.blend`. The older control-rig ZIP was unnecessary once the three motion FBXs arrived.

### Spielberg spectator review · 2027-01-01

Used the Spielberg photos and one approved Meshy colour and clothing study. [Three clothed MPFB adults](../art_source/spielberg-spectators.blend) have individual expressions and retargeted Mixamo reactions. The saved scene contains three animated 52-bone rigs, 24 meshes and 25 packed images. All three hands changed position between frames 160 and 202. These clips cover two seated reactions and a standing cheer. Idle, applause, waving, jumping and phone filming still need dedicated motion.

Blender Cycles CPU, 424 × 452 portraits and 960 × 392 group views. Inspected front, side and three-quarter views through three rounds. Adjusted head direction, hand separation, expressions, fabric trim and shoulder weights. Eyes still look stiff, raised arms stretch the sleeves and collars, and some gestures overlap in the front view. The study aligns faces for comparison. Seating and sight lines remain untested.

| Preview geometry in triangles | Low | Medium | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| Budget per person | 800 | 2,000 | 4,000 | 8,000 |
| Arun | 730 | 1,952 | 3,926 | 7,870 |
| Imani | 748 | 1,981 | 3,939 | 7,873 |
| Luca | 714 | 1,971 | 3,930 | 7,872 |

All 12 exports passed structural checks for skinning, motion duration, Meshopt and KTX2. The user approved the portraits. The standalone study GLBs remain separate from the combined assets used below.

### Spielberg main grandstand · 2027-01-01

Blender 5.3.1 through MCP. Eight linked 24 m bays fill one 192 m section at the start straight. Each has a clear stair aisle, 340 seats, canopy trusses, dark rear panels, angled wire returns and fictional VELORA lettering. Dimensions fit the existing flat start straight and barrier offset. Architectural proportions are estimates from the photos. No changes to timing gates, barriers used by physics or other tracks.

The eight clothed MPFB bases include the three approved characters. The three uploaded victory clips informed the four sampled poses per base. Blender arm posing adds clapping, waving and a phone grip. Eli's jump adds vertical displacement. Near seats use detailed animated meshes, the middle uses simplified instanced vertex animation and the far rows use camera-facing frames from a transparent atlas. Each seat has a different phase, rate and response threshold. The existing race events boost motion at lights out, nearby position changes and the finish. Low uses the same reduced geometry at both nearer distances. Mirrors omit the new crowd.

**Visual review** — Inspected a 1024 × 768 atlas, then individual 896 × 448 Cycles views. Adjusted the jumper's clearance, shoes, hair transparency and trouser colour. Compared the 0.824 m eye-height view with the Spielberg photos, toned down the upper rail reflections and added the local CC0 asphalt scan to the review road. Checked front, side and three-quarter angles and rendered the corrected driver's view. The Blender road remains pale. Upper rows are deeply shaded. Repeated outfits and occasional arm overlap are visible. Gestures are short pose blends with limited finger detail. No full-lap transition, sustained performance, wet or night review yet.

| Live view | Frames | Sample | Average FPS | First sampled draws | First sampled triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Cockpit | 387 | 6.550 s | 59.1 | 97 | 1,145,679 |
| Chase | 392 | 6.533 s | 60.0 | 105 | 1,221,919 |

Headless Chrome via Playwright, local Vite, Intel Iris Xe / ANGLE D3D11, Medium, Clear, full density, four cars on the grid with only part of the field visible. 960 × 540 viewport, 710 × 399 internal render. Each sample begins just after lights out and covers acceleration with a late position change and impact. No browser or shader errors. The first-frame counts cover the whole rendered scene. These short samples cover only the earlier [Spielberg pilot](../art_source/references/index.html#stand).

### Paddock and audience rollout · 2027-01-02

The user approved the Spielberg pilot shown above. The shared audience and stand now load in races and photos on 38 built-in layouts. Monaco uses three full modules, Port Azura five and Spielberg eight. Zandvoort keeps eight spectator bays with a narrower pit apron. The layouts use 17 forest, nine coastal, eight city and four desert settings. Structure lengths, accent colours, planting and spectator seeds vary. Replay and vehicle handling are unchanged.

Blender 5.3.1 through MCP, Cycles, 896 × 448 individual checks. Compared the garage gallery with the start-finish photograph. Inspected the front, side and three-quarter views, closed the end wall behind the doors and widened the framing. Removed unintended Ultra duplicates from the GLBs. The new floodlight towers are visual fixtures. The existing night lighting system remains responsible for illumination.

OpenStreetMap contributed 668 retained building outlines on 25 real circuits. Jeddah's candidates overlapped the simulated track clearance, so its surroundings use the coastal theme alone. Shapes, alignment and height estimates are approximate. Original layouts use authored scenery. See [source records](../ASSETS.md).

Three.js decoded all four kit GLBs. The placement tests check roads, seat counts, movement, loading and density. A grass tuft near Melbourne needed more clearance and was moved back. No new browser session, screenshots or FPS sample for this rollout. The earlier Spielberg measurements cover only the pilot. Next check is a drive on Monaco, Zandvoort and Sakhir, looking for sightline problems, repeated props, crowd transitions and frame times.

### Rain preview · 2027-01-01

The common wet-track path now uses world-space pools, surface ripples, GPU rain and four tyre spray sources per moving car. Race, replay and Ultra photo share the effects. The sky and alpine ridge supply reflections without a second scene render. The cockpit visor leaves the central view clear. Particles off disables spray, streaks, ripples and visor drops. Reduced motion suppresses the animated effects. Desktop High and Ultra add depth-based colour grading to the overcast lighting and fog.

The later [rain timings](#spielberg-rain) selected screen-space when there is headroom. With reflections enabled, use `?rainReflection=screen` or `?rainReflection=planar` to force an individual capture for comparison. Both capture a 512-pixel long edge each frame. Screen-space rays miss off-screen objects. The planar camera follows the car's local slope and bank, which can diverge from the road over crests. Rear views use sky reflections.

**Validation** — Local working tree only. Type checking and focused Rain tests cover shader assembly, mirror clipping, target cleanup, spray and quality controls. No browser, GPU, resolution, sample, screenshots or FPS results for this pass. The Rain rows below are from the older Night control. No deployment.

**Rain review pending** — Compare the default and both live modes at Spielberg. Keep the device, power state, resolution, quality, camera, grid and sample duration fixed. Check the first braking zone, wet kerbs, spray visibility, mirrors, camera changes and F3 timings. Confirm the Rain look and reflection choice.

### Night measurements · 2027-01-01

Local build on `experiment/jolt-contacts`, based on the uncommitted working tree. HP 15s, i5, Intel Iris Xe, Direct3D 11, headless Chrome 159.0.8154.113. The viewport was 1920 × 1080. Each race sample covers about ten seconds from lights out at Spielberg. The cockpit and chase cameras see a portion of the field. The first three rows are the earlier build. Rain is the existing mode used as a control.

Times are milliseconds. Frame is the mean browser presentation interval. Grid is the mean during the countdown after skipping 15 frames. CPU measures the race callback. GPU is sampled asynchronously. They overlap. Charging shows the browser's battery flag. Repeats reversed the field order. Large variation makes a direct speedup claim unreliable.

| Case | Level | Final buffer | FPS | Frame | p95 | CPU | GPU | Grid | Charging |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Previous solo | High | 1920 × 1080 | 31.3 | 31.90 | 50.1 | 9.95 | 18.81 | 37.93 | No |
| Previous 8 | High | 1920 × 1080 | 15.7 | 63.61 | 83.4 | 19.78 | 48.63 | 69.66 | No |
| Previous solo chase | Ultra | 1920 × 1080 | 21.4 | 46.67 | 83.1 | 8.77 | 35.78 | 70.13 | No |
| Night solo | High | 1920 × 1080 | 27.8 | 36.02 | 66.7 | 10.77 | 23.83 | 56.85 | No |
| Night 8 | High | 1920 × 1080 | 44.1 | 22.70 | 33.4 | 7.12 | 15.12 | 25.00 | No |
| Night solo chase | Ultra | 1920 × 1080 | 43.2 | 23.17 | 33.5 | 4.51 | 18.27 | 47.19 | Yes |
| Night 20 | High | 1920 × 1080 | 31.7 | 31.55 | 66.6 | 11.45 | 22.64 | 33.33 | Yes |
| Rain 8 | High | 1920 × 1080 | 41.8 | 23.95 | 33.6 | 5.93 | 15.61 | 29.45 | Yes |
| Repeat 20 | High | 1920 × 1080 | 24.9 | 40.11 | 66.7 | 18.27 | 24.36 | 47.41 | Yes |
| Repeat 8 | High | 1920 × 1080 | 27.6 | 36.28 | 50.6 | 11.92 | 23.61 | 38.78 | Yes |
| Repeat 1 | High | 1920 × 1080 | 21.9 | 45.76 | 66.7 | 12.03 | 29.56 | 40.70 | Yes |
| Night 8 | Low | 1228 × 691 | 59.1 | 16.92 | 16.9 | 4.23 | 7.77 | 16.67 | Yes |
| Night 8 | Medium | 1420 × 799 | 59.3 | 16.86 | 16.9 | 3.97 | 8.35 | 16.67 | Yes |
| Night 8 | Auto · Medium | 998 × 561 | 43.1 | 23.23 | 49.8 | 6.82 | 11.48 | 21.53 | Yes |
| Night 8 | Ultra | 1920 × 1080 | 26.1 | 38.30 | 66.7 | 12.98 | 27.49 | 41.30 | Yes |
| Rain 8 | Medium | 1420 × 799 | 40.5 | 24.67 | 50.0 | 6.80 | 12.33 | 23.00 | Yes |
| 8 bloom off | Custom · Ultra | 1920 × 1080 | 16.8 | 59.42 | 83.6 | 33.04 | 33.19 | 54.45 | Yes |
| 8 bloom on | Custom · Ultra | 1920 × 1080 | 24.1 | 41.46 | 66.7 | 13.42 | 29.76 | 35.69 | Yes |

- **Isolated models** — High at 1920 × 1080, all cars in view for six seconds. One rendered at 60.0 FPS and 20 rendered at 60.0 FPS (16.67 and 16.67 ms). The studio excludes the circuit and simulation.
- **Built-in test** — The 12-second Medium test measured 31.2 FPS, 32.04 ms per frame with eight cars in a 1366 × 768 viewport, 1010 × 568 buffer. The faster ten-second runs at a larger viewport do not establish a sustained 60 FPS.
- **Bloom** — The GPU sample mean fell from 33.19 ms to 29.76 ms when bloom was enabled, while the CPU mean fell from 33.04 ms to 13.42 ms. The run-to-run variation prevents a reliable cost estimate. Repeat on stable hardware. Individual floodlight, probe and sky costs remain unisolated.
- **Checks** — `npm run verify` passed lint, 70 tests, type checking and the production build. Chrome exercised manual steering, braking, reset, mirrors, cockpit and camera changes, a 3840 × 2160 Ultra photo, context restoration, JSON export and emulated touch layouts. No physical phone or RTX laptop was tested. No physics files changed.
- **Evidence** — Open `artifacts/night/review.html` locally. Raw data lives in `artifacts/clear/night-{before,final,repeat,adaptive,costs}/fps.json`, `artifacts/night/studio/fps.json` and `artifacts/night/device/report.json`. See [Night](night.md) for the setup and limits.
