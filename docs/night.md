# Spielberg at night

In Quick Race, select **Spielberg → Night**. Use **C** to cycle views and **F3** for frame times, GPU and internal resolution. Pause and choose **Ultra photo** for a still without the HUD. For the local comparison open `artifacts/night/review.html`. The [graphics tracker](graphics-progress.md) records the approval checkpoint and measured results.

## Lighting

All four presets use the existing [Spielberg assets](clear.md#the-four-asset-sets), including the KTX2 cloud layer and scanned asphalt. A shader relights the selected environment probe once on load and again on context restoration. It matches the moonlit dome used by the main camera and photo mode. This pass uses existing geometry and introduces no new third-party assets.

The road and kerbs receive diffuse light from 90 pairs of existing lamp positions. Each pair is aligned with fence posts, including across the finish line. The calculation runs at track load and changes vertex colour only. A filtered pattern shades the faces of the lamps. One batch of depth-tested point sprites adds local glare. Auto can remove that glare while the diffuse pools and panels remain visible.

High and Ultra add two moving-light slots for the car and trackside materials. Each light stays at a fixed lamp position and fades to zero before the slot moves to the next pole. Left and right alternate. This approximates nearby banks without evaluating 180 light sources per pixel. The effect follows the player. The two directional shadow cascades approximate overhead light on the road. Individual floodlights do not cast independent dynamic shadows.

Ultra and Custom with bloom enabled extract highlights and blur them in two passes at one quarter of the width and height. The final pass combines the glow with the full-resolution image. Bloom is optional, and the road remains visible with it off. Sun shafts and heat shimmer are absent in Night. The player car, steering, 240 Hz simulation and AI use the existing game systems.

## Repeat the checks

Use a stable power source, close other GPU workloads and keep Chrome visible for manual testing. Select the same display, scale, camera and field size across repeats. The quick tester is available at `/?benchmark&cars=8`. Select Night, choose a level and download the JSON after the start.

For the automated checks, run from the project root with local Chrome installed. The capture harness starts a loopback server and closes it after the run. The first case in each group represents one separate browser context. A negative count selects chase.

```powershell
npm run verify
node tools/graphics-smoke.mjs --night
node tools/clear-benchmark.mjs night-final 1/Night,8/Night,-1/Night/auto/Ultra,20/Night,8/Rain 10 4791
node tools/clear-benchmark.mjs night-repeat 20/Night,8/Night,1/Night 10 4791
node tools/clear-benchmark.mjs night-adaptive 8/Night/auto/Low,8/Night/auto/Medium,8/Night/auto/Auto,8/Night/auto/Ultra,8/Rain/auto/Medium 10 4791
node tools/clear-benchmark.mjs night-costs 8/Night/noPost/Custom,8/Night/bloomOnly/Custom 10 4791
```

These labels write images and `fps.json` under `artifacts/clear/<label>/`. Use new labels to retain the original captures. The smoke test stores its phone layouts, photo and tester report under `artifacts/night/device/`. Inspect the road markings, steering wheel and mirrors at Turn 1 and check that the dashboard remains readable under the lights. The grid statistic skips the first 15 frames. The ten-second run begins after the lights go out. Browser submissions, GPU measurements and frame intervals overlap. Compare several trials before attributing a difference to any one shader.
