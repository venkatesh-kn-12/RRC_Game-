import assert from "node:assert/strict";
import { WebSocket } from "ws";
import { setTimeout as sleep } from "node:timers/promises";
import { mkdirSync, writeFileSync } from "node:fs";
const game = "http://127.0.0.1:4173",
  api = "http://127.0.0.1:8787";
async function json(url, body) {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Origin: game },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok)
    throw Error(
      url + " " + res.status + " " + (await res.text()).slice(0, 180),
    );
  return res.json();
}
for (const url of [game, api]) {
  let check = false;
  for (let i = 0; i < 45 && !check; i++) {
    try {
      check = (await json(url + "/health")).ok;
    } catch {
      await sleep(1000);
    }
  }
  assert.ok(check, url + " unavailable");
}
assert.equal((await fetch(game + "/")).status, 200);
console.log("Both services healthy");
const race = await new Promise((resolve, reject) => {
  const ws = new WebSocket("ws://127.0.0.1:4173/rooms", { origin: game });
  const timer = setTimeout(() => {
    ws.close();
    reject(Error("Timed out waiting for room launch"));
  }, 30000);
  const send = (cmd, data = {}) => ws.send(JSON.stringify({ cmd, ...data }));
  ws.on("open", () =>
    send("create", {
      track: 9,
      laps: 1,
      bots: 2,
      contact: false,
      name: "Docker",
    }),
  );
  ws.on("error", reject);
  let sent = false;
  ws.on("message", (raw) => {
    const m = JSON.parse(String(raw));
    if (m.error) return reject(Error(m.error));
    if (m.cars) {
      if (m.self.u > 2) {
        clearTimeout(timer);
        ws.close();
        resolve({ field: m.cars.length, tick: m.self.tick, speed: m.self.u });
      }
      return;
    }
    if (m.start) {
      if (!sent) {
        send("loaded");
        send("drive", { gas: 1, steer: 0, brake: 0 });
        sent = true;
      }
    } else send(m.drivers[0].ready ? "start" : "ready");
  });
});
assert.equal(race.field, 3);
console.log("Room started", race);
const submit = async (cfg) => (await json(api + "/jobs", cfg)).id;
async function wait(id, test) {
  for (let i = 0; i < 400; i++) {
    const r = await json(api + "/jobs/" + id);
    if (r.state === "failed")
      throw Error(
        "Training failed " +
          JSON.stringify({ ...r, network: undefined }).slice(-500),
      );
    if (test(r)) return r;
    await sleep(500);
  }
  throw Error("Training timeout");
}
const done = (r) => r.state === "done";
const offline = await wait(await submit({ count: 2 }), done);
assert.equal(offline.latest.model.updates, 2);
console.log("Offline job finished");
const id = await submit({
  type: "neural",
  track: "mixed",
  method: "ppo",
  steps: 256,
});
const first = await wait(id, done);
assert.equal(first.latest.step, 256);
assert.ok(first.network.data.length > 1000);
console.log("Checkpoint", first.latest);
const resume = await submit({ type: "neural", resume: id, steps: 256 });
const resumed = await wait(resume, done);
assert.equal(resumed.latest.step, 512);
console.log("Resumed", resumed.latest);
const long = await submit({ type: "neural", resume: resume, steps: 8192 });
await wait(long, (r) => r.state === "running" && r.latest?.phase === "ppo");
const stopped = await json(api + "/cancel/" + long, {});
assert.equal(stopped.state, "cancelled");
const saved = await wait(
  long,
  (r) =>
    r.state === "cancelled" && r.network?.data && r.latest?.phase === "stopped",
);
console.log("Cancelled", saved.latest);
const last = await wait(
  await submit({ type: "neural", resume: long, steps: 256 }),
  done,
);
assert.equal(last.latest.step, saved.latest.step + 256);
const report = {
  health: true,
  race,
  legacyUpdates: 2,
  ppo: first.latest.step,
  resume: resumed.latest.step,
  cancel: saved.latest.step,
  afterCancel: last.latest.step,
};
console.log(report);
mkdirSync("artifacts", { recursive: true });
writeFileSync("artifacts/docker-smoke.json", JSON.stringify(report, null, 2));
