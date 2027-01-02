# Hosting ApexLab

## Choose a deployment

**For a free playtest, use the Render Blueprint in this project.** One web service serves the game and runs every race. Players only need a browser and the address. The server also handles room records and saved neural drivers. No database, home network access, or public Python service is required.

[Render Free](https://render.com/docs/free) sleeps after 15 minutes without inbound traffic and can take about a minute to wake. It has usage and bandwidth limits. Use an always-on instance in the same region as the drivers for regular production races. Do not promise uninterrupted racing on a free tier.

### Deploy one service on Render

For the friends’ preview, use `experiment/friends-preview-20270102`. The service branch is explicit in this revision of [render.yaml](../render.yaml). If an existing Blueprint reads `main`, switch its source to the preview and review the sync before applying it. A standalone web service uses its own **Settings → Branch**. Confirm the repository and linked branch, then select **Manual Deploy → Deploy latest commit** between races. Check the deployed commit, `/health` and a room invitation from a second browser. Keep a record of the previous branch and live commit for rollback. [Render branch settings](https://render.com/docs/blueprint-spec#branch) · [Manual deploys](https://render.com/docs/deploys#manual-deploys)

1. Put the tested revision, including the packed runtime files in `assets/`, the ONNX files in `public/models/`, `shared/`, `Dockerfile` and `render.yaml`, on the GitHub branch you intend to deploy. Keep .env files, private art sources and captures local.
2. In Render choose **New → Blueprint** and connect the repository and branch. Review [render.yaml](../render.yaml) before applying it. It selects a single Free Docker web service in Singapore. Change the name if taken, or the region if your players are closer to another location. The initial deploy uses the final game stage of the Dockerfile.
3. Open the assigned HTTPS address. Check that `/health` returns `{"ok":true}`. Use the website address without a port. [Render handles HTTPS and secure WebSockets on the same port](https://render.com/docs/websocket).
4. Share the site with friends. Select **Multiplayer → Enter Lobby → Create room**. Use **Copy code** or **Copy invite**. A guest can paste the code into **Multiplayer**, or follow the link and select **Join room**. All drivers ready up after the host chooses settings. The host presses **Start race**.
5. Auto-deployment is off so a push does not interrupt a race. Deploy a tested commit between sessions. Roll back to the previous working deployment if the checks below fail.

### Optional Vercel frontend

[Vercel supports WebSockets](https://vercel.com/docs/functions/websockets). The same room's sockets can land on different function instances and connections end at the function duration limit. This server keeps room state and its 240 Hz simulation in memory. Keep one long-running Node process for multiplayer.

1. Deploy the service above first. Keep its HTTPS URL. It can serve the entire app on its own.
2. Import the same revision into Vercel. The included [vercel.json](../vercel.json) builds a static Vite frontend in `dist`. Set **VITE_ROOM_SERVER** before building, for example `https://apexlab-example.onrender.com`. Use an origin only, with no path, query or credentials. This value is public. Rebuild Vercel after changing it.
3. On the **room server**, set **ROOM_ORIGINS** to the exact frontend origin, for example `https://apexlab-example.vercel.app`. For a custom domain, add that exact origin too, separated by a comma. Apply the environment change between races. The native server address continues to work. Each preview domain requires explicit approval. Do not use a wildcard.
4. Test both joining by code and following an invite. Links use the site address the host opened. Both the lobby and room records use the same configured WebSocket endpoint. Keep the two deployments on matching revisions.

### Other hosts

Any service supporting one persistent Node or Docker process with HTTP upgrades can use this layout. [Koyeb's free instance](https://www.koyeb.com/docs/reference/instances) is another small playtest option with limited CPU. For a native Node deployment, use Node 22.14 or newer, install with `npm ci --include=dev`, build with `npm run build`, and launch with `npm start`. The runtime currently uses tsx. Set `HOST=0.0.0.0` on a managed host and use its assigned `PORT`. A self-managed reverse proxy must preserve the public Host and forward WebSocket upgrades on `/rooms`. Use HTTPS. Leave Python training port 8787 and development port 5173 private.

## What runs where

| Component | Behaviour |
| --- | --- |
| Game, editor, Academy, browser training, RC Studio | Served by the website and run in each browser. |
| Cars, circuit data, audio and shipped models | Bundled in the game. |
| Rooms, racing, neural inference and room leaderboard | One Node process. Each room supports up to eight people and twelve bots. |
| Custom PPO training | Optional local Python queue. Hosted players can train in the browser and race saved drivers. For Python jobs run the local game and queue on the same device. |
| Progress, best laps, custom layouts and local models | Stored per browser origin. Existing localhost saves do not move automatically. Export them before switching domains. |

## Operations and checks

- Use a single replica. Sleep, deploys and process restarts clear live rooms and room records. Multiple replicas would require routing every driver to the same simulation owner and external room coordination.
- The Blueprint starts with **MAX_ROOMS=3** and **MAX_NEURAL_DRIVERS=2** across the process. These are initial resource caps, not measured capacity guarantees. Regular AI bots do not consume neural seats. Tune using CPU, memory, bandwidth and race timing under representative load.
- Treat room codes as private invitations. Anyone with a code can join an open seat before the start. This game does not authenticate players. Do not publish invite links, reconnect tokens or logs containing them. Monitor traffic, apply provider rate limits and set usage alerts before opening public access.
- Run `npm run verify` before release. Start the built server with `npm start`. With the game running, set `APEX_URL` to the base URL without a trailing slash and run `node --import tsx tests/friends.ts` to check a two-browser race. Run this on a test instance or outside active races.
- On the deployed domain check the garage model, browser training, leaderboards, a shared code, a link, host-only settings and driving from two networks. Verify that `/rooms` opens with WSS and no player is asked for an IP address. Try a short disconnect during the race. A temporary connection loss keeps a seat for about 20 seconds. Reloading the page loses the in-memory reconnect key.
- Check the first launch after an idle period. A cold frontend or room service can delay the first join. Test eight human connections and the intended AI count before increasing capacity.
