# ApexLab

## Token and testing rules

- Start with [PROJECT_MAP.md](PROJECT_MAP.md). Read only the files relevant to the task. Keep the map short and update it when folders or main files change roles.
- Keep [PROGRESS.md](PROGRESS.md) as the original planning snapshot. At each milestone, compare the work with its checklist and update [the project log](docs/project-progress.md) with completed work, evidence and remaining checks. Keep estimates separate from measured results.
- After a change, run only the type check (`npm run check`) and tests covering the changed files. Run the full suite and build (`npm run verify`) only before a commit.
- Before each push, check the affected game flow in a browser and inspect how it looks. Use a local build and keep review screenshots under `artifacts/`. For other work, only playtest or take screenshots on explicit request. Give the user 3–5 short steps to check the change themselves. Treat other browser checklists in the docs as manual instructions.
- Write physics and game logic checks as scripts that print only pass/fail and any failing values.
- Trim long output to errors only. Do not include full logs.
- Render one low-resolution image per check. After at most three fix rounds, stop and ask the user before continuing.
- After two failed attempts to fix the same bug, stop and explain what you tried.

## Environment and audience

- Do not use Higgsfield. Prefer CC0 Poly Haven and ambientCG assets, then original Blender work. Use OpenStreetMap for real surroundings with attribution. Limit fictional branding to trackside signs.
- Use MPFB bodies with faces, hands, hair and real clothing, the user's Mixamo clips in `art_source/mixamo/` and photos in `art_source/references/`. If MPFB or the files are missing, stop the art task and tell the user. Show three close-up people for approval before building the crowd. No primitive people.
- Build one grandstand section on one circuit first. Compare a driver's-eye Blender render against the photos, fix defects, then show the in-game view and FPS for approval before other circuits.
- Use Meshy for reference images with free credits only. For special props, supply an image and prompt for the user to generate on Meshy's free tier. The user places GLBs in `art_source/meshy/`. Add Meshy to the game credits if its models are used.
- Confirm Blender MCP responds before art work. Clean every generated model in Blender, correct metric scale, geometry and PBR materials, reduce polygons and make Low, Medium, High and Ultra versions. Keep editable sources in `art_source/` and optimized exports in `assets/`.
- Record each asset, source, licence, modifications and usage in [ASSETS.md](ASSETS.md).

## Camera review

- Keep cockpit and top views unchanged. The user drove and approved chase on 2027-01-02 and authorized replay work.

## Car artwork and rendering

- Keep every driver helmeted in every shot. Use an opaque closed visor and exclude face geometry and facial textures. For a full podium, show three different suit colours and park the winning RB22 side-on across the foreground.

- Read [the graphics progress tracker](docs/graphics-progress.md) before continuing visual work. Update it after each pass with the actual scope, benchmark conditions, limitations and next approval checkpoint. Keep untested targets separate from measured results.

- Use only the supplied RB22 geometry for the player and every bot. Use the same asset in the garage, multiplayer, replays, ghosts, benchmark and opening sequence. Keep the original archive and unprocessed artwork outside the shipped game.
- Keep the player's car #12. Give each rival a distinct random two-digit number for the race. Use original, unbranded markings only. Avoid sponsor graphics, team logos, real driver designs and wordmarks on the bodywork, tyres and cockpit. Keep functional gauges and inspect both sides for reversed digits. The SF26 and supplied images are visual references only. Never include their meshes, textures, pixels or decals in the game.
- Only describe a cockpit as photoscanned when it has verified scan provenance. Record the source and licence, or the original overlapping photographs and scale measurements, in ASSETS.md.
- Preserve full player mesh detail and high-resolution paint, cockpit and instrument textures on every quality setting. Generate lower-detail opponent geometry from that same source, share buffers and blend by camera distance without visible popping.
- Fit the visual chassis to the existing physics size and pivot. Keep front steering, four independent wheel rotations and suspension travel, and the driver's steering wheel animated from the simulation. Do not change physics, handling, or AI to fit artwork.
- Keep this credit visible and clickable in the garage and retain it in ASSETS.md with the modification history. Model [“2026 Redbull RB22”](https://sketchfab.com/3d-models/2026-redbull-rb22-0a3d24a58e0549d591a5a48c22eec383) by Dave Love (@Tyler_Dave), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), modified.
- For requested car benchmarks, compare measured FPS with 1 and 20 cars under matching conditions. Report the GPU, resolution, quality, sample interval and whether all cars are in view. For requested driving checks, inspect the cockpit, steering, mirrors and transitions in motion.
