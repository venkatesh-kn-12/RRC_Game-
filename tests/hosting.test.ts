import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { WebSocket } from "ws";
import { roomCode, roomUrl, webOrigin } from "../shared/hosting";
import { rooms } from "../server/rooms";

test("room links stay on the game origin and hosted sockets use TLS", () => {
  assert.equal(roomUrl("https://play.example"), "wss://play.example/rooms");
  assert.equal(roomUrl("http://localhost:5173"), "ws://localhost:5173/rooms");
  assert.equal(
    roomUrl("https://play.example", "https://races.example/"),
    "wss://races.example/rooms",
  );
  assert.throws(() => roomUrl("https://play.example", "http://races.example"));
  for (const input of [
    "https://*.example",
    "https://host.example/x",
    "wss://host.example",
    "https://a@host.example",
    "https://host.example/?token=test",
  ])
    assert.throws(() => webOrigin(input));
  assert.equal(roomCode(" fda100 "), "FDA100");
  assert.equal(roomCode("XYZ123"), "");
});

test(
  "hosted rooms allow only configured browser origins, protect host controls and release seats",
  { timeout: 15000 },
  async () => {
    const server = createServer();
    const game = "https://game.example";
    const ws = rooms(server, undefined, {
      origins: [game],
      maxRooms: 1,
      standalone: true,
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const { port } = server.address() as { port: number };
    const endpoint = "ws://127.0.0.1:" + port + "/rooms";
    async function client(origin = game) {
      const socket = new WebSocket(endpoint, { origin });
      await once(socket, "open");
      return socket;
    }
    async function next(socket: WebSocket, cmd?: string, data = {}) {
      const message = once(socket, "message");
      if (cmd) socket.send(JSON.stringify({ cmd, ...data }));
      const [raw] = await message;
      return JSON.parse(String(raw));
    }
    try {
      await assert.rejects(client("https://game.example.invalid"));
      const host = await client();
      const guest = await client("http://127.0.0.1:" + port);
      const initial = await next(host, "create", { track: 2 });
      const denied = await next(guest, "create");
      assert.match(denied.error, /busy/);
      const roster = next(host);
      const joined = await next(guest, "join", {
        code: initial.code.toLowerCase(),
      });
      await roster;
      assert.equal(joined.id, 1);
      assert.ok(!JSON.stringify(joined).includes(initial.key));
      const state = await next(guest, "configure", { track: 5 });
      assert.equal(state.track, 2);
      const promoted = next(guest);
      host.send(JSON.stringify({ cmd: "leave" }));
      const remaining = await promoted;
      assert.equal(remaining.id, 0);
      assert.equal(remaining.drivers.length, 1);
      const closed = once(guest, "close");
      guest.send(JSON.stringify({ cmd: "leave" }));
      await closed;
      const fresh = await client();
      assert.match(
        (await next(fresh, "join", { code: initial.code })).error,
        /not found/,
      );
      assert.equal((await next(fresh, "create")).id, 0);
    } finally {
      for (const socket of ws.clients) socket.terminate();
      server.close();
    }
  },
);
