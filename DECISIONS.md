# Project decisions

- The second brief governs the three driving cameras. Garage orbit and post-finish cameras operate outside the driving cycle.
- Make the standalone racing game independently playable. Load Academy, training, model races and RC Studio only when needed. The optional extension installs separately.
- Use strict TypeScript, Vite, Three.js and ws. A small typed settings object and explicit lifecycle functions are sufficient for this release. The Node room server attaches to the same local HTTP server. Rooms and reconnect sessions are in memory.
- Python calls the original TypeScript via a persistent Node child process and JSON lines. This keeps one implementation of the equations and avoids a second port. It requires Node locally. A WASM build and a Gymnasium interface remain future work.
- The initial menu uses an original compressed studio still with restrained motion. It stays red when changing teams. Users inspect the chosen body paint in the interactive garage and drive it on track. The live car consists of procedural surfaces, tubes and meshes. There are no external meshes to compress or distribute.
- For the menu, use a low front three-quarter view with the car on the right and dark negative space behind short controls. [Visual Education's rim-lighting reference](https://visualeducation.com/class/professional-car-photography-side-view/) informed the edge highlights. The mode, garage and HUD breakdown in [Overdrive Blast on Dribbble](https://dribbble.com/shots/25504030-Overdrive-Blast-UI-UX) informed separation of race entry from vehicle setup. No reference graphics were reused.
- For the driver's view, the supplied reference guided the visible front tyres, structural hoop, curved body sides, instrument panel and timing split across the upper corners. The car, wheel, team colours and drivers are original.
- Keep render-only randomness separate from simulation. The speed comparison runs the same car with a 120 Hz update in a headless process. The road grade changes acceleration. Crest curvature affects vertical load. The road can bank at oval turns and the two profiled Zandvoort turns. Those profiles are game approximations.
- The local game uses generated effects. There is no commercial audio or embedded music.

- The user's later request for real tracks takes priority over fictional-only courses in the first brief. Use location names and independently licensed layout data. [Room539](https://room539.com/games/3d-racing/) and the screenshots informed the invite and race-configuration workflow. The [Formula Timer list](https://formula-timer.com/circuit) informed the selection of 25 locations, with Imola added from the screenshots. Melbourne opens by default. There is no affiliation with a circuit, championship or racing team.
- Keep nine fictional routes and three sizes of banked oval. Editors can share local JSON and deep links. Network races use built-in tracks so everyone gets the same geometry and the server never executes or stores an uploaded layout.
- The setup selects the starting fuel load by race distance with a minimum reserve. The sandbox tops up at low fuel so extended experiments keep running. The default room life is limited to an hour after launch. All drivers share the host's aid preset in rooms.
- The in-car minimap and circuit picker project the same centreline back to the source orientation. The road and on-track lap tests sample the same spline. Approximate corner widths, elevations, scenery, sector boundaries and driving lines still need survey data to improve accuracy. An independent model and original art keep the project separate from the reference games.

- The Academy uses a bounded numeric assignment language shared by sliders and the code editor. Classroom assignments and anonymous progress travel as codes and local files.

- Use one TypeScript residual PPO implementation for browser and Python workers to preserve identical model features and avoid duplicating a training stack. The ONNX graph contains the linear adjustment layer. Metadata identifies the required base driver. Import checks the weights and graph bytes before use.

- Store rankings in memory for server-verified one-lap ghost rooms. Verify with an independent state advanced from the same server inputs. The opt-in extension only supports the project's linear ONNX policy and collaborating pages.

- Keep hardware examples disarmed by default with no physical output mapping. The RC model is an educational approximation for bench planning. Hardware integration requires measured calibration and an independent stop.

- Keep progress in a local guest profile with export and deletion. Add a driver guide, quality checks, container configuration and a client loading signal for shared race starts.

- Retain offline experiments and the original import format for existing users. New independent actors use PyTorch, Stable-Baselines3 and the same TypeScript simulation. Evaluate at the Gym rate separately from the live 240 Hz server. Keep trusted checkpoints local and exchange only the bounded ONNX format.

- Compose the score directly with Web Audio for beat scheduling and reactive mixing. Use rigid mesh segments parented to bones, instanced spectators and a vertex shader. Keep the real countdown authoritative. Camera flashes and flares require opt-in. Provide measurement only through the local measure query switch.

- Use a dedicated extension window to own the worker and its stop controls. Require explicit origin confirmation before injection. Limit the adapter to opt-in local pages and document synthetic input limitations.

- Compare the entire serialized vehicle at 60 checkpoints across three circuits. Keep pilot inputs and the 240 Hz transition identical between engines. Preserve the Chromium PDF export test and additionally inspect the rendered print layout across engines. Continue silently when Web Audio is unavailable.
- Treat injected packet loss as dropped application input or snapshot messages on loopback. Keep connection and join messages reliable. Separate forecast error from server replica agreement. Sample the combined test process including the clients. Avoid spending physics steps on an entirely disconnected, completed field during its reconnection grace period.
- Keep the shared lazy Three.js module intact so geometry and shader code is shared across driving and the garage. Precompress production assets at build time and verify the actual response bytes. Load the benchmark only on request, collect device identifiers only in test modes, and let the user export locally.

- Keep assistance local to neural duel seats. The default is zero. Optional pilot input is mixed in action space before the automatic gearbox. Room records, imitation samples, evaluation, extension runs and cross-runtime parity use the independent policy.
- Use separate presentation and simulation clocks. Long frame intervals can advance the opening or countdown by up to 750 ms. The 120 ms per-frame catch-up ceiling for physics remains in place. Reuse the resolution tuner while the opening garage is visible.
