import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { WebSocket } from "ws";
import { rooms } from "../server/rooms";
import { benchmarkGrid, botCount } from "../shared/grid";

test("normal grids fit eight drivers and only performance tests allow twenty", () => {
  assert.equal(botCount(19), 7);
  assert.equal(botCount(7, 2), 6);
  assert.equal(botCount(7, 8), 0);
  assert.equal(botCount(0, 2), 0);
  assert.equal(botCount(-3), 0);
  assert.equal(botCount(2.9), 2);
  assert.equal(botCount("7"), 0);
  const count = (s: string) => benchmarkGrid(new URLSearchParams(s), 8);
  assert.equal(count("cars=20"), 8);
  assert.equal(count("measure&cars=20"), 20);
  assert.equal(count("benchmark&cars=20"), 20);
  assert.equal(count("benchmark&cars=1"), 1);
  assert.equal(count("measure&cars=21"), 8);
  assert.equal(count("measure&cars=-1"), 8);
});

test(
  "two clients, ready gate, common start, input bounds, reconnect",
  { timeout: 15000 },
  async () => {
    const server = createServer(),
      ws = rooms(server);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const port = (server.address() as { port: number }).port;
    async function connect() {
      const s = new WebSocket("ws://127.0.0.1:" + port + "/rooms");
      await new Promise((resolve) => s.once("open", resolve));
      return s;
    }
    function ask(
      s: WebSocket,
      m: object,
      pred: (p: any) => boolean = () => true,
    ): Promise<any> {
      return new Promise((resolve) => {
        function receive(raw: Buffer) {
          const r = JSON.parse(String(raw));
          if (pred(r)) {
            s.off("message", receive);
            resolve(r);
          }
        }
        s.on("message", receive);
        s.send(JSON.stringify(m));
      });
    }
    try {
      const a = await connect(),
        b = await connect();
      const host = await ask(a, {
        cmd: "create",
        laps: 3,
        track: 0,
        bots: 19,
        skill: 1.04,
        benchmark: true,
      });
      assert.equal(host.bots, 7);
      assert.equal(host.skill, 1.04);
      assert.equal(host.brakeHelp, false);
      const join = await ask(b, {
        cmd: "join",
        code: host.code,
        brakeHelp: true,
      });
      assert.equal(join.id, 1);
      assert.equal(join.bots, 6);
      assert.equal(join.brakeHelp, true);
      const configured = await ask(
        a,
        { cmd: "configure", laps: 2, track: 0, bots: 99, contact: false, skill: 1.1 },
        (p) => p.laps === 2,
      );
      assert.equal(configured.bots, 6);
      assert.equal(configured.skill, 1.1);
      assert.equal((await ask(a, { cmd: "start" })).start, 0);
      await ask(a, { cmd: "ready" }, (p) => p.drivers[0].ready);
      await ask(b, { cmd: "ready" }, (p) => p.drivers[1].ready);
      const pre = await ask(a, { cmd: "start" }, (p) => p.start);
      assert.ok(pre.start - pre.now > 45000);
      b.send(JSON.stringify({ cmd: "loaded" }));
      const start = await ask(
        a,
        { cmd: "loaded" },
        (p) => p.start > 0 && p.start - p.now <= 5500,
      );
      assert.ok(start.start > start.now);
      b.close();
      await new Promise((r) => setTimeout(r, 120));
      const c = await connect(),
        rejoin = await ask(c, { cmd: "join", code: host.code, key: join.key });
      assert.equal(rejoin.start, start.start);
      assert.equal(rejoin.id, 1);
      assert.equal(rejoin.bots, 6);
      assert.equal(rejoin.brakeHelp, true);
      const snapshot = await ask(
        a,
        { cmd: "drive", gas: 99, steer: 0, brake: 0, s: 999999 },
        (p) => p.self?.tick > 60,
      );
      assert.equal(snapshot.self.gas, 1);
      assert.equal(snapshot.cars.length, 8);
      assert.ok(snapshot.self.s < 1);
      const backing = await ask(
        c,
        { cmd: "drive", gas: 0, steer: 0, brake: 1, reverse: true },
        (p) => p.self?.u < -1,
      );
      assert.equal(backing.self.gear, -1);
      const stopped = await ask(
        c,
        { cmd: "drive", gas: 0, steer: 0, brake: 1, reverse: "false" },
        (p) => p.self?.gear === 1 && p.self.u === 0,
      );
      assert.ok(stopped.self.s < backing.self.s);
    } finally {
      for (const c of ws.clients) c.terminate();
      server.close();
    }
  },
);
