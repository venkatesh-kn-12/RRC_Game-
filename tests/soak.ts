import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { rooms } from "../server/rooms";
import { Circuit, tracks } from "../sim/tracks";
import { type Car, type Input, neutral, pilot, step } from "../sim/physics";

const seconds = Number(process.env.SOAK_SECONDS || 1800);
assert.ok(Number.isFinite(seconds) && seconds > 0);
mkdirSync("artifacts", { recursive: true });
const server = createServer();
let seed = 7517;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function stats(a: number[]) {
  a.sort((x, y) => x - y);
  const q = (p: number) =>
    Number((a[Math.max(0, Math.ceil(p * a.length) - 1)] ?? 0).toFixed(6));
  return {
    samples: a.length,
    mean: Number(
      (a.reduce((v, x) => v + x, 0) / Math.max(1, a.length)).toFixed(6),
    ),
    p50: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: q(1),
  };
}
const times: number[] = [],
  steps: number[] = [],
  memory: number[][] = [];
let withContact = 0;
let accepted = 0,
  rejected = 0,
  replicaMax = 0,
  mismatch = 0;
rooms(server, {
  benchmark: true,
  tick(ms, n) {
    times.push(ms);
    steps.push(n);
  },
  record(ok, c, r) {
    if (!ok && c.hadContact) withContact++;
    if (ok) accepted++;
    else rejected++;
    replicaMax = Math.max(replicaMax, Math.hypot(c.x - r.x, c.z - r.z));
    if (c.tick !== r.tick || c.s !== r.s || c.laps[0] !== r.laps[0]) mismatch++;
  },
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const address = server.address();
assert.ok(address && typeof address === "object");
const url = "ws://127.0.0.1:" + address.port + "/rooms",
  start = performance.now(),
  end = start + seconds * 1000;
function measure() {
  const m = process.memoryUsage();
  memory.push([
    Math.round((performance.now() - start) / 1000),
    Math.round(m.rss / 1048576),
    Math.round(m.heapUsed / 1048576),
  ]);
}
measure();
const timer = setInterval(measure, 1000);
async function race(i: number) {
  const rtt = [50, 150, 300][i % 3],
    bots = i % 2 ? 12 : 0,
    track = [
      9, 0, 10, 9, 0, 10, 0, 10, 9, 0, 10, 9, 10, 9, 0, 10, 9, 0, 23, 23,
    ][i % 20];
  const t = new Circuit(tracks[track]),
    before = performance.now(),
    a = accepted,
    b = rejected,
    t0 = times.length;
  const done = new Set<number>(),
    sockets: WebSocket[] = [],
    errors: number[] = [],
    velocities: number[] = [];
  let code = "",
    sent = false,
    closed = false,
    spawned = false,
    packets = 0,
    lost = 0,
    reconnects = 0,
    disconnected = false,
    green = 0,
    field = 0;
  function delay(action: () => void) {
    packets++;
    if (random() < 0.02) {
      lost++;
      return;
    }
    setTimeout(
      () => {
        if (!closed) action();
      },
      rtt / 2 + (random() - 0.5) * 20,
    );
  }
  function connect(id: number, token = "") {
    const ws = new WebSocket(url);
    sockets[id] = ws;
    const send = (v: object) => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(v));
    };
    ws.on("open", () =>
      send({
        cmd: id && !token ? "join" : token ? "join" : "create",
        code,
        key: token,
        name: "Pilot " + id,
        track,
        bots,
        laps: 1,
        contact: false,
        skill: 1,
        assist: "Assisted",
      }),
    );
    let key = token,
      ready = !!key,
      loaded = !!key,
      rejoined = false,
      previous: Car | undefined;
    const history: { tick: number; u: Input }[] = [{ tick: 0, u: neutral() }];
    function predict(c: Car, to: number) {
      let j = 0;
      while (c.tick < to) {
        while (j + 1 < history.length && history[j + 1].tick <= c.tick) j++;
        step(c, history[j].u, t);
      }
      return c;
    }
    ws.on("message", (raw) => {
      const m = JSON.parse(String(raw));
      if (closed) return;
      if (m.error) throw Error(m.error);
      if (m.drivers) {
        if (token && !rejoined) {
          assert.equal(m.key, token);
          reconnects++;
          rejoined = true;
        }
        code = m.code;
        key = m.key;
        if (!spawned) {
          spawned = true;
          for (let j = 1; j < 8; j++) connect(j);
        }
        if (!ready) {
          send({ cmd: "ready" });
          ready = true;
        }
        if (
          !id &&
          !sent &&
          m.drivers.length === 8 &&
          m.drivers.every((d: { ready: boolean }) => d.ready)
        ) {
          sent = true;
          send({ cmd: "start" });
        }
        if (m.start && !loaded) {
          send({ cmd: "loaded" });
          loaded = true;
        }
        if (m.start) green = m.start;
        return;
      }
      field = m.cars.length;
      if (!m.self || !green || Date.now() < green || done.has(id)) return;
      const c: Car = m.self;
      if (id === 7 && !disconnected && c.tick >= 2400) {
        disconnected = true;
        ws.close();
        setTimeout(() => {
          if (!closed) connect(id, key);
        }, 600);
        return;
      }
      delay(() => {
        if (ws.readyState !== WebSocket.OPEN || done.has(id)) return;
        if (c.done) {
          done.add(id);
          return;
        }
        if (previous) {
          if (previous.tick >= c.tick) return;
          const pred = predict(previous, c.tick);
          errors.push(Math.hypot(c.x - pred.x, c.z - pred.z));
          velocities.push(Math.abs(c.u - pred.u));
        }
        previous = structuredClone(c);
        while (history.length > 1 && history[1].tick <= c.tick) history.shift();
        const tick = c.tick + Math.round(rtt * 0.24);
        const u = pilot(predict(c, tick), t, [], 0.87);
        history.push({ tick, u });
        delay(() => send({ cmd: "drive", ...u }));
      });
    });
  }
  connect(0);
  while (performance.now() < Math.min(before + 220000, end) && done.size < 8)
    await sleep(100);
  closed = true;
  for (const ws of sockets) ws.close();
  return {
    circuit: t.data.name,
    rtt,
    bots,
    field,
    duration: +((performance.now() - before) / 1000).toFixed(2),
    finished: done.size,
    accepted: accepted - a,
    rejected: rejected - b,
    reconnects,
    packets,
    lost,
    positionM: stats(errors),
    speedMps: stats(velocities),
    over25cm: errors.filter((x) => x > 0.25).length,
    tickMs: stats(times.slice(t0)),
  };
}
const rounds: Awaited<ReturnType<typeof race>>[] = [];
try {
  while (performance.now() < end - 300) {
    const r = await race(rounds.length);
    rounds.push(r);
    console.log(JSON.stringify(r));
    writeFileSync(
      "artifacts/soak-progress.json",
      JSON.stringify({ rounds, memory }, null, 2),
    );
  }
  measure();
  const report = {
    seconds: (performance.now() - start) / 1000,
    clients: 8,
    loss: 0.02,
    jitterEachWayMs: 10,
    seed: 7517,
    accepted,
    rejected,
    mismatch,
    withContact,
    replicaMax,
    tickMs: stats(times),
    overBudget: times.filter((x) => x > 1000 / 60).length,
    substeps: stats(steps),
    memoryColumns: ["elapsedSec", "rssMiB", "heapMiB"],
    memory: memory.filter((_, i) => !(i % 30) || i === memory.length - 1),
    rssMiB: stats(memory.map((x) => x[1])),
    rounds,
  };
  writeFileSync(
    seconds >= 1800
      ? "docs/measurements/multiplayer.json"
      : "artifacts/soak-short.json",
    JSON.stringify(report, null, 2),
  );
  console.log(
    JSON.stringify({ ...report, rounds: rounds.length, memory: undefined }),
  );
  assert.equal(mismatch, 0);
  assert.equal(replicaMax, 0);
  if (seconds >= 1800) {
    for (const rtt of [50, 150, 300])
      for (const bots of [0, 12])
        assert.ok(
          rounds.some(
            (r) =>
              r.rtt === rtt &&
              r.bots === bots &&
              r.field === 8 + bots &&
              r.finished === 8 &&
              r.reconnects === 1,
          ),
        );
  }
} finally {
  clearInterval(timer);
  server.close();
}
