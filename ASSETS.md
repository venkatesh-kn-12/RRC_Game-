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
| assets/rb22-0.glb through rb22-3.glb, art_source/rb22.blend and art_source/rb22.bin | Player and opponent chassis, wheels, cockpit and steering meshes | Modified from Dave Love's RB22, CC BY 4.0. See below |
| art_source/rb22-cockpit.blend, assets/rb22-equipment.glb | Number patches projected onto the approved RB22, carbon steering panel, display surface and fitted gloves | RB22 attribution and modification terms below, CC BY 4.0 |
| art_source/spielberg-boards.blend, assets/spielberg-near.glb and assets/spielberg-far.glb | Spielberg first-corner cantilever, weathered enamel and distance numerals | Original Blender design and 1024² texture by ApexLab, MIT. No third-party signage or fonts. |
| src/model.ts, src/livery.ts, src/rolling.ts, src/cockpit.ts, src/raceMarks.ts | Rigging, team colours, paint masks, tyre exposure, helmet, instrument data and livery assignment | Original procedural work, MIT |
| src/world.ts and src/film.ts | Road, scenery, crowd and ceremony code | Original procedural code, MIT. See the spectator, driver and RB22 credits below for loaded art. |
| sim/tracks.ts | Nine fictional layouts, three ovals and spline code | Original, MIT |
| sim/venues.json | 26 resampled and scaled circuit outlines, direction, lengths, turn counts and estimated height profiles | Adaptations, CC BY 4.0. See attribution below |
| src/scenery.ts | Buildings, sand, Monaco tunnel and braking boards | Original procedural work, MIT |
| src/sound.ts | Motor, noise, interaction and signal tones | Original Web Audio synthesis, MIT |

No downloaded driver, team, game, sponsor, sound or typeface files are included. Interface and canvas captions resolve to installed system fonts. Three.js includes the MIT-licensed RoomEnvironment lighting helper, used to calculate a reflection map at runtime. See THIRD_PARTY.md for runtime package notices. The supplied screenshot informed sightlines, wheel layout and timing hierarchy. No screenshot pixels are included.

## Formula car

Model [“2026 Redbull RB22”](https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383) by Dave Love (@Tyler_Dave), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified. The mesh pack is excluded from the code's MIT licence. Keep this credit with the asset and its derivatives.

The supplied FBX was converted to the simulation's coordinate system, scaled to the axles and collision envelope, separated into moving parts, and repacked with three simplified opponent versions. Original materials, UVs, sponsor graphics, number overlays and duplicate low-detail cockpit meshes were removed. All team graphics and surface finishes are generated locally. The source archive contained only the FBX and one rear-light image. The exporter does not use its referenced DDS files.

On 2027-01-02 the [contact shadow](src/carShadow.ts) began using the same modified RB22 under CC BY 4.0. At load time the game projects the fitted chassis and tyres onto a 256 × 128 mask, weights each point by its clearance from the ground and softens the edges. All cars share this texture in memory. It adds no external artwork or download.

At load time the game aligns each rotor with its measured axle, restoring the original camber after spin. It groups rear triangles so the renderer can skip them when the entire rear bounding box lies behind the camera and uses a subset of the same faces to mask hidden cockpit pixels. The full mesh and original texture resolutions remain available on every player quality setting. The Blender finish adds a 2048² lacquer map and two 1024² maps for carbon twill and sidewalls. Radial bands use the axle centre so they stay steady at speed. Twenty-two original markings follow the RB22 paint surfaces. The ten additions are five paired designs, including split nose stripes, a lift-point stencil, scored ribbons and small timing bars. They use the same atlas and draw as the numbers. The player uses #12 and the other numbers are randomized locally once per grid. The letterforms, checker ribbons, stripes and electrical safety marking are drawn procedurally in Blender. The cockpit assembly uses the original RB22 steering axis, a carbon face, mechanical switches, three printed rotary controls and fitted gloves. A shared 2048² atlas holds these details. Blender stills use example telemetry. The browser supplies live gauges, four tyre temperatures, shift lights and a lap clock.

To reproduce the car from the checked-in intermediate pack, run these commands from the repository root with Blender 5.3.1 and native gltfpack 0.22 with Basis support on PATH. The Blender script regenerates the source file, studio GLB and review renders, so back up manual art changes first. Use the GLTFPACK environment variable for a custom executable path.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/finish_rb22.py
node tools/pack-rb22.mjs
blender --background art_source/rb22.blend --python-exit-code 1 --python tools/finish_cockpit.py
node tools/pack-cockpit.mjs
blender --background --factory-startup --python-exit-code 1 --python tools/spielberg_boards.py
node tools/pack-boards.mjs
npm run verify
```

To regenerate the intermediate pack from the original supplied archive, extract it outside the repository and run `node tools/prepare-rb22.mjs "path/to/source/f1_2026_rb22.fbx"` after `npm ci`. The game ships four packed car levels and one packed equipment GLB. MeshoptDecoder decodes geometry, and KTX2Loader transcodes the embedded textures.

### Visual references

[“F1-Ferrari SF26”](https://sketchfab.com/3d-models/f1-ferrari-sf26-019a291542eb4a91a01772429fbb847d) by [vecarz](https://sketchfab.com/heynic), [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) per the supplied credit. Visual reference only. No SF26 mesh, texture, decal or screenshot pixels are distributed. The supplied race photos and cockpit screenshot guide lighting, viewpoint and proportions. Their redistribution rights are unverified. The driver-view screenshot guides the layout and colours. The Blender cockpit is reference-based. No photogrammetry or measured scan data was supplied.

## Shared dry road and sky

The original Spielberg pack now supplies all 38 layouts in Clear, Sunset and Night. The filenames retain their original prefix. Each layout uses its own width, elevation, banking and curvature for the road, rubber and kerbs. The Blender bounce profile is reused across the road width. Only Spielberg uses the authored first-turn marks and braking boards. Other layouts use the same source licences and require no additional downloads of the art once cached.

- [Asphalt 030](https://ambientcg.com/view?id=Asphalt030) by ambientCG, [CC0](https://docs.ambientcg.com/license/). The original photogrammetry covers a 2.2 m square. We combined ambient occlusion with colour, kept the OpenGL normal map and packed roughness with displacement. The scan supplies asphalt detail, including the grain under kerb paint.
- [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) by Greg Zaal with sky edits by Jarod Guest, [Poly Haven CC0](https://polyhaven.com/license). We adapted the 2K panorama for the dome and generated a 512 × 256 Radiance HDR environment for reflections. The existing mountain panorama remains on the horizon.
- ApexLab's kerb cross section and indirect lighting study use Blender and Cycles. The packed source is `art_source/spielberg-clear.blend`. Its exports are `assets/spielberg-clear.glb` with four KTX2 textures and meshoptimizer compression, `assets/spielberg-sun.hdr` and `assets/spielberg-light.json`. The smaller files `spielberg-clear-low.glb` and `spielberg-clear-medium.glb` are downsampled from that same Blender export. Ultra uses `spielberg-sun-ultra.hdr`, the original CC0 2K sky. The JSON holds the kerb profile and 128 irradiance samples across the reference straight. See [build steps and scope](docs/clear.md). The source photos and cockpit screenshot supplied for direction remain outside the game.

## Spielberg start-light gantry

[Original Blender model](art_source/spielberg-gantry.blend) and [review views](art_source/references/index.html#gantry). The [authoring script](tools/spielberg_gantry.py) creates the structure, ladder and rail hardware, truss, twin-lens start banks, timing housing and original ApexLab sign graphics. Model, procedural textures and clock code are original project work under MIT. The [reference photograph](https://commons.wikimedia.org/wiki/File:Start-Ziel_Red_Bull_Ring.jpg) by Fitschy99 is [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). See the original file credit below. It guided the layout of the fascia, lights and hanging display. No photograph pixels or sponsor lettering were used.

The source bridge fits the 14 m Spielberg straight, 22 m along the start axis. Dimensions are estimates from the game layout and reference. The [packer](tools/pack-gantry.mjs) uses gltfpack 0.22, Meshopt and KTX2. Each layout downloads only its selected tier. Race, replay and Ultra photo share the same clock and two synchronized banks of five twin lamps. The second Blender revision moved the clock left and spaced the banks apart to keep the signals visible around the cockpit halo. Each signal uses one shared material across both banks.

**2027-01-02 · 38 layouts.** [Runtime fitting](src/gantry.ts) keeps the original print at Spielberg. The other 37 use the same Blender geometry with an original CanvasTexture sign bearing the circuit name and theme colour. The game draws the lettering using the device’s installed sans-serif font. No font files are distributed. The span expands for wider walls and the bridge follows the local start direction. These adaptations are original ApexLab work under MIT. The structure is a common game asset, with no claim of survey accuracy at individual venues.

| File in `assets/` | Triangles | Bytes | Fascia width |
| --- | ---: | ---: | ---: |
| `spielberg-gantry-low.glb` | 718 | 31,484 | 512 px |
| `spielberg-gantry-medium.glb` | 1,458 | 39,672 | 512 px |
| `spielberg-gantry-high.glb` | 3,078 | 61,996 | 1,024 px |
| `spielberg-gantry-ultra.glb` | 5,274 | 80,560 | 1,024 px |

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

The Rain effects in `src/rain.ts`, `src/rainSurface.ts`, `src/world.ts`, `src/gpu.ts` and `src/hud.css` use procedural streaks, spray, clouds, water, grading and visor droplets. The alpine reflection reuses the existing ridge panorama. The local banked mirror uses the oblique clipping technique from [Three.js r180 Reflector](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/objects/Reflector.js) ([MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)). No new image or model files were imported for Rain.

**Audience setup, 2027-01-01.** No new crowd models, animations, grandstand geometry or generated assets have been shipped. The following tools and sources are for local authoring and reference.

| Item | Source and licence | Status |
| --- | --- | --- |
| MPFB 2.0.18 | [MakeHuman Community](https://static.makehumancommunity.org/mpfb/downloads.html), [Blender Extensions](https://extensions.blender.org/add-ons/mpfb/), GPL-3.0-or-later | Verified against the repository SHA-256 digest. Installed in Blender 5.3.1. The bundled Mixamo rig and weights are available. |
| MakeHuman system assets | [MakeHuman system pack and item credits](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Installed the official CC0 ZIP in MPFB's user library. Verified 421 files. The pilot uses the components below. |
| Mixamo Rig 1.11.11 | Mixamo, user-supplied `30377-artwork-mixamo_rig.zip`, GPL-2.0-or-later per `mixamo_rig/__init__.py` | Inspected only. It depends on obsolete Blender APIs and contains no motion clips. Separate FBX assets need their own records. |
| `spielberg-grandstand.jpg` | [Voestalpine Tribüne Spielberg](https://commons.wikimedia.org/wiki/File:Voestalpine_Trib%C3%BCne_Spielberg.jpg) by Nico Hofer, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Original photo, reference for stairways, facade and spectator scale. |
| `spielberg-start-finish.jpg` | [Start-Ziel Red Bull Ring](https://commons.wikimedia.org/wiki/File:Start-Ziel_Red_Bull_Ring.jpg) by Fitschy99, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Original photo, reference for catch fences and pit buildings. |
| `spielberg-spectators.jpg` | [FIA F1 Austria 2018 race scene 11](https://commons.wikimedia.org/wiki/File:FIA_F1_Austria_2018_race_scene_11.jpg) by Lukas Raich, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Original photo, reference for crowd density and colour. |

The three photographs are stored unmodified in `art_source/references/`. [Local guide](art_source/references/index.html) and `art_source/spielberg-references.blend` link to them. The Blender scene contains three non-rendering image empties. Keep the photos and real-world marks out of runtime assets.

**Three spectator studies, 2027-01-01.** The [review board](art_source/references/index.html#people) shows the Blender sources at frame 160. [Editable scene](art_source/spielberg-spectators.blend) and preview GLBs are for local review. The running game still uses the existing spectators.

| Character and GLB prefix | MakeHuman CC0 components from the system pack | User-supplied Adobe Mixamo clip in `art_source/mixamo/` |
| --- | --- | --- |
| Arun · `arun` | `middleage_asian_male`, `short01`, `eyebrow003`, brown eyes, `male_casualsuit02`, `shoes02`. Teal knit and denim. | `Sitting Victory.fbx` · seated, 336 frames |
| Imani · `imani` | `young_african_female`, `afro01`, `eyebrow005`, brownlight eyes, `female_casualsuit01`, `shoes02`. Ochre knit and denim. | `Victory (1).fbx` · seated cheer, 367 frames |
| Luca · `luca` | `middleage_caucasian_male`, `short02`, `eyebrow007`, green eyes, `male_casualsuit04`, `shoes03`. Rust knit and denim. | `Victory.fbx` · standing cheer, 513 frames |

- Each character uses a shaped MPFB human with hands, `low-poly` eyes, `eyelashes01`, `teeth_shape01`, the built-in Mixamo-compatible rig and fitted clothes. ApexLab adjusted expressions, skin and hair shading, sleeve weights, shirt materials, trim and poses. The Blender studio, review script and six PNG renders in `art_source/references/people/` are original project work. Third-party terms still apply to the source assets.
- Motion is subject to [Adobe's Mixamo terms and FAQ](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html). Keep source FBXs and editable motion files private. Donor meshes were removed. The three 52-bone animations were retargeted from 60 Hz source timelines, sampled every other frame and aligned at frame 160 for the portraits.
- [Spectator wardrobe study](art_source/references/meshy-spectator-sheet.png) by [Meshy](https://www.meshy.ai/), unmodified, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) under the [free-plan output terms](https://www.meshy.ai/terms-of-use). Task `01a2d23f-6991-712c-a075-2982fa3e3a03` used 3 credits. Local visual reference only. No Meshy pixels or models are included in the game.
- `tools/spielberg_people.py` builds the study from a fresh Blender 5.3.1 scene with MPFB 2.0.18, the installed pack and the three clips above. The script protects the existing study. It writes intermediate skinned GLBs to `artifacts/fans/`. Pass a single view after `--` on the saved study to render one of `arun`, `imani`, `luca`, `final-front`, `final-side` or `three-quarter`.
- `node tools/pack-spectators.mjs` uses gltfpack 0.22 on PATH or specified by `GLTFPACK`. It writes each prefix with `-low.glb`, `-medium.glb`, `-high.glb` and `-ultra.glb` under `assets/spielberg-fans/`. All 12 previews retain one skinned clip with Meshopt compression and KTX2 textures capped at 512, 1024, 1024 and 2048 pixels respectively. Use `--check` to validate the files against the intermediates and write `artifacts/fans/levels.json`.

### Spielberg start-straight audience · 2027-01-01

[Blender study](art_source/spielberg-grandstand.blend) · [In-game and Blender views](art_source/references/index.html#stand). The scene named **Spielberg start straight** contains three linked bays for review. **Audience sources** stores the eight MPFB rigs, pose meshes and the four versions of the structure. The user approved Arun, Imani and Luca from the studies above. Their components and the following five bases use the same [MakeHuman CC0 system pack and item credits](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), with the same shared eyes, teeth and lashes as the studies. The exported crowd meshes omit teeth and lashes to reduce cost.

| Base | Skin, hair, brows, eyes, outfit and shoes | Motion source and changes |
| --- | --- | --- |
| Arun | See Arun above | Sitting Victory, seated applause |
| Imani | See Imani above | Victory (1), seated cheer |
| Luca | See Luca above | Victory, standing cheer |
| Nora | `young_caucasian_female`, `ponytail01`, `eyebrow003`, blue, `female_sportsuit01`, `shoes02` | Victory, standing wave |
| Dev | `young_asian_male`, `short03`, `eyebrow005`, brown, `male_casualsuit01`, `shoes03` | Sitting Victory, two-handed phone grip |
| Rae | `middleage_asian_female`, `bob01`, `eyebrow007`, grey, `female_casualsuit02`, `shoes02` | Victory (1), seated applause |
| Eli | `young_african_male`, `short04`, `eyebrow005`, brown, `male_casualsuit03`, `shoes03` | Victory, raised fists and jump |
| Mira | `young_caucasian_female`, `long01`, `eyebrow003`, green, `female_casualsuit01`, `shoes02` | Sitting Victory, seated wave |

- All motion originates in the three user-supplied Adobe Mixamo FBXs listed above, subject to [Adobe's Mixamo terms](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html). Additional forearm and hand poses, stance, vertical offsets, colour sampling and vertex motion were authored in Blender. Only the posed figures and derived imagery enter the game. The source clips remain local.
- The original ApexLab structure, stepped deck, stairs, railings, seats, trusses, roof, fence returns, fictional VELORA fascia, phone and placement code use the project MIT licence. The images in `art_source/references/stand/` are four Blender review renders and two game captures. Existing credits for the visible car and scenery apply. No real signage, Meshy images or third-party generated props are embedded.
- The Blender context road reuses the [ambientCG Asphalt 030](https://ambientcg.com/view?id=Asphalt030) colour scan. The studio sky reuses [Poly Haven Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). Both are CC0 and credited above. The three reference photographs guided proportions and seating density only.

| Runtime GLBs in `assets/` | Bay triangles | Per-person triangle range | Atlas size cap |
| --- | ---: | ---: | ---: |
| `spielberg-bay-low.glb`, `spielberg-fans-low.glb` | 3,580 | 401–710 | 512 px |
| `spielberg-bay-medium.glb`, `spielberg-fans-medium.glb` | 10,640 | 1,181–1,862 | 768 px |
| `spielberg-bay-high.glb`, `spielberg-fans-high.glb` | 18,968 | 2,333–3,714 | 1,024 px |
| `spielberg-bay-ultra.glb`, `spielberg-fans-ultra.glb` | 23,336 | 4,911–7,370 | 1,024 px |

The bay GLBs also carry a two-triangle card with a KTX2 sheet rendered from all eight pose meshes. Each fan GLB includes eight Meshopt-compressed figures with vertex colours and three morph targets relative to a watching pose. The middle rows reuse Low and the distant cards use the sheet. No direct imports of the standalone study GLBs.

`tools/spielberg_grandstand.py` builds the study from a fresh Blender session with the pilot dependencies and `artifacts/clear/Asphalt030_1K-JPG_Color.jpg`. It safeguards the existing source file. For one image from the saved study, pass `-- driver`, `-- front`, `-- side` or `-- quarter` after the script. `node tools/pack-grandstand.mjs` packs the Blender intermediates with gltfpack 0.22 and updates the download sizes. Append `--check` to inspect the existing GLBs.

### Shared circuit kit and surroundings · 2027-01-02

The approved Spielberg stand and crowd above are reused at their original scale. Asset filenames retain the pilot name. Circuits use different numbers of whole bays, seat seeds and trim colours. The same third-party source licences apply to all uses.

The [editable Blender kit](art_source/circuit-kit.blend), `tools/circuit_kit.py`, [three review views](art_source/references/index.html#kit) and four `assets/circuit-kit-*.glb` exports are original ApexLab work, MIT. The start-finish reference above guided proportions. No photo pixels or third-party branding are embedded. The models use vertex-coloured PBR materials, with a shared KTX2 sheet for the existing crowd. The table gives triangle counts per component, excluding runtime repetitions.

| GLB component | Construction and usage | Low | Medium | High | Ultra |
| --- | --- | ---: | ---: | ---: | ---: |
| PitBlock | 20 m garage frontage, three recessed shutters, balcony, gallery, roof equipment, end wall and vent | 1,104 | 2,184 | 3,060 | 4,536 |
| Post | Raised marshal booth, stairs, visor and signals | 228 | 336 | 360 | 384 |
| Tower | Tapered floodlight mast, brackets, three lamp housings | 128 | 252 | 640 | 692 |
| Tent | Paddock tent with pitched roof and coloured valances | 120 | 168 | 312 | 384 |
| Guard | Corrugated three-rail barrier and support posts | 96 | 168 | 180 | 216 |
| Fir | Tapered trunk and layered irregular foliage | 202 | 762 | 1,526 | 2,494 |
| Tussock | Instanced grass blades | 60 | 126 | 192 | 258 |
| Stones | Irregular rock cluster for coastal and desert verges | 144 | 208 | 272 | 336 |

Run `tools/circuit_kit.py` in a fresh Blender 5.3 session with the pilot dependencies. It protects the existing source. Use one of `-- front`, `-- side` or `-- quarter` with the saved source for a single check. `node tools/pack-grandstand.mjs --kit` produces the four Meshopt GLBs with gltfpack 0.22. `--check` validates the complete trackside export set. The in-game placement and colour variations are defined in `src/circuitKit.ts`.

**OpenStreetMap building outlines** — [Adapted dataset](assets/venue-footprints.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). This data is separate from the project's MIT code and CC BY circuit diagrams. The real circuit selector and multiplayer picker link to attribution and the adapted database. Keep the notice and downloadable data with distributed versions.

The January 2027 Overpass extract covers building ways within 300 m of the start points, extended to 760 m at Jeddah. [Tomislav Bacinger's circuit coordinates](https://github.com/bacinger/f1-circuits) provide the origins under MIT, with the notice in [THIRD_PARTY.md](THIRD_PARTY.md). The offline script `tools/venue-footprints.mjs` reads `circuits.geojson`, `venue-buildings.json` and `jeddah-buildings.json` from `artifacts/grandstand/`. It filters closed outlines, removes personal and address tags, quantizes positions to decimetres and retains source IDs. The game rotates the outlines into each circuit's grid frame and excludes footprints encroaching on the road or the custom paddock. No external map requests occur while driving.

Of 668 displayed outlines, 151 use mapped heights, 126 use storey counts and 391 use approximate heights based on footprint area. The walls and roofs use original game materials. The geometry is stylized. Jeddah uses the coastal kit because the two nearby candidate outlines failed the clearance check.

## Helmeted drivers and winner’s podium

The [Blender review board](art_source/references/index.html#celebration) contains project renders. Third-party terms for the content shown still apply.

| Source | Licence | Changes and use |
| --- | --- | --- |
| User photos `627f5f368d9ff6e7948ed65bde9622ac.jpg`, `2fdf3d65aea04073106ed165c15e76d4.jpg`, `8e6f2713b217258c33bb5dedbe5832dc.jpg` and `0b00135f27b881343a8334a9118f81e9.jpg` | Photographer and redistribution rights unknown. Reference only. | First image guided the stepped podium, formal pose and foreground car. The others guided helmet proportions, suit panels, gloves and the salute. No photo pixels, real identities, sponsor artwork or team liveries are shipped. |
| Luca from `art_source/spielberg-spectators.blend`, MPFB and [MakeHuman system assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) including `male_casualsuit04` and `shoes03` | CC0 1.0 base and system clothing. Original project additions MIT. | In [celebration-driver.blend](art_source/celebration-driver.blend) the suit, boots, sleeves and gloves follow the weighted body. Removed facial geometry, hair, eyes and skin maps. Added fitted trim, collar, full helmet, opaque mirrored visor, vents and a 512² procedural KTX2 twill map. One reusable driver for the opening, crew and podium. |
| User's `art_source/mixamo/Victory.fbx` | [Adobe Mixamo terms](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html). Keep the source FBX private. | Adapted the existing 52-bone retarget to stand with hands behind the back, then extend both arms. Only the character-bound animation is used by the game. |
| [celebration-podium.blend](art_source/celebration-podium.blend) | Original ApexLab stage assets, MIT. Character and car credits apply separately. | Green backdrop, rank lights, numbered round plinths, bottles and apron. The stage export excludes the preview drivers and car. |
| Model [“2026 Redbull RB22”](https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383) by Dave Love (@Tyler_Dave) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified | Reuses the modified RB22 credited above. Parked without a driver, with the winner’s colour and number selected at runtime. |

The [driver](tools/celebration_driver.py) and [podium](tools/celebration_podium.py) scripts prepare the four Blender levels. [Packing](tools/pack-celebration.mjs) applies Meshopt compression. All eight GLBs retain the respective source terms above.

| Runtime file in `assets/celebration/` | Low triangles | Medium | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| `driver-{tier}.glb` | 3,852 | 7,690 | 15,415 | 21,132 |
| `podium-{tier}.glb` | 2,298 | 2,910 | 4,068 | 5,748 |

## Tyre smoke

The 2027-01-02 revision uses the existing per-wheel telemetry and procedural volumes for the entire grid. Lock-up, driven-wheel spin, lateral slides and temperature affect emission. No new external assets were added. Podium liquid spray is disabled. The bottles remain static props.

- The user supplied `786af3f1b75346baaa3628612a82f636.jpg` from Downloads as visual reference on 2027-01-02. Creator and licence unverified. Only the pale colour, layered density and soft plume edges informed the effect. The image stays outside the project. No pixels, sponsor marks, livery or fire were imported.
- [Procedural tyre smoke](src/tyreSmoke.ts) is original ApexLab code under MIT. It generates a 32 × 32 × 32 noise texture in memory and samples it in the smoke shader. There is no external texture or model download.

## Original game audio and presentation

The menu, racing, last-lap and podium music, event cues, noise layers and motor oscillators are original Web Audio synthesis in src/score.ts and src/sound.ts, MIT. No samples or recordings were imported. The opening timeline, ceremony effects, procedural scenery and animation code are original MIT work. Loaded characters, movements and cars retain the asset terms above. The WebM demonstrations record this game and its credited backgrounds.

## Loading and garage films, winner’s cup and applause · 2027-01-02

- [Review movies](docs/video.md#the-two-films), `public/loading-*.mp4` and `public/grid-*.mp4` use the modified model [“2026 Redbull RB22”](https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383) by Dave Love (@Tyler_Dave), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [Formula car](#formula-car) for prior modifications. The shots omit race vinyl, brands and numeric instrumentation. Camera, lighting, runtime paint treatment and synthesised effects were created for the project. The game retains its clickable garage credit.
- The [driver](#helmeted-drivers-and-winners-podium) reuses the clothed CC0 MPFB base, closed helmet and existing user-supplied Mixamo motion under the terms recorded above. The existing podium actions use a two-handed raise and looping applause. The private source FBX and editable files stay local.
- Garage to grid uses the existing Spielberg spectators and grandstand under the terms recorded above. The source exports `artifacts/grandstand/spectators.glb` and `bay-ultra.glb` supply the animated 4.75–7.25 second close-up. Placement, colours, camera motion, doorway, apron and exit lighting are original to this edit. The live fallback uses the circuit stand or a wheel detail. The winner sequence uses original camera paths, rear-wheel animation, existing tyre smoke and a procedural lens transition. No outside footage was added for these shots.
- The unbranded gold cup, two handles, onyx foot, panel placement and new motion work are original project additions under MIT. Blender sources are `art_source/celebration-awards.blend` and `art_source/celebration-cup.blend`. The existing four driver and stage tiers in `assets/celebration/` now contain the actions and prop. The [podium review](docs/previews/films/podium.png) uses the same car and driver credits. No new third-party models, textures or music were added.

## Private opening film inputs · 2027-01-02

The user supplied the following files locally. [Review notes](docs/video.md#footage-review) describe the selection. Originals stay private. No source soundtrack, style-reference footage or test speech is included.

| Source | Provenance and use |
| --- | --- |
| `style reference/Video-30560.mp4`, `Video-79989.mp4`, `Video-97725.mp4` | Third-party edits, creators and licences unverified. Lighting, camera and framing study only. |
| `raw videos/ApexLab-drive.webm` | Earlier gameplay recording. Underlying assets retain their original terms. Reviewed for the garage-to-grid handoff. |
| `raw videos/Racing_driver_prepares_and_starts_6e957fb3.mp4` | User-supplied source. Closed visor only, frames 90–116, cropped, slowed with motion interpolation and colour graded. Used at 2.50–4.75 s in both Garage to grid review and runtime editions. Original creator and redistribution rights unverified. |
| `raw videos/Driver_entering_racing_car_e7af8818.mp4`, `Racing_driver_entering_cockpit_b4df13f2.mp4`, `Racing_driver_prepares_for_race_554c41b3.mp4` | User-provided references, origins and redistribution rights unverified. Inspected low-resolution samples. The last clip also supplied a one-second local video encoding test. |
| `artifacts/video-engine/` | Ignored diagnostics only. Includes local samples, original synthetic colour tests and a generic Edge TTS voice check. No licence for release of the speech test assumed. |

## Verification and extension

The benchmark dashboard, device monitor, extension indicator, mock track and practice page artwork are original HTML, CSS, SVG and Canvas work under MIT, in src/benchmark.*, public/controllers.*, extension/bridge.js and src/adapterPage.ts. The packaged ONNX engine is copied from the installed onnxruntime-web distribution under MIT. Its licence is in extension/LICENSE.txt. The test pages reuse the original mark and locally trained actors above.
