# ApexLab

A browser racing game with a shared TypeScript simulation, a track editor, local time trials and real-time multiplayer rooms. Open Academy for twelve lessons, browser training, model comparisons and an RC planning studio.

![Melbourne from the driver's seat](docs/previews/melbourne.png)

[View the circuit selector](docs/previews/circuits.png) · [Preview the race menu](docs/previews/home.png) · [Invite a friend](docs/previews/room.png) · [Training preview](docs/previews/training.png)

[Phase 7 report](docs/phase-7.md) · [Neural training](docs/phase-7-a.md) · [Opening and event system](docs/phase-7-b.md) · [Local driver extension](extension/README.md) · [Benchmark and input tests](docs/benchmark.md) · [Private internet test](docs/playtest.md) · [Demo](docs/demo.md)

## Launch

Use Node 22.14 or newer and npm on the host. From the project directory run

```sh
npm ci
npm run dev
```

Open the local address Vite prints. A desktop browser with WebGL 2 and hardware acceleration is recommended. The first interaction enables audio. For a local production build, use `npm run build` followed by `npm run play`. The default production address is http://127.0.0.1:4173/. Set PORT to choose another port.

## Race with friends

1. Open the same hosted game website. Choose **Multiplayer → Enter Lobby → Create room**. A name is optional.
2. Choose the circuit, weather, laps, contact and bots. Select **Copy code** to send the six characters, or use **Copy invite** or **Share**.
3. Friends open **Multiplayer** and paste the code, or follow the invite. Select **Join room**. The grid supports eight people and twelve bots.
4. Everyone selects **Ready up** after the final settings change. The host selects **Start race**.

See [Hosting ApexLab](docs/hosting.md) for the free Render Blueprint, an optional Vercel frontend and the production checks. Hosted players need no installation, account, shared Wi-Fi or network configuration. For a private LAN session only, the host can still run `npm run lan` on a trusted network and open a printed LAN address.

## Drive

Start in **Circuits → Real circuits**. The red dot marks the start. Choose a route, then **Race Setup** to change conditions, laps or brake help. **Garage** changes your paint and team. **Time Trial** can show your local best lap as a ghost. Use **Physics Lab** to watch a pilot and take over with the controls.

| Input | Action |
| --- | --- |
| W or ↑ | Accelerate forward, including after reversing |
| S or ↓ | Brake, then hold for 0.3 seconds at a stop to reverse |
| A / D or ← / → | Steer |
| Space | Skip the intro or brake while driving |
| C | Cycle Driver, Top and Chase |
| R | Reset on the track |
| L | Show the physics graphs |
| F3 | Toggle performance overlay |
| T | Clear the visor |
| Escape | Pause or open options |
| Gamepad | Left stick steers, triggers control throttle and brake, Y cycles views, X resets, Start pauses |

On a phone, steer with the arrows and hold **Gas** to accelerate. Hold **Brake** through a stop to reverse, then release to stop backing up. Tap **Reset** above the track to return to the road. Use the four-corner button in the menu, race toolbar or pause menu to enter or exit fullscreen. If the browser blocks fullscreen, try **Add to Home Screen** and launch ApexLab as an app.

Use the distance boards as landmarks. Brake while the car is straight and release pressure as you turn. Accelerate progressively as you unwind the steering. Try braking at the same point in rain to see how much grip changes. Brake help is optional and off by default. The line is an estimate and the car has an automatic gearbox.

## Learn and train

[Independent PPO drivers](docs/phase-7-a.md) can race immediately from Academy → Models. Choose the mixed or single baseline in either seat. Start the Python queue with npm run train to fit a new driver. The earlier offline experiments remain available below the neural panel.

Open **Academy** for the short lessons. Quiz progress is local. Under **Training**, choose the browser target and start eight updates. Compare the next run, or use a recording from a manual time trial for imitation. Track progress and estimates are explained in the [training report](docs/phase-3.md). **Models** compares your saved policy with your own driving or another policy. The multiplayer entry panel lets each person choose a saved policy.

**RC Studio** provides a virtual bench, disturbance tests, a printable floor plan and chassis export. Read the [hardware guidance](hardware/README.md) before interpreting the estimates. The included templates are disarmed examples with no physical motor output.

Python is optional for regular players. For the Gym interface, install the packages in training/requirements.txt in an isolated environment. Use npm run train for the separate local queue. Docker users can run docker compose up --build to start the web app and queue on loopback. The browser training worker runs locally even without the queue. See [architecture and API](docs/architecture.md).

## Testing and development

- `npm run check` runs strict TypeScript checking. `npm test` requires Python on PATH and covers vehicle behaviour, circuit laps, determinism, the Python bridge and room authority.
- `npm run bench` compares fixed-step rates and times a 20-car grid. `node --import tsx tests/calibrate.ts` prints dry-straight metrics.
- With the dev server running, `npm run e2e` runs Chrome through Playwright. `node --import tsx tests/courses.ts` checks the on-track view at six venues. Override APEX_URL if the server uses a different port. The default is http://localhost:5173. Set CHROME_CHANNEL to use another installed Chromium channel. Artifacts go under the ignored artifacts directory.
- Simulation code is in [sim](sim). The browser client is in [src](src), the room authority in [server/rooms.ts](server/rooms.ts), and the static host in [server/play.ts](server/play.ts). The Python bridge uses Node and tsx locally. Browser visitors need neither.
- Settings, best-lap ghosts and custom circuits use browser storage. An invitation shares the room address and code. Room names, controls and positions are exchanged with that server. Rooms are ephemeral.

## Project notes

[Driving](docs/phase-1.md) · [Academy](docs/phase-2.md) · [Training](docs/phase-3.md) · [Model races](docs/phase-4.md) · [RC Studio](docs/phase-5.md) · [Platform checks](docs/phase-6.md) · [Contributing](CONTRIBUTING.md) · [Decisions](DECISIONS.md) · [Changelog](CHANGELOG.md) · [Track sources and artwork](ASSETS.md) · [Third-party notices](THIRD_PARTY.md)

Original code is MIT licensed. The venue data and modified RB22 model are CC BY 4.0. See [licence](LICENSE) and [credits](ASSETS.md) before redistributing.
