# Opening and pre-race video

## Check the local tools

1. Open a terminal in the project root. Run `node tools/video.mjs check` to check FFmpeg, FFprobe, HyperFrames and the speech packages and load the English model on the CPU.
2. Run `node tools/video.mjs inventory`. The current set has five raw files and three style references. The recorded WebM has no container duration. Its last video packet starts at 66.516 seconds.
3. Run `node tools/video.mjs hf render --help` to see the installed renderer options. These checks leave the game untouched.

The launcher forwards `ffmpeg`, `ffprobe`, `hf`, `whisper` and `voice` arguments to the individual tools. Use `whisper` for local speech recognition. Its default is the lightweight English model. Choose a multilingual model for other languages. `voice` invokes Edge TTS, which sends the requested words to an online speech service. Keep player details and private scripts out of voice tests.

## Workstation setup

The game does not import any of these tools. The private working directory is `artifacts/video-engine/`. Keep the input folders, preview frames, model weights and local environments out of distribution. Use only approved outputs for any future runtime integration.

- Use [FFmpeg and FFprobe](https://ffmpeg.org/download.html) on PATH. This Windows machine uses the 9.1 full build.
- The [HyperFrames CLI](https://github.com/heygen-com/hyperframes/releases/tag/v0.10.87) uses the installed launcher under `~/.agents/skills/hyperframes/scripts/`. It needs [Node 22.19 or newer](https://github.com/heygen-com/hyperframes/blob/v0.10.87/packages/cli/package.json). The local [Node 22.24.0 archive](https://nodejs.org/dist/v22.24.0/) is unpacked in the working directory. Other machines can use a compatible system Node. The first launcher run needs npm access.
- To recreate the isolated Python installation, run the following from the repository root. The last command downloads [Whisper's official English model](https://github.com/openai/whisper/blob/v20250625/whisper/__init__.py). The [Edge TTS command reference](https://github.com/rany2/edge-tts/tree/7.4.3) covers voices and speech output.

```powershell
python -m venv artifacts/video-engine/venv
artifacts/video-engine/venv/Scripts/python.exe -m pip install openai-whisper==20250625 edge-tts==7.4.3
artifacts/video-engine/venv/Scripts/python.exe -c "import whisper; whisper.load_model('tiny.en', device='cpu', download_root='artifacts/video-engine/models')"
```

## The two films

| Film | Duration | Landscape | Portrait |
| --- | --- | --- | --- |
| Night run | 8 seconds, 192 frames | [Wide MP4](previews/films/Night-run-wide.mp4) | [Phone MP4](previews/films/Night-run-phone.mp4) |
| Garage to grid | 12 seconds, 288 frames | [Wide MP4](previews/films/Garage-to-grid-wide.mp4) | [Phone MP4](previews/films/Garage-to-grid-phone.mp4) |

Both films have landscape and portrait editions at 24 fps. The review copies are 1280 × 720 or 720 × 1280 with original AAC effects. The runtime videos are silent and use the game's audio controls.

[Site entry](../src/main.ts) plays Night run on opening or refreshing the page, including room links. The 768 × 432 or 432 × 768 film runs while the graphics pack downloads. Skip continues to the menu or invitation. Sound requires a gesture. A playback error offers a retry. Benchmarks and reduced motion bypass the film. Returning to the menu never replays it.

[Garage to grid](../src/gridFilm.ts) plays before Quick Race, Time Trial and new multiplayer starts. It cuts from a low front view to the closed visor, grandstand, rear view and garage exit. No entry animation or starting lights appear in the film. The [shot list](../src/opening.json) and [camera direction](../src/garageDirection.ts) are shared with the fallback. The review car is red. In game, a shader applies the selected paint, helmet accent and weather tint. A live fallback shows the event crowd where available and a wheel detail otherwise. The actual circuit, opponents, numbers and instruments appear on the grid.

After a complete film, chase glides into place for 1.15 seconds. Skip, cockpit and top omit that movement. All film exits hold the camera still for at least 0.4 seconds. Each room client signals readiness after its own sequence. The server starts the shared countdown when everyone is ready or at the existing fallback deadline. Skipping only affects that driver. Reduced motion, captions and the cinematic toggle remain available.

With the ceremony enabled a win has a five-second finish. Victory Burnout moves from overhead to the kerb and rear tyres. Wheelspin and smoke lead into the podium. The ordinary shot brakes and fades. Once the stage is fully visible the trophy stays at chest level for a second before the original lift and applause. Reduced motion uses the static podium.

[Original effects](../src/filmSound.ts) run in a worker and use the Effects, Engine and master levels. They include breathing, glove movement, the harness latch, ignition and engine sounds. Skipping stops playback and any pending audio worker. No reference soundtrack, music or spoken line is part of these clips.

## Recreate the review files

Use the existing local intermediates `artifacts/car-review/studio.glb`, `artifacts/celebration/driver.glb`, `artifacts/grandstand/spectators.glb`, `artifacts/grandstand/bay-ultra.glb` and the supplied source listed below. With FFmpeg and FFprobe on PATH, run the following from the repository root. Repeat the first three commands for `phone`.

```powershell
node tools/films/compose.mjs loading wide 720
node tools/video.mjs hf check artifacts/video-engine/loading-wide --json
node tools/video.mjs hf render artifacts/video-engine/loading-wide --quality draft --workers 1 --fps 24 --output artifacts/video-engine/loading-wide/picture.mp4
node --import tsx tools/films/finish.mjs loading
node tools/films/capture-grid.mjs
node --import tsx tools/films/finish.mjs grid
```

The grid capture drives both HyperFrames timelines in local Chrome at fixed time steps, inserts the cropped visor shot and drops source audio. The finishing step verifies decoding, dimensions, streams and duration, writes runtime files to `public/` and writes review copies to `artifacts/films/`. Keep [asset credits](../ASSETS.md) with review files.

## Manual game checks

1. Refresh, watch the opening, then start a Quick Race. Confirm the red film plays only once.
2. Watch the shot changes, then the camera settle before the first red. Try a different paint and Time Trial.
3. Rotate, tap Skip and check audio stops. Confirm reduced motion bypasses both films.
4. Win with Victory Burnout enabled and disabled. Check the transition, one-second hold and trophy lift. Check Highlights returns to the podium.
5. Join a room, skip on only one device, then try Pause → Graphics during the race. The room continues while the menu is open.

## Footage review

| Private input | Sampled observations |
| --- | --- |
| `Video-30560.mp4` | Crimson fog, cool overhead light strips, reflections and silhouettes. Use the lighting as inspiration for loading. |
| `Video-79989.mp4` | Vertical helmet close-ups, pit lane and wide racing action. Use the change of scale for the garage sequence. |
| `Video-97725.mp4` | Vertical low tracking shots and changing track conditions. Useful for phone camera placement. |
| `ApexLab-drive.webm` | Earlier car geometry and marked garage. Excluded. |
| `Driver_entering_racing_car_e7af8818.mp4` | Marked clothing, entry movement and lights already counting. Excluded. |
| `Racing_driver_entering_cockpit_b4df13f2.mp4` | Visible instruments, car numbers and sponsor markings. Excluded. |
| `Racing_driver_prepares_for_race_554c41b3.mp4` | Open visor, suit markings and other car artwork. Excluded. |
| `Racing_driver_prepares_and_starts_6e957fb3.mp4` | Reviewed all 27 source frames of the closed-visor insert. The crop avoids the marked shoulders and the rest of the scene. The car, entry and countdown parts are excluded. |

Only the visor insert uses supplied footage. See [source terms](../ASSETS.md#private-opening-film-inputs--2027-01-02) before distribution.
