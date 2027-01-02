# Phase 2 graphics and Spielberg

The Strada notes call Phase 2 frame pacing. The Iris Xe report calls it track and world. This pass implements the renderer controls and a single environment section at Spielberg Turn 1. The existing Academy work in [phase-2.md](phase-2.md) is separate.

## Driver controls

Use **Settings → Target FPS** to select Display, 60, 90 or 120. Display follows the browser. The numeric choices cap submissions at the chosen rate when the display is fast enough. At refresh rates that are not an integer multiple of the target, some frames must remain on screen for an extra refresh. The game keeps the custom simulation and room protocol. No changes were made to tyre grip, steering, damage, AI or collision rules.

**Auto quality** adjusts the canvas drawing buffer while the DOM HUD stays at display resolution. High starts at up to 1.25× in Auto. Manual High retains up to 2×. Medium starts at 1× and Low at 0.77×. The automatic floor is 0.62×. Turn Auto off for a fixed scale. Press F3 to inspect FPS, effective target, CPU submission time, graphics timing, simulation frequency and scale. See the [Three.js r180 renderer](https://github.com/mrdoob/three.js/blob/r180/src/renderers/WebGLRenderer.js) for drawing buffer sizing and [WebGL timer queries](https://developer.mozilla.org/en-US/docs/Web/API/EXT_disjoint_timer_query) for asynchronous timing.

The tuner uses one-second windows, a smoothed frame interval and GPU probes that include the rear camera. It waits for repeated overload before reducing resolution and requires more consecutive quiet windows before restoring it. If CPU time dominates it holds scale. Without timer queries the decision uses CPU and frame time with slower recovery probes. Resize happens before a new draw. An inactive tab or a large time gap resets the current measurement window.

## What changed on track

- The cockpit discards a block of rear chassis triangles only if all eight corners of its bounding box are behind the camera. All vertices and original textures remain available. The mirror uses fewer background spectators. Nearby opponents share an instanced shadow draw and distant ones retain the individual fade.
- The new Blender brake marker follows the first sustained approach to the right-hand bend. Turn-in is estimated at approximately 284 m from the start from the game spline. The boards are 150, 100 and 50 m upstream. These are in-game distances. There is no claim of a surveyed copy of the real signage. The first braking zone uses a rubbered strip and paired tyre marks in the existing road draw. Fences keep mip-filtered coverage.
- The first sign renders showed rails protruding beyond the face and misaligned fasteners. The revised rails end inside the frame and the bolts sit on the printed recesses. Reducing small bevel segments took the mesh from 9,824 to 2,400 triangles. A second 372-triangle level handles distance. Three instances share one visible draw, one 1K print sheet and the existing environment lighting.
- Ten paired additions bring the RB22 to 22 placements. The first engine-cover stripe disappeared against white paint and the nose sweep ran into the dark lower edge. The final artwork uses a dark underlay, a shorter rear strip and a raised nose accent. Front, both sides, three-quarter and overhead were checked in Blender and the packed result was checked in Chrome. See [asset register and build steps](../ASSETS.md).

## Matched production checks

The baseline was a copy of the local production build with the previous cockpit and twelve markings, taken before this pass. Chrome 159 on Intel Iris Xe, plugged in, 1920 × 1080 output, High with Auto quality, Display, Classic collisions, Spielberg, clear weather, driver view and auto drive. Each case uses one roughly ten-second sample after 1.6 seconds of warm-up from lights out, with a fresh browser context. The order of old and new alternates. Both builds select their own internal resolution. Grid size counts simulated cars, including off-screen opponents.

| Grid | FPS before → after | p95 ms before → after | Scale before → after | Main calls avg / p95 after | Main triangles avg after |
| --- | --- | --- | --- | --- | --- |
| 1 | 60.0 → 59.1 | 16.9 → 16.9 | 0.82 → 0.77–0.85 | 42 / 49 | 310k |
| 8 | 51.6 → 58.8 | 33.4 → 16.9 | 0.67–0.82 → 0.77–0.85 | 86 / 97 | 397k |
| 20 | 54.6 → 58.8 | 33.3 → 16.9 | 0.67–0.82 → 0.77–0.82 | 148 / 171 | 467k |

The new average CPU callback times were 3.21, 4.33 and 4.89 ms respectively. Sampled GPU intervals including mirrors averaged 7.75, 8.38 and 8.81 ms. The prior GPU probes excluded mirrors. Draw and triangle counters refer to the main render pass. A six-second 1080p antialiased studio orbit with every chassis checked per frame reached 60.0 FPS for both 1 and 20 cars. It excludes the track, simulation and HUD. Production resources through the driver test were 3.34 MB before and 3.68 MB after, summed from same-origin encoded response bodies. The 15 MB budget is met for this route with Jolt disabled.

The 16.7 ms p95 target is still open. The 20-car stress test also exceeds 150 calls in busy frames. Normal races remain capped at eight. The refresh cadence in Chrome was approximately 60 Hz. Synthetic scheduling tests cover faster targets. Neither sustained 120 FPS nor phone GPU performance was measured. Short samples vary with system load and cannot establish sustained lap performance.

The browser checks used real controls to select and save targets, turn off automatic scaling, drive, brake, reset, pause, resume and switch cameras. The portrait camera caps vertical FOV at 86 degrees. Chrome touch emulation covered 390 × 844 and 844 × 390. The local review, PNGs, browser scripts and raw results are in the ignored `artifacts/phase2/` directory. Run `npm run verify` for the source checks.
