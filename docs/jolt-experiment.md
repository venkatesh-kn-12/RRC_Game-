# Jolt contact experiment

The car-only branch is `preview/blender-rb22`. The branch `experiment/jolt-contacts` adds the optional JoltPhysics.js 1.1.2 package. On a fresh checkout run `npm ci`, then `npm run dev`. Open Race Setup and switch **Jolt collisions** on or off before loading the track. Classic is the default. In multiplayer the host chooses **Collisions** and the server sends the same rule to every driver. Guests cannot change it. A failed Jolt load cancels the start.

## Scope

The shared fixed-step simulation still runs at 240 Hz by default. Each wheel computes slip, temperature, wear and available grip. Springs, dampers and the anti-roll term change wheel loads as the body pitches and rolls. Drag and downforce depend on speed, wing settings and drafting. Steering stability, ABS, traction control, brake help and the bot controller stay in ApexLab. Strikes affect immediate motion and clean-lap eligibility. They never weaken the steering or permanently damage the car.

The tyres use simplified force curves and the suspension samples ground height at four points. The aero model lacks a resolved airflow or wake field. Classic uses a lateral track limit and a planar overlap test between oriented rectangles. This experiment changes contact queries only.

- Jolt tests rounded chassis boxes against one another and a local tangent barrier. ApexLab resolves penetration and applies limited yaw and velocity impulses in the track plane. The existing height check separates cars at overpasses.
- Wheel probes sample each kerb. Penetration feeds the existing suspension model. Small cosmetic fragments can bounce from the road and walls. They never affect a car or the race clock.
- There is no Jolt vehicle controller or free-flight rigid-body simulation. A future controller change requires a driven test and approval.
- Classic and Jolt time-trial ghosts use separate storage keys. The server uses the selected contacts for both the race and its independent verification run.

## Local measurements

Chrome 159, Intel Iris Xe with Direct3D 11, on battery. Spielberg, clear weather, 1920 × 1080 High at scale 1.0. The automatic driver used the cockpit camera for one ten-second sample in each case. Cars behind the driver were outside the forward view. Normal races support eight total cars. Use `/?measure&cars=20` for the stress test.

| Build | 1 car FPS | 20 cars FPS | Compressed cold-load bytes |
| --- | ---: | ---: | ---: |
| Phase 1 checkpoint | 40.03 | 38.07 | 3,761,279 |
| Blender exports with Classic | 41.66 | 36.64 | 2,975,616 |
| Blender exports with Jolt | 40.76 | 27.65 | 3,917,365 |

Bytes sum same-origin response bodies for navigation and resources through driving. Jolt added 941,749 bytes on demand. The 20-car drop needs more runs on mains power to separate CPU and graphics variability. This test does not demonstrate 120 FPS.

The separate render-only orbit counted each chassis on every frame over six seconds with antialiasing at 1920 × 1080. The single-car view averaged 60.00 FPS and the all-visible 20-car view averaged 59.17 FPS. Use `node tools/rb22-bench.mjs` against the dev server for the orbit and a chase-camera comparison. Add `--jolt` for experimental race contacts. Dev-server transfers differ from compressed production transfers.

The Short Oval test compares a clean lap tick for tick at the finish and verifies the Jolt replay independently. Two Chrome clients tested host settings, guest sign-in and driving. Additional browser checks covered Melbourne, Monaco, Sakhir, Singapore, Suzuka and Spa. See `tests/contacts.test.ts`, `tests/friends.ts` and `tests/courses.ts`.
