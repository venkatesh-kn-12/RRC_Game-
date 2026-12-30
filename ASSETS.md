# Asset register

The repository's MIT licence covers original artwork and authored software to the extent rights apply. All generated stills were created for this project with built-in ImageGen. [Prompt record](docs/artwork.md)

| File or generator | Contents | Origin and licence |
| --- | --- | --- |
| public/showroom.webp | Number 27 in mountain garage | Original generated still, MIT |
| public/mode0.webp | Race grid | Original generated still, MIT |
| public/mode1.webp | Sprint at night | Original generated still, MIT |
| public/mode2.webp | Two cars at sunset | Original generated still, MIT |
| public/ridge.webp | Panorama | Original generated still, MIT |
| public/mark.svg and src/icons.ts | Mark, helmet, line icons and title lettering | Original vectors, MIT |
| public/models/rb22.bin | Player and opponent chassis, wheels, cockpit and steering meshes | Modified from Dave Love's RB22, CC BY 4.0. See below |
| src/model.ts, src/livery.ts, src/cockpit.ts | Rigging code, fictional lettering, paint masks, helmet, instrument display and gloves | Original procedural work, MIT |
| src/world.ts and src/film.ts | Road, scenery, crowds, driver and ceremony | Original procedural work, MIT |
| sim/tracks.ts | Nine fictional layouts, three ovals and spline code | Original, MIT |
| sim/venues.json | 26 resampled and scaled circuit outlines, direction, lengths, turn counts and estimated height profiles | Adaptations, CC BY 4.0. See attribution below |
| src/scenery.ts | Buildings, sand, Monaco tunnel and braking boards | Original procedural work, MIT |
| src/sound.ts | Motor, noise, interaction and signal tones | Original Web Audio synthesis, MIT |

No downloaded driver, team, game, sponsor, sound or typeface files are included. Interface and canvas captions resolve to installed system fonts. Three.js includes the MIT-licensed RoomEnvironment lighting helper, used to calculate a reflection map at runtime. See THIRD_PARTY.md for runtime package notices. The supplied screenshot informed sightlines, wheel layout and timing hierarchy. No screenshot pixels are included.

## Formula car

Model [“2026 Redbull RB22”](https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383) by Dave Love (@Tyler_Dave), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified. The mesh pack is excluded from the code's MIT licence. Keep this credit with the asset and its derivatives.

The supplied FBX was converted to the simulation's coordinate system, scaled to the axles and collision envelope, separated into moving parts, and repacked with three simplified opponent versions. Original materials, UVs, sponsor graphics, number overlays and duplicate low-detail cockpit meshes were removed. All team graphics and surface finishes are generated locally. The source archive contained only the FBX and one rear-light image. The exporter does not use its referenced DDS files.

To reproduce the shipped pack after `npm ci`, extract the supplied ZIP outside the repository and run `node tools/prepare-rb22.mjs "path/to/source/f1_2026_rb22.fbx"` from the project root. The game loads the bundled pack directly.

## Real circuits

The venue collection in [sim/venues.json](sim/venues.json) is distributed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). It adapts the [f1-circuits-svg](https://github.com/julesr0y/f1-circuits-svg) minimal black diagrams by julesr0y and [F1DB](https://github.com/f1db/f1db) circuit facts by the F1DB contributors. Both sources are CC BY 4.0. Each record's layout field identifies its source SVG. ApexLab's MIT licence excludes this dataset. Retain attribution when redistributing or adapting it.

We sampled the outlines, connected the Suzuka overpass, aligned the estimated finish lines, rotated to the local start direction, scaled to the published lap distance and compressed the coordinates. We added hand-shaped elevation profiles, generic widths and surface settings. Direction and start alignment were checked against [Tomislav Bacinger's geographic reference](https://github.com/bacinger/f1-circuits). See [THIRD_PARTY.md](THIRD_PARTY.md). The [Formula Timer directory](https://formula-timer.com/circuit) was used to check coverage, lengths and turn counts including Madrid. No game files, background images or map tiles were extracted from either reference site.

| Location | Lap in km | Turns | Source outline |
| --- | ---: | ---: | --- |
| Melbourne | 5.278 | 14 | [melbourne-2](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/melbourne-2.svg) |
| Shanghai | 5.451 | 16 | [shanghai-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/shanghai-1.svg) |
| Miami | 5.412 | 19 | [miami-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/miami-1.svg) |
| Montréal | 4.361 | 14 | [montreal-6](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/montreal-6.svg) |
| Monaco | 3.337 | 19 | [monaco-6](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/monaco-6.svg) |
| Barcelona | 4.657 | 14 | [catalunya-6](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/catalunya-6.svg) |
| Spielberg | 4.326 | 10 | [spielberg-3](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/spielberg-3.svg) |
| Silverstone | 5.891 | 18 | [silverstone-8](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/silverstone-8.svg) |
| Spa | 7.004 | 19 | [spa-francorchamps-4](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/spa-francorchamps-4.svg) |
| Budapest | 4.381 | 14 | [hungaroring-3](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/hungaroring-3.svg) |
| Zandvoort | 4.259 | 14 | [zandvoort-5](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/zandvoort-5.svg) |
| Monza | 5.793 | 11 | [monza-7](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/monza-7.svg) |
| Madrid | 5.414 | 22 | [madring-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/madring-1.svg) |
| Baku | 6.003 | 20 | [baku-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/baku-1.svg) |
| Sepang | 5.543 | 15 | [sepang-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/sepang-1.svg) |
| Singapore | 4.927 | 19 | [marina-bay-4](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/marina-bay-4.svg) |
| Austin | 5.513 | 20 | [austin-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/austin-1.svg) |
| Mexico City | 4.304 | 17 | [mexico-city-3](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/mexico-city-3.svg) |
| São Paulo | 4.309 | 15 | [interlagos-2](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/interlagos-2.svg) |
| Las Vegas | 6.201 | 17 | [las-vegas-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/las-vegas-1.svg) |
| Lusail | 5.419 | 16 | [lusail-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/lusail-1.svg) |
| Abu Dhabi | 5.281 | 16 | [yas-marina-2](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/yas-marina-2.svg) |
| Imola | 4.909 | 19 | [imola-3](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/imola-3.svg) |
| Sakhir | 5.412 | 15 | [bahrain-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/bahrain-1.svg) |
| Jeddah | 6.174 | 27 | [jeddah-1](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/jeddah-1.svg) |
| Suzuka | 5.807 | 18 | [suzuka-2](https://github.com/julesr0y/f1-circuits-svg/blob/main/circuits/minimal/black/suzuka-2.svg) |

## Workshop and documentation

The procedural chassis in src/chassis.ts, its recorded assembly demonstration in hardware/assembly.webm and the OpenSCAD program generated by sim/rc.ts are original MIT work. Documentation screenshots capture the app, including adapted circuit data credited above. The training diagrams, graphs and sensor maps are drawn locally.

## Independent actors

The single and multi actor pairs in public/models, chart and measurements are original MIT work trained with training/ppo.py on ApexLab simulation samples. See [training and evaluation](docs/phase-7-a.md). ONNX Runtime Web 1.22.0 is a lazy-loaded MIT dependency from Microsoft, distributed via npm. Its local JavaScript and WASM are runtime code.

## Race presentation

The menu, racing, last-lap and podium music, event cues, noise layers and motor oscillators are original Web Audio synthesis in src/score.ts and src/sound.ts, MIT. No samples or recordings were imported. The driver and crew bone rigs, opening shot timeline, party spray, trophy, spectator and marshal geometry, rain canopies, flags and GPU motion are original MIT assets in src/film.ts, src/opening.json and src/world.ts. The WebM demonstrations record this game and its credited backgrounds.

## Verification and extension

The benchmark dashboard, device monitor, extension indicator, mock track and practice page artwork are original HTML, CSS, SVG and Canvas work under MIT, in src/benchmark.*, public/controllers.*, extension/bridge.js and src/adapterPage.ts. The packaged ONNX engine is copied from the installed onnxruntime-web distribution under MIT. Its licence is in extension/LICENSE.txt. The test pages reuse the original mark and locally trained actors above.
