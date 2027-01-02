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

The four review copies are H.264 at 24 fps, 1280 × 720 or 720 × 1280, with original AAC sound effects. The offline garage take uses a red car and a red helmet in a clear, single-car session. Its framing and motion share [the shot list](../src/opening.json) and [camera and driver code](../src/garageDirection.ts) with the game. The list retains the original source clock and maps it onto twelve seconds. The renders use the local Blender exports before runtime mesh and texture compression.

[Graphics loading](../src/main.ts) requests one 768 × 432 or 432 × 768 MP4 at low priority. The red car is fixed. The selected circuit outline and paint-coloured progress bar sit above the film in race setup. Rotation changes the file. A fast load can finish before the first picture. Reduced motion and video failure use the static progress screen. The loading loop never holds up a start.

The [race](../src/race.ts) draws a live garage sequence for Quick Race and Time Trial. Driver identity chooses a suit shade locally. Helmet and suit panels match the car. Weather changes the light, and a race with rivals adds a parked competitor. Real opponents, layout and conditions take over on the live grid. Normal race numbers, instrumentation and HUD resume there. The server retains control of multiplayer timing, so online players see the loading sequence only. The pre-race toggle, reduced motion and Skip remain available. The standard captions setting controls short descriptions in game.

[Original effects](../src/filmSound.ts) run in a worker and use the Effects, Engine and master levels. They include breathing, glove movement, the harness latch, ignition and engine sounds. Skipping stops playback and any pending audio worker. No reference soundtrack, music or spoken line is part of these clips.

## Recreate the review files

Use the local Blender intermediates `artifacts/car-review/studio.glb` and `artifacts/celebration/driver.glb` from the car and original driver workflows. They are excluded from distribution. With these files available, use the following for each combination of `loading` or `grid` with `wide` or `phone`.

```powershell
node tools/films/compose.mjs loading wide 720
node tools/video.mjs hf check artifacts/video-engine/loading-wide --json
node tools/video.mjs hf render artifacts/video-engine/loading-wide --quality draft --workers 1 --fps 24 --output artifacts/video-engine/loading-wide/picture.mp4
```

After both orientations are rendered, use `node --import tsx tools/films/finish.mjs loading` and `node --import tsx tools/films/finish.mjs grid`. These regenerate the local review MP4s with sound in `artifacts/films/`, re-encode the two compact runtime loops and verify full decoding, dimensions, stream count and duration. Keep [asset credits](../ASSETS.md) with the review files.

## Manual game checks

1. Start a Quick Race with different paint and a new circuit. Check the outline, progress bar and immediate handoff during graphics loading.
2. Watch the garage scene through to one live countdown. Repeat in Time Trial and check that the rival is absent.
3. Rotate the phone, try Skip and confirm that film effects end. Enable reduced motion and confirm both sequences are bypassed.
4. Join a room and check the synchronized start without a local garage delay.

## Footage review

| Private input | Sampled observations |
| --- | --- |
| `Video-30560.mp4` | Crimson fog, cool overhead light strips, reflections and silhouettes. Use the lighting as inspiration for loading. |
| `Video-79989.mp4` | Vertical helmet close-ups, pit lane and wide racing action. Use the change of scale for the garage sequence. |
| `Video-97725.mp4` | Vertical low tracking shots and changing track conditions. Useful for phone camera placement. |
| Four driver MP4s and `ApexLab-drive.webm` | The sample frames include suit and car markings, digits, open visors, watermarks or an older car model. Review any proposed excerpt frame by frame before use. |

The supplied videos guided lighting, shot selection and timing only. Sampled frames contained existing markings, open visors, watermarks or an older car. Neither final sequence uses their pixels or soundtracks.
