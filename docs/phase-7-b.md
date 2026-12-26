# B · Opening, race sound and ceremony

The opening loads with the race scene. Eight editable entries in src/opening.json describe the 19.8 s garage sequence. Each selects a movement clip, caption, light and two camera keys. The animation uses rigid meshes parented to bones. The real grid runs a 5.15 s clock and a chase move through launch. Space, Enter, Escape or Skip dismiss the opening. Reduced motion bypasses it. Watch intro replays it from the race menu. The room host and duel setup can turn the ceremony off.

The original music uses browser oscillators, a transport clock, overlapping envelopes and adjustable layers. Passing cars use a relative velocity frequency shift and stereo placement. A short delay approximates wall reflections. Global mute, reduced sound, individual music, engine, effects and crowd levels are under Settings. The crowd uses a single instanced mesh with animated vertices. Flags, reduced density, rain canopies, a marshal, camera lights and flare haze are separate. Reduced motion disables crowd movement, flashes, jets and falling confetti. Flash effects are opt-in.

## Verification

Run npm run verify and npm run play. In another terminal set APEX_URL to http://127.0.0.1:4173 and run the following scripts with node --import tsx.

- tests/scenes.ts exercises the showroom, opening, lights, a full pilot lap, rolling finish, trophy, spray, confetti and replay. Set RECORD to 1 to capture the browser picture in artifacts/race-demo.webm. Set RECORD to mix for the WebGL canvas with game audio in artifacts/ApexLab-drive.webm. The latter excludes HTML overlays. Neither mode records the microphone.
- tests/access.ts checks keyboard launch, captions, skip and reduced motion. tests/browser.ts and tests/friends.ts check solo and network racing. They passed in local Chrome along with lint, strict TypeScript, 30 tests and the build.
- [Frame samples and timed events](measurements/normal-Medium.json) are from local headless Chrome at 1100 × 650 with a four-car oval grid and automatic scaling. Percentiles include captured stalls. An independent 1280 × 720 race sample showed 230 calls, 368k triangles and 25 MiB. Capture records main-pass counts and an estimate of colour textures. A small sample or fast median cannot establish sustained performance.

| Scene | Frames | Median ms | p95 ms | Max draws | Max triangles | Texture MiB |
|---|---:|---:|---:|---:|---:|---:|
| cinematic | 1181 | 16.7 | 16.8 | 120 | 43170 | 22 |
| grid | 294 | 16.7 | 16.9 | 157 | 386678 | 30 |
| race | 1947 | 16.7 | 16.9 | 161 | 386978 | 30 |
| finish | 201 | 16.7 | 16.8 | 114 | 372332 | 31 |
| podium | 226 | 16.7 | 16.9 | 99 | 381040 | 31 |
| replay | 155 | 16.7 | 16.9 | 153 | 66518 | 31 |
| garage | 15 | 16.7 | 1166.57 | 58 | 14850 | 13 |

The medium limits are 340 main-pass calls, 550,000 triangles and 96 MiB. The opening budget is 32 KiB of additional compressed source and data without remote audio, video or mesh downloads. The combined film, events, shot list, score, mixer and capture modules total about 8.4 KiB when compressed individually. The race car and track are shared resources.

## Remaining detail

The garage exit is a short marked lane and a cut to the grid. The harness, gloves, suit folds and helmet are stylised cues. The finish uses a brief procedural coast and optional turn. It omits the rest of the cool-down lap. Podium spectators share the start stand and react as a group. Weather adds canopies. Clothing, camera operators and individual crowd reactions remain simplified. The audio uses a synthetic engine and voices without real speech. Performance and subjective audio quality on other machines remain to be checked.

### Software-renderer follow-up

An early High capture ran past the 60-second opening test timeout. Using the simulation catch-up ceiling for the shot timeline had stretched its duration at very low frame rates. The timeline and countdown now have a separate presentation interval. Resolution reduction begins in the opening. The [phase report](phase-7.md) includes the subsequent captures and the full quality matrix.
