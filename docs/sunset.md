# Spielberg Sunset

Choose Spielberg and Sunset in race setup. Chase gives the widest view of the sky on the opening straight. In the cockpit the halo blocks part of the sky. F3 shows the GPU, render size and timings. Ultra photo renders the paused view using the same sunlight and shadows.

## How the light works

The light sits about 10 degrees above the horizon, to the right of the start straight. Its direction stays fixed in the world. The sky, the car finish, the road highlights, the evening environment probe, the long shadows and the shaft origin all use that direction.

Each level reuses its [Clear files](clear.md). The renderer processes the selected HDR image on the GPU when the scene opens and again after context restoration. This avoids an extra environment download. The cloud density comes from the existing compressed sky. The mountain panorama supplies foreground ridge colours and fine vegetation variation. The original artwork and scan credits remain in [ASSETS.md](../ASSETS.md).

Low and Medium use the scanned colour map, baked shading, a simple grazing highlight and vertex lighting on the trees. High and Ultra add the detailed road, paint and shadows. The shadow cameras snap to texels in light space. Hardware depth comparison filters the long shadow edges. The two maps overlap between 20 and 25 metres. Ultra and Custom with god rays enabled sample depth toward the sun, fade out at the screen edge and exclude the nearby cockpit. The effect is screen-space and depends on the sky visible in the current camera.

## Testing

Use **Settings → Run device benchmark** to select the graphics level and conditions. Open `/?benchmark&cars=8` for a full race grid. The JSON file includes the starting grid and the 12-second drive as separate samples. Nothing is uploaded. The extended nine-lap suite keeps Clear for comparisons.

For the local Chrome measurements run these commands from the project root.

```powershell
npm run verify
node tools/graphics-smoke.mjs --sunset
node tools/clear-benchmark.mjs sunset-final -1/Sunset,1/Sunset,8/Sunset,20/Sunset,8/Rain,-1/Sunset/auto/Ultra 10 4791
node tools/clear-benchmark.mjs sunset-adaptive 8/Sunset/auto/Low,8/Sunset/auto/Medium,8/Sunset/auto/Auto,8/Sunset/auto/Ultra,8/Rain/auto/Medium 10 4791
node tools/clear-benchmark.mjs sunset-costs 8/Sunset/noLeaves/High,8/Sunset/auto/High,8/Sunset/noPost/Custom,8/Sunset/bloomOnly/Custom,8/Sunset/both/Custom 10 4791
```

The harness stores images and raw samples under `artifacts/clear/<label>`. Negative counts select chase. The 20-car case is a benchmark only. The `noLeaves` capture disables light transmission while keeping the forest. The Custom comparison holds Ultra textures and resolution constant and varies bloom and shafts. Browser frame intervals, CPU submission and GPU timer queries measure different things and can overlap. Compare multiple runs on the same hardware before treating differences as effect costs.
