# ApexLab

A browser racing game with a shared TypeScript simulation, a track editor, local time trials and real-time multiplayer rooms. This is the standalone racing milestone. Later education and training modules are pending.

![Melbourne from the driver's seat](docs/previews/melbourne.png)

[View the circuit selector](docs/previews/circuits.png) · [Preview the garage menu](docs/previews/home.png)

## Launch

Use Node 22.14 or newer and npm on the host. From the project directory run

```sh
npm ci
npm run dev
```

Open the local address Vite prints. A desktop browser with WebGL 2 and hardware acceleration is recommended. The first interaction enables audio. For a local production build, use `npm run build` followed by `npm run play`. The default production address is http://127.0.0.1:4173/. Set PORT to choose another port.

## Race with friends

1. On the host computer run `npm run lan` from the project directory. This builds the game, starts the room server and prints its LAN addresses. Use this only on a trusted network.
2. Open the printed LAN address on the host. Other devices must be able to reach that address. A localhost link opens the recipient's own computer.
3. Select **Multiplayer → Enter Lobby**. Enter your driver name, choose **Create room**, then **Change circuit**. Pick any of 26 real-world layouts, nine originals or three banked ovals. Choose laps, weather, contact, driving aids and AI competitors.
4. Use **Copy invite**. Your friends can also open the same address and enter the six-character room code. Up to eight humans can join, plus up to twelve AI drivers.
5. Everyone selects **Ready up** after the last settings change. The host selects **Start race**. The server starts a common countdown and computes the cars' movement.

For remote play across the internet, a reachable host serving both the web build and the /rooms WebSocket endpoint is required. This repository ships a local server. It does not provision hosting, enable port forwarding or configure a public service. Stop a running terminal server with Ctrl+C.

## Drive

Start in **Circuits → Real circuits**. The red dot marks the start. Choose a route, then **Race Setup** to change conditions, laps or aids. **Garage** changes your paint and team. **Time Trial** can show your local best lap as a ghost. Use **Physics Lab** to watch a pilot and take over with the controls.

| Input | Action |
| --- | --- |
| W / S or ↑ / ↓ | Accelerate / brake |
| A / D or ← / → | Steer |
| Space | Skip the intro or brake while driving |
| C | Cycle Driver, Top and Chase |
| R | Reset on the track |
| L | Show the physics graphs |
| F3 | Toggle performance overlay |
| T | Clear the visor |
| Escape | Pause or open options |
| Gamepad | Left stick steers, triggers control throttle and brake, Y cycles views, X resets, Start pauses |

Begin with Assisted. Use the distance boards as landmarks. Brake while the car is straight and release pressure as you turn. Accelerate progressively as you unwind the steering. Try braking at the same point in rain to see how much grip changes. For less help, choose Realistic or Simulator. The line is an estimate and the car has an automatic gearbox.

## Testing and development

- `npm run check` runs strict TypeScript checking. `npm test` requires Python on PATH and covers vehicle behaviour, circuit laps, determinism, the Python bridge and room authority.
- `npm run bench` compares fixed-step rates and times a 20-car grid. `node --import tsx tests/calibrate.ts` prints dry-straight metrics.
- With the dev server running, `npm run e2e` runs Chrome through Playwright. `node --import tsx tests/courses.ts` checks the on-track view at six venues. Override APEX_URL if the server uses a different port. The default is http://localhost:5173. Set CHROME_CHANNEL to use another installed Chromium channel. Artifacts go under the ignored artifacts directory.
- Simulation code is in [sim](sim). The browser client is in [src](src), the room authority in [server/rooms.ts](server/rooms.ts), and the static host in [server/play.ts](server/play.ts). The Python bridge uses Node and tsx locally. Browser visitors need neither.
- Settings, best-lap ghosts and custom circuits use browser storage. An invitation shares the room address and code. Room names, controls and positions are exchanged with that server. Rooms are ephemeral.

## Project notes

[Milestone and demo](docs/phase-1.md) · [Decisions](DECISIONS.md) · [Changelog](CHANGELOG.md) · [Track sources and artwork](ASSETS.md) · [Third-party notices](THIRD_PARTY.md)

Original code is MIT licensed. The venue data is CC BY 4.0. See [licence](LICENSE) and [credits](ASSETS.md) before redistributing.
