# ApexLab graphics and Spielberg Clear

Spielberg shares its graphics pack with [Sunset](sunset.md) and [Night](night.md). See [graphics progress](graphics-progress.md) for the current checkpoint. The quick benchmark lets you choose the weather. Its exported results include the starting grid and the timed drive.

## Driving

Use **Settings → Graphics** on the home screen. Auto is the default for new browsers and old adaptive saves. Choosing Low, Medium, High, Ultra or Custom overrides the test. Choices persist in this browser's local storage. The FPS limit follows the display unless explicitly capped. The FPS and frame-time meter is on by default. F3 adds the reported WebGL renderer, CPU submission time, GPU time when available, internal resolution, selected profile and draw statistics.

Pause and select **Ultra photo** to render the current view without the HUD. Save the PNG, then resume. Online races keep running. The photo renderer uses a copy of the car states and its own WebGL context. It loads the Ultra files on demand. It targets 3840 pixels on the long edge for desktops and 1920 on phones, subject to render-target limits. The saved image reconstructs the scene and omits transient particles and HUD elements. The photo has no effect on the saved graphics level.

## The four asset sets

The values below are the raw files requested for an eight-car Spielberg Clear grid, including all GLBs and the selected environment probe. The fourth column shows a separate measurement from an empty Chrome cache. It includes HTML, scripts, CSS, menu images, game files and transfer compression. 1 MB equals 1,000,000 bytes. Different tracks, weather, compression and cache hits change the total.

| Level | Sky / road textures | Art | Observed page load |
|---|---|---:|---:|
| Low | 512 / 256 | 3.06 MB | 4.20 MB |
| Medium | 1024 / 512 | 3.77 MB | 4.85 MB |
| High | 2048 / 1024 | 5.18 MB | 6.26 MB |
| Ultra | 2048 / 1024 with a 2K HDR probe | 10.25 MB | 11.33 MB |

Auto uses the selected row. Custom follows the Textures and model detail choice. Every preset keeps the original player mesh, cockpit, gauges, paint and wheel animation. Low skips the nearest opponent and brake-board meshes. Opponent meshes fade at different distances using the same RB22 geometry. All four levels share collision data, car visibility limits, racing line and the existing simulation. The loading indicator counts each finished file by its size in the pack. Production serves hashed assets with a long immutable cache lifetime. The garage skips opponent and circuit files.

High includes normal mapping, parallax inside 12 m, two sun-shadow cascades over the road and kerbs, paint flakes, rear-camera reflections and heat shimmer in Spielberg Clear and Sunset. Ultra adds the full HDR probe, higher-resolution mirrors, bloom and light shafts. For other tracks the existing road art stays in place and the enhanced levels use directional shadows. Bloom, sunlight shafts, car reflections and particles are separately selectable. Motion blur remains opt-in on the Spielberg surface. Reduced motion suppresses blur and shimmer.

## Auto and phone limits

Before fetching the art, the first Auto launch times an isolated 1024 × 576 WebGL shading test with two warmup iterations and eight timed reads. The estimate is a starting point. The initial choice is reused in the tab. A preset can step down for the next race only after at least eight timing windows with more than 70% far over budget. During play Auto first lowers the drawing buffer, then backs off reflections, atmospheric effects and dynamic shadows. It waits for sustained headroom before restoring quality. It never loads new meshes or textures during a race. The usual distance-based car LOD transitions continue.

Phones start at Low or Medium in Auto. The estimated 160 MiB graphics budget includes sampled texture sizes and allowances for colour, depth, shadow and post-process buffers. It limits internal resolution. Driver allocations, device memory pressure and simultaneous photo contexts can affect real memory use. It is an estimate, not a browser memory guarantee. Context recovery reuses retained scene data and rebuilds render targets when WebGL reports restoration. If the browser kills the tab the current lap is lost.

## Test on a device

Open **Settings → Run device benchmark** or `/?benchmark&cars=8`. Enter a non-identifying device description, choose the level and select **Start quick test**. The pilot drives for 12 seconds after lights out at Spielberg. Keep the browser visible. **Download result** creates a local JSON file to send to the developer. The game does not send reports. Check the file before sharing. It includes the description, browser, GPU string, level, viewport, drawing buffer, frame counts and timing. The extended nine-lap regression test remains available below.

Reproduce the local checks in a Windows shell with Chrome installed.

```powershell
npm run verify
node tools/graphics-smoke.mjs
node tools/clear-benchmark.mjs runtime 8/Clear/auto/Low,8/Clear/auto/Medium,8/Clear/auto/High,8/Clear/auto/Ultra,8/Clear/auto/Auto,8/Clear/auto/Custom 10
node tools/clear-benchmark.mjs grid 1,20,8/Rain/auto/Low,8/Rain/auto/Medium 10
```

Each case specifies the number of cars, weather, capture variant and level. A negative number selects chase. The default is High. Production race grids still stop at eight total. For profiling only, the measurement URL supports incremental variants with `?measure&fx=` and one of `base`, `sky`, `surface`, `paint`, `reflection`, `haze`, `shadows` or `blur`. The normal game never requires a URL parameter. Chrome records CPU time around each race callback and samples WebGL elapsed time asynchronously every seventh eligible frame. CPU and GPU can overlap. Frame time comes directly from presentation intervals, including missed refreshes. A synthetic timing test checks 240 Hz pose interpolation at 60, 120 and 144 Hz. It cannot establish physical display performance.

## Rebuild the Blender scan pack

Use the sources listed in [ASSETS.md](../ASSETS.md). Extract the ambientCG 1K JPG set into `artifacts/clear/` retaining the original names. Put `kloofendal_48d_partly_cloudy_puresky_2k.hdr` alongside it. From the repository root, use Blender 5.3.1 and gltfpack 0.22.

```powershell
blender --background --factory-startup --python-exit-code 1 --python tools/clear_surface.py
node tools/pack-clear.mjs
```

The Blender script requires background mode. It bakes indirect diffuse light across the sample straight, extracts the cross section and exports the material carrier. The second command uses gltfpack on PATH or the GLTFPACK environment path. It also updates the pack byte counts used in Settings. Check the three Cycles views after changes. In the initial inspection the tarmac lacked grain and the dark edge under the kerb was too prominent. The revised sample increases the aggregate contrast and reduces the seam. The bake is a repeating local irradiance profile. It does not contain a full circuit lightmap.
