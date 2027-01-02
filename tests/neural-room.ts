import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { WebSocket } from "ws";
import { rooms } from "../server/rooms";
import { fresh } from "../sim/policy";
import assert from "node:assert/strict";
const server = createServer();
rooms(server);
await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
const url =
  "ws://127.0.0.1:" + (server.address() as { port: number }).port + "/rooms";
const ws = new WebSocket(url),
  model = fresh();
model.kind = "Hybrid";
model.network = {
  meta: JSON.parse(readFileSync("public/models/multi.json", "utf8")),
  data: readFileSync("public/models/multi.onnx", "base64"),
};
const send = (m: object) => ws.send(JSON.stringify(m));
let stage = 0,progress=0;
try {
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Timed out")), 100000);
    ws.on("open", () =>
      send({
        cmd: "create",
        name: "Nova",
        model,
        track: 9,
        laps: 1,
        contact: false,
        bots: 0,
        assist: "Realistic",
      }),
    );
    ws.on("message", (data) => {
      const r = JSON.parse(data.toString());
      if(r.self&&r.self.tick>=progress){progress+=1200;console.log(r.self.tick,r.self.s,r.self.damage,r.self.gas)}
      if (r.error) return reject(Error(r.error));
      if (stage === 0) {
        assert.match(r.drivers[0].name, /BC\+PPO/);
        send({ cmd: "ready" });
        stage++;
      } else if (stage === 1 && r.drivers[0].ready) {
        send({ cmd: "start" });
        stage++;
      } else if (stage === 2 && r.start) {
        send({ cmd: "loaded" });
        stage++;
      } else if (stage === 3 && r.self?.done) {
        stage++;
        console.log("240 Hz room time", r.self.laps[0]);
        assert.equal(r.self.damage, 0);
        assert.equal(r.self.hadContact, false);
        const reader = new WebSocket(url);
        reader.on("open", () =>
          reader.send(JSON.stringify({ cmd: "board", track: 9 })),
        );
        reader.on("message", (msg) => {
          const a = JSON.parse(msg.toString());
          console.log(a.board);
          assert.equal(a.board[0].category, "BC+PPO");
          reader.close();
          clearTimeout(timer);
          resolve();
        });
      }
    });
  });
} finally {
  ws.close();
  server.close();
}
