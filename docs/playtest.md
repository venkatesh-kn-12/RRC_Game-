# Eight-driver internet test

This is a plan for a private test. It has not been run with people. Allow 45 minutes. One participant hosts, one keeps time and all eight drive. Use aliases. Ask before recording voice or screens. Share room codes only with participants. This project does not provide account authentication, moderation or reliable persistent rankings.

## Temporary host

1. Use a disposable Linux VPS in a region accessible to everyone. Start with two CPU cores and 4 GB RAM and check load before the call. Install Docker with Compose and Caddy on the host. Point a test hostname to the VPS. Restrict SSH to the administrator and allow TCP 80 and 443 for certificate issuance and HTTPS. Block external access to 4173, 5173 and 8787. Verify from a second network.
2. Unpack this revision in a fresh directory. Run `docker compose config --quiet`, then `docker compose up -d --build game`. Check `curl -f http://127.0.0.1:4173/health`. Start only the game. Keep the training service, development server and model checkpoints off the host. Keep the game's existing loopback mapping, non-root process and memory and process limits. Set a provider spend alert.
3. Use a private access gateway restricted to the eight participants, or configure the proxy below with eight unique test accounts. Create a fresh random password per driver. Run `caddy hash-password` interactively for each one. Replace the sample hostname and each placeholder with a real hash. Distribute credentials privately. Avoid logs containing credentials, invite queries, reconnect tokens or game payloads.
4. Example Caddyfile for a short test, with hashed credentials and one reverse proxy.

```caddyfile
race.example.org {
    basic_auth {
        seat1 HASH_1
        seat2 HASH_2
        seat3 HASH_3
        seat4 HASH_4
        seat5 HASH_5
        seat6 HASH_6
        seat7 HASH_7
        seat8 HASH_8
    }
    reverse_proxy 127.0.0.1:4173
}
```

5. Validate with `sudo caddy validate --config /etc/caddy/Caddyfile` and reload the Caddy service. Check that the public URL redirects to HTTPS, unauthenticated requests receive 401, and an authenticated driver can open the WSS connection on /rooms. Keep the original Host and Origin. Confirm a second participant can join from another network. If the browser or gateway does not authenticate the upgrade, use a private VPN or gateway supporting WebSockets. Do not disable access controls.
6. Review limits before admitting the group. The room server caps connections at 100 and processes up to 70 messages per socket per second. The opening payload can include a model up to the protocol limit of 240,000 bytes. Subsequent driver messages are limited to 8,192 bytes. At the gateway add per-account connection and request limits, restrict new room creation to this group operationally and allow reconnects. The example proxy alone does not provide these extra limits. Verify the provider handles sustained WebSocket traffic. Do not expose this as a public lobby. For abuse, revoke access, stop the game to drop open connections and rotate credentials. In-memory rooms and rankings reset.
7. Watch `docker stats` and `docker compose logs --tail=60 game`. The model worker has limits but shares the server process. Use manual drivers and trusted builds for this test. Evaluate process-level isolation, stricter schema and origin checks, authentication per room, idle timeouts, replay protection, abuse reporting and resource caps before wider exposure. Review [OWASP WebSocket guidance](https://cheatsheetseries.owasp.org/cheatsheets/WebSocket_Security_Cheat_Sheet.html), [Caddy HTTPS](https://caddyserver.com/docs/automatic-https), [authentication](https://caddyserver.com/docs/caddyfile/directives/basic_auth) and [WebSocket proxying](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy).
8. Afterward run `docker compose down` in this dedicated test directory. Remove the test proxy block and credentials, reload the proxy, remove DNS and destroy the disposable VPS.

## Run of show

- Meet before driving. Record the revision, region, broad location, device, browser, connection type and UTC start. Drivers join using a normal authenticated game page. Confirm eight different aliases appear, that only the host can change rules and that rule changes reset readiness. Enable a screen capture only with consent.
- Run A uses Short Oval, clear weather, one lap, ghosts and zero bots. All ready up. Compare the lights-out timestamps in the videos, crossing order and reported times. Check that clean finishes appear in the room records.
- Run B uses Sierra Crest, ghosts, 12 bots and one lap. Seat eight briefly switches offline in browser network tools ten seconds into the race, then restores connectivity after two seconds. Measure the gap until their original slot resumes. Never refresh during this check. Note jumps and any duplicate entries.
- Run C uses Monza, contact, sunset and two laps. Run a close pack through the first braking zone. Check race-start skew, perceived collisions, engine and spectator cues, final positions, ceremony and ability to exit. Repeat with the lowest-performing client hosting.
- At 10-second intervals, sample each driver's F3 FPS, scale and draw count, VPS CPU and memory. Use a provider latency graph or a separate ping test where available. Record source and units. ICMP latency does not measure application processing. Report median and worst values, visible corrections per lap, reconnect duration, missed starts, divergences and dropouts. Keep local soak results separate.

## Feedback form

Rate steering response, braking feedback, ability to judge speed, legibility, sound balance and multiplayer fairness from 1 to 5. Give one example of a jump or unexpected contact with the circuit, corner and UTC time. What made a lap feel convincing? What was most distracting? Would you race again?

## Bug report

Copy the build ID, browser and OS, input device, quality and assistance settings, circuit, lap, grid size, weather, role, UTC time and connection type. List the smallest reproducible steps, expected result, observed result, frequency and impact. Include screenshots or a short clip only after consent. Remove room links, device serial numbers, IP addresses and credentials. Send reports privately to the organiser.
