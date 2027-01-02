# D · How to reproduce the checks

Use a clean working copy, Node 22, Python 3.11–3.13 and the [Python environment](phase-7-a.md). Use a modern desktop OS with WebGL 2. On this Windows machine the built game and the local trainer use loopback. Avoid concurrent heavy tests when collecting baseline timings. The [results and limitations](phase-7.md) include a deliberate record of the effects of overload.

## Application and cross-browser checks

1. Run `npm ci`, `npm run verify` and `npx playwright install chromium firefox webkit`. The verification command runs lint, Node tests including the Python bridge, strict TypeScript, Vite and the static compression pass. Keep the generated test fixture in artifacts for Gym.
2. With 8787 free, run `.venv/Scripts/python.exe tests/gym_check.py`. In PowerShell set `$env:PYTHONPATH="."` and run `.venv/Scripts/python.exe tests/neural_env.py`. Restore the previous PYTHONPATH. Use the equivalent venv/bin interpreter on Linux. Generate the held-out fixture with `npm run evaluate:ppo -- parity`.
3. Start `npm run dev -- --host 127.0.0.1 --strictPort` and `npm run play` in separate terminals. Use `$env:APEX_DEV="http://127.0.0.1:5173"` and `$env:APEX_URL="http://127.0.0.1:4173"` in a third. Run `node tests/delivery.mjs` to compare compressed and original bytes. The production server expects a matching local build.
4. Run `$env:APEX_BROWSER="chromium,firefox,webkit"` followed by `npm run matrix`. Append chrome and msedge to that list if installed. The harness runs each scenario independently, keeps logs under artifacts and exits nonzero if any failed. Set SCENARIOS to a comma-separated subset for reproducing a failure. Remove that override for a full run. Each engine hashes 60 complete car states across 14,400 physics steps on three circuits against Node. RC Studio checks the printable sheets in every engine and additionally exports and checks a PDF where the browser API supports it.
5. Set APEX_BROWSER to a single engine, chromium. Run `node --import tsx tests/parity.ts`, `node --import tsx tests/neural-room.ts`, `npm run extension`, then `npm run e2e:extension`. See [extension verification](phase-7-c.md) for Edge and manual testing. Start the optional queue with `npm run train` and run `node --import tsx tests/queue.ts`. Stop the local production and queue servers before using Compose on the same ports.
6. For the hardware benchmark, scene suite and physical input checklist see [the device guide](benchmark.md). Run `node --import tsx tests/devices.ts` with BENCH_LAP set to 1 for a simulated wheel, complete first pilot lap, stop and partial export.

## Containers

Use Docker with Linux containers. From the repository root run the following in order.

```sh
docker compose config --quiet
docker compose build
docker compose up -d --no-build
docker compose ps
npm run smoke:docker
```

The smoke test checks both health routes, a moving room, a two-update offline job and a 256-step PPO job. It resumes the checkpoint, cancels a running continuation and resumes the cancelled job for another 256 steps. The cancellation step varies. Results appear in artifacts/docker-smoke.json. If it fails, inspect `docker compose logs --tail=100`. Use `docker compose down` when finished. The service owns temporary checkpoints. Download models before replacing or stopping it. The CPU PyTorch wheel is installed separately. Standard dependencies come from PyPI.

## Room load

Run `npm run soak` with no duration override. It starts a private loopback server on an ephemeral port and eight real WebSocket clients. The simulation remains at 240 Hz. The measured callback includes all rooms, catch-up steps, independent record simulations and serialization. It measures work in the nominal 60 Hz loop, excluding timer sleep. Memory is RSS and heap for the combined Node process, including test clients and queued messages. Snapshot delivery and input delivery each add half of 50, 150 or 300 ms plus uniform jitter of ±10 ms. Two percent of the application messages in each direction are discarded. TCP handshakes and control messages stay reliable. Timers may run later under load. This simulates stale state and missed inputs at the application layer. A packet-level network emulator would also be needed to measure TCP retransmission effects.

The clients use a pilot at 87% pace in one-lap ghost races, alternating zero and 12 bots. One driver disconnects for 600 ms after ten seconds and rejoins with the original token. The harness extrapolates from each received state with its estimated input history, compares position and forward speed at the next matching simulation tick, then corrects from the server. These are headless prediction errors. The visual browser client separately interpolates opponent positions. The second simulation is the server replay check for one-lap ghost records. A hard impact disqualifies the lap even when both simulations agree.

The runner saves completed races in artifacts/soak-progress.json, stops a stalled race after 220 s and cuts the last one at the wall-time deadline. A full run writes docs/measurements/multiplayer.json. For local development, SOAK_SECONDS can shorten the run and writes only to artifacts. The full assertions require every tested delay and bot combination to finish with eight drivers and a reconnect at least once, plus exact replica agreement. See [the playtest plan](playtest.md) for a separate internet test.

## Continuous integration

The workflow is .github/workflows/checks.yml. It uses a read-only checkout, cached npm and pip dependencies, a three-engine browser matrix, training and hardware template checks, parity, a Chromium extension test and a separate two-image Docker job. It was linted locally. No remote Actions result is asserted.

To start the first run, create an empty GitHub repository under an account you control. Use a private repository if appropriate. In the local project check `git remote -v`. If no remote is configured, substitute your actual owner and repository below. Skip the add command if origin is already correct.

```sh
git remote add origin https://github.com/OWNER/REPOSITORY.git
git push -u origin HEAD:main
```

Open the repository and choose **Actions → ApexLab → the latest commit**. Check the verify job, each browser row and the compose job. Download scenario logs under Artifacts. If Actions was disabled at push time, enable it in the repository settings, then use **Run workflow** on main. The workflow also accepts pull requests. See [GitHub's run history guide](https://docs.github.com/en/actions/how-tos/monitor-workflows/view-workflow-run-history).
