# Laptop and input tests

## Quick device report

In **Settings → Run device benchmark**, enter a device description and choose Auto, Low, Medium, High, Ultra or Custom. Run the quick test and download the JSON to share manually. The result includes the actual selected level, renderer, browser, buffer dimensions, FPS and average frame time over a scripted 12-second start at Spielberg. See [graphics testing](clear.md) for details, level downloads and limitations.

## Nine-lap benchmark

1. Use a mid-range laptop with integrated graphics. Note the laptop, operating system, GPU, RAM, driver and power mode. On dual-GPU hardware choose the integrated adapter for the browser in the OS and verify it using the OS GPU monitor. A generic browser renderer string alone is inconclusive.
2. From the repository run `npm ci`, `npm run build` and `npm run play`. On a Docker host use `docker compose up -d --build game` instead. Keep the laptop plugged in. Close other heavy applications, turn off screen recording and keep hardware acceleration enabled. Leave the resolution, scaling and power profile unchanged between runs.
3. Use a current Chrome, Firefox and Safari on supported hardware. Safari requires a Mac. Repeat on a separate Mac if the first machine cannot run it. Note the version of each browser. Keep separate machine results separate. Use 100% zoom, a consistent viewport and normal refresh settings.
4. Open [Benchmark](http://127.0.0.1:4173/?benchmark) or choose Settings → Run device benchmark. Select **Start nine laps**. Stay in the foreground, avoid resizing and let the pilot drive. Low, Medium and High each run Short Oval, Sierra Crest and Monza. Conditions are clear, with three AI opponents, chase view, standard car setup and fixed graphics levels. No personal ghost is created. The test skips the movie and ceremony. A hidden tab stops the sample. Escape or Stop test returns completed laps. Continue restarts the incomplete lap. Reload to start fresh after a resize.
5. Export the JSON. Check for complete set to true and nine rows. Repeat once after warm-up. Keep cold and warm results. Note any hitching and whether it coincided with a location or an automatic scale change. A very slow run can take longer than 20 minutes.
6. Review the browser and GPU identifiers in the JSON. Attach both files for each browser privately in this chat, with the commit from `git rev-parse --short HEAD`, device notes, display resolution, power mode, driver and any anomalies. The game does not upload reports.

Average FPS uses total frames divided by elapsed frame time. The 1% low uses the average duration of the slowest one percent of frames, rounded up to a whole frame, converted to FPS. The histogram uses upper limits of 16.7, 33.4, 50 and 100 ms plus a last bin for longer intervals. Scale changes are recorded at their first observed frame. Grid and race have separate samples. The benchmark follows display refresh. With Auto quality, the tuner checks consecutive one-second windows against the target interval, lowers scale for sustained graphics pressure down to 0.62 and restores it more slowly after spare capacity returns. Report a fast run at reduced scale alongside its actual scale. Captures count rendered frames and keep up to 30,000 per scene.

## Gamepads and steering wheels

Open [Test devices](http://127.0.0.1:4173/controllers.html) from Settings. Use a secure context or loopback. The monitor only reads the Gamepad API. There is no force feedback, motor output or physical car control.

- Connect one device, focus the window and press a button. Note the reported mapping, slot, browser, device model, OS and connection type. Start recording.
- Leave controls centred for ten seconds. Record axis drift. Sweep the wheel or stick through both stops and back, first slowly and then quickly. Confirm direction, travel, saturation and return to centre.
- Hold each pedal alone at rest, half travel and full travel. Press both together. Check for inverted, shared or separate axes. Record the index and resting range of each.
- Press each face button, paddle, D-pad direction and pause once. Check for duplicate presses. Unplug and reconnect at rest, switch focus and repeat with two devices. Verify neutral controls and slot order.
- Pause and export. Inspect the device name for identifying details before sharing. Clear the log. Test a short solo lap with a standard pad. Default driving reads the first slot, axis 0, throttle button 7 and brake button 6. Buttons 3, 2 and 9 control view, reset and pause. Nonstandard wheel axes may need remapping. Logging a device does not establish playability.
- Send the JSON and checklist privately with observed versus expected inputs. Use `node --import tsx tests/devices.ts` for a simulated controller test. Set BENCH_LAP to 1 to include a complete benchmark lap and partial report export. This browser fixture cannot verify physical hardware.

## Headless measurements

Serve the production game on 4173. On Windows PowerShell run the following without other benchmarks or room tests active.

```powershell
$env:CHROME_CHANNEL = "chromium"
foreach ($mode in "software","limited") {
  $env:RENDER = $mode
  foreach ($quality in "Low","Medium","High") {
    $env:QUALITY = $quality
    node --import tsx tests/scenes.ts
    if ($LASTEXITCODE -ne 0) { throw "Scene capture failed" }
  }
}
```

Results go to docs/measurements and raw samples to artifacts. These are software rendering approximations. The limited variant disables GPU rasterisation and accelerated 2D canvas and applies 2× CPU throttling. The flags cannot reproduce a particular chip or its memory bandwidth.
