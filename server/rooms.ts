import { DriverWorker } from "./driver";
import { loadContacts } from "../sim/contacts";
import type { Contacts } from "../sim/physics";
import { observe, controls as toControls } from "../sim/neural";
import { Standings } from "./board";
import { checkModel, drive, type Model } from "../sim/policy";
import { randomBytes } from "node:crypto";
import type { Server } from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { Circuit, tracks, clamp } from "../sim/tracks";
import { roomCode } from "../shared/hosting";
import { benchmarkCapacity, botCount, raceCapacity } from "../shared/grid";
import { racePace } from "../shared/bots";
import {
  advance,
  playerAids,
  defaults,
  grid,
  neutral,
  reset,
  type Car,
  type Input,
  type Setup,
} from "../sim/physics";
type Driver = {
  setup: Setup;
  loaded: boolean;
  worker?: DriverWorker;
  inferred?: number;
  pending?: boolean;
  model?: Model;
  replica?: Car;
  key: string;
  socket: WebSocket;
  ready: boolean;
  input: Input;
  name: string;
  color: string;
  away: number;
  lastReset: number;
};
type Room = {
  jolt: boolean;
  contacts?: Contacts;
  preparing?: boolean;
  code: string;
  track: number;
  weather: string;
  requestedBots: number;
  capacity: number;
  laps: number;
  drivers: Driver[];
  start: number;
  t: Circuit;
  cars: Car[];
  tick: number;
  skill: number;
  ceremony: boolean;
  contact: boolean;
  assist: string;
};
const send = (s: WebSocket, data: unknown) => {
  if (s.readyState === 1 && s.bufferedAmount < 150000)
    s.send(JSON.stringify(data));
};
// Keep the host's choice when a friend takes a bot's slot and then leaves.
function roomBots(room: Room) {
  return botCount(room.requestedBots, room.drivers.length, room.capacity);
}
function update(room: Room) {
  const { code, track, laps, weather, start, skill, contact, assist } = room;
  const bots = roomBots(room);
  room.drivers.forEach((d, id) => {
    send(d.socket, {
      code,
      ceremony: room.ceremony,
      track,
      laps,
      weather,
      bots,
      jolt: room.jolt,
      start,
      skill,
      contact,
      assist,
      brakeHelp: d.setup.brakeHelp,
      key: d.key,
      id,
      now: Date.now(),
      drivers: room.drivers.map((p) => ({
        ready: p.ready,
        name: p.name,
        color: p.color,
        away: !!p.away,
      })),
    });
  });
}
function bounded(x: unknown, min: number, max: number) {
  return typeof x === "number" && Number.isFinite(x) ? clamp(x, min, max) : min;
}
export type RoomProbe = {
  benchmark?: boolean;
  tick(ms: number, steps: number): void;
  record(accepted: boolean, car: Car, replica: Car): void;
};
type RoomOptions = {
  origins?: string[];
  standalone?: boolean;
  maxRooms?: number;
  maxNeural?: number;
};
export function rooms(
  server: Server,
  probe?: RoomProbe,
  options: RoomOptions = {},
) {
  const ws = new WebSocketServer({ noServer: true, maxPayload: 240000 });
  const rankings = new Standings();
  const active = new Map<string, Room>();
  // Only the in-process load test can opt into a larger simulated field.
  const capacity = probe?.benchmark ? benchmarkCapacity : raceCapacity;
  const allowed = new Set(options.origins);
  const waiting = new Set<WebSocket>();
  const heartbeat = setInterval(() => {
    for (const socket of ws.clients) {
      if (waiting.has(socket)) socket.terminate();
      else if (socket.readyState === WebSocket.OPEN) {
        waiting.add(socket);
        socket.ping();
      }
    }
  }, 15000);
  function neuralSeats() {
    let seats = 0;
    for (const r of active.values())
      for (const d of r.drivers) if (d.model?.network) seats++;
    return seats;
  }
  server.on("upgrade", (req, socket, head) => {
    if (req.url !== "/rooms") {
      // Vite also handles upgrades on its development server.
      if (options.standalone) socket.destroy();
      return;
    }
    const { origin, host } = req.headers;
    if (
      !host ||
      (origin &&
        !allowed.has(origin) &&
        origin !== "https://" + host &&
        origin !== "http://" + host) ||
      ws.clients.size >= 100
    ) {
      socket.destroy();
      return;
    }
    ws.handleUpgrade(req, socket, head, (s) => ws.emit("connection", s, req));
  });
  ws.on("connection", (socket) => {
    socket.on("pong", () => waiting.delete(socket));
    socket.on("error", () => socket.terminate());
    const joinTimeout = setTimeout(() => socket.terminate(), 30000);
    let room: Room | undefined,
      driver: Driver | undefined,
      stamp = Date.now(),
      count = 0;
    const fail = (error: string) => send(socket, { error });
    socket.on("message", async (raw) => {
      if (Date.now() - stamp > 1000) {
        count = 0;
        stamp = Date.now();
      }
      if (++count > (room?.start ? 70 : 12)) {
        socket.close();
        return;
      }
      try {
        const body = String(raw);
        if (driver && Buffer.byteLength(body) > 8192)
          return fail("Control packet too large.");
        const m = JSON.parse(body);
        if (!driver) {
          if (m.cmd === "board") {
            send(socket, {
              board: rankings.list(
                Math.floor(bounded(m.track, 0, tracks.length - 1)),
              ),
            });
            return;
          }
          if (m.cmd !== "create" && m.cmd !== "join")
            return fail("Unknown room action.");
          const model = m.model && !m.key ? checkModel(m.model) : undefined;
          if (model?.network && neuralSeats() >= (options.maxNeural ?? 8))
            return fail(
              "All neural driver seats are busy. Choose Manual to race.",
            );
          if (m.cmd === "create") {
            if (active.size >= (options.maxRooms ?? 32))
              return fail(
                "All rooms are busy. Join an existing race or try again shortly.",
              );
            let code: string;
            do {
              code = randomBytes(3).toString("hex").toUpperCase();
            } while (active.has(code));
            const track = Math.floor(bounded(m.track, 0, tracks.length - 1)),
              weather = ["Clear", "Night", "Sunset", "Rain"].includes(m.weather)
                ? m.weather
                : "Clear";
            room = {
              jolt: m.jolt === true,
              code,
              track,
              ceremony: m.ceremony !== false,
              contact: m.contact !== false,
              assist: playerAids.assist,
              laps: Math.floor(bounded(m.laps, 1, 12)),
              requestedBots: botCount(m.bots, 1, capacity),
              capacity,
              weather,
              drivers: [],
              t: new Circuit({
                ...tracks[track],
                surface: weather === "Rain" ? "wet" : "tarmac",
              }),
              tick: 0,
              start: 0,
              cars: [],
              skill: racePace(m.skill),
            };
            active.set(code, room);
          } else room = active.get(roomCode(String(m.code)));
          if (!room)
            return fail(
              "Room not found. Check the code or ask the host for a new invite.",
            );
          const old = room.drivers.find((d) => d.key === m.key);
          if (old) {
            const previous = old.socket;
            driver = old;
            driver.away = 0;
            driver.socket = socket;
            previous.terminate();
          } else {
            if (m.key)
              return fail("Your seat expired. Join again with the room code.");
            if (room.start || room.drivers.length >= raceCapacity)
              return fail("Race started or grid full.");
            driver = {
              setup: {
                ...defaults,
                ...playerAids,
                brakeHelp: !model && m.brakeHelp === true,
              },
              socket,
              key: randomBytes(16).toString("hex"),
              input: neutral(),
              color: /^#[a-f0-9]{6}$/i.test(m.color) ? m.color : "#ff3027",
              model,
              name:
                (model
                  ? model.kind === "Hybrid"
                    ? "BC+PPO · "
                    : model.kind === "Imitation"
                      ? "BC · "
                      : "PPO · "
                  : "") + String(m.name || "Guest").slice(0, 16),
              away: 0,
              loaded: false,
              lastReset: 0,
              ready: false,
            };
            room.drivers.push(driver);
          }
          clearTimeout(joinTimeout);
          update(room);
          return;
        }
        if (!room || driver.socket !== socket) return;
        if (m.cmd === "leave") {
          if (!room.start) {
            room.drivers = room.drivers.filter((d) => d !== driver);
            if (room.drivers.length) update(room);
            else active.delete(room.code);
            driver = undefined;
          }
          socket.close(1000);
          return;
        }
        if (!room.start) {
          if (m.cmd === "configure" && driver === room.drivers[0]) {
            const track = Math.floor(bounded(m.track, 0, tracks.length - 1)),
              weather = ["Clear", "Sunset", "Rain", "Night"].includes(m.weather)
                ? m.weather
                : room.weather;
            room.ceremony = m.ceremony !== false;
            room.track = track;
            room.jolt = m.jolt === true;
            room.weather = weather;
            room.requestedBots = botCount(m.bots, 1, capacity);
            room.laps = Math.floor(bounded(m.laps, 1, 12));
            room.skill = racePace(m.skill ?? room.skill);
            room.contact = m.contact !== false;
            room.t = new Circuit({
              ...tracks[track],
              surface: weather === "Rain" ? "wet" : "tarmac",
            });
            room.drivers.forEach((d) => {
              d.ready = false;
            });
          }
          if (m.cmd === "ready") driver.ready = !driver.ready;
          if (
            m.cmd === "start" &&
            driver === room.drivers[0] &&
            room.drivers.every((d) => d.ready && !d.away)
          ) {
            if (room.preparing) return;
            if (room.jolt) {
              const loading = room;
              loading.preparing = true;
              try {
                loading.contacts = await loadContacts();
              } catch {
                return fail(
                  "Jolt failed to load. Recreate the room with classic collisions.",
                );
              } finally {
                loading.preparing = false;
              }
              if (
                !driver ||
                room !== loading ||
                !loading.jolt ||
                loading.drivers[0] !== driver ||
                driver.socket !== socket ||
                !loading.drivers.every((d) => d.ready && !d.away)
              )
                return;
            } else room.contacts = undefined;
            room.start = Date.now() + 50500; // Fallback if a participant stalls while loading.
            if (!room.contact && room.laps === 1)
              room.drivers.forEach((d, i) => {
                d.replica = grid(room!.t, i);
              });
            room.cars = Array.from(
              { length: room.drivers.length + roomBots(room) },
              (_, i) => grid(room!.t, i, defaults, room!.laps),
            );
          }
          update(room);
        } else if (m.cmd === "loaded" && !driver.loaded) {
          driver.loaded = true;
          if (
            room.drivers.every((d) => d.loaded) &&
            room.start - Date.now() > 5500
          ) {
            room.start = Date.now() + 5500;
            update(room);
          }
        } else if (m.cmd === "drive" && !driver.model) {
          driver.input = {
            gas: bounded(m.gas, 0, 1),
            brake: bounded(m.brake, 0, 1),
            reverse: m.reverse === true,
            steer: bounded(m.steer, -1, 1),
          };
        } else if (m.cmd === "reset" && Date.now() - driver.lastReset > 3000) {
          driver.replica = undefined;
          driver.lastReset = Date.now();
          reset(room.cars[room.drivers.indexOf(driver)], room.t);
        }
      } catch {
        fail("Invalid packet.");
      }
    });
    socket.on("close", () => {
      clearTimeout(joinTimeout);
      waiting.delete(socket);
      if (room && driver && driver.socket === socket) {
        driver.away = Date.now();
        driver.input = { ...neutral(), brake: 1 };
        update(room);
      }
    });
  });
  let frame = 0;
  const timer = setInterval(() => {
    const now = Date.now();
    const begin = probe && performance.now();
    let steps = 0;
    frame++;
    for (const [code, r] of active) {
      const expired = (d: Driver) => !!d.away && now - d.away > 20000;
      if (r.drivers.every(expired) || (r.start && now - r.start > 3600000)) {
        for (const d of r.drivers) d.worker?.close();
        active.delete(code);
        for (const d of r.drivers) d.socket.close();
        continue;
      }
      if (!r.start) {
        if (r.drivers.some(expired)) {
          r.drivers = r.drivers.filter((d) => !expired(d));
          update(r);
        }
        continue;
      }
      if (r.drivers.every((d) => d.away) && r.cars.every((c) => c.done))
        continue;
      const max = Math.min(r.tick + 24, Math.floor((now - r.start) * 0.24));
      const controls = new Map(r.drivers.map((d, i) => [i, d.input]));
      const setups = r.drivers.map((d) => d.setup);
      while (r.tick < max) {
        if (r.tick % 16 === 0) {
          r.drivers.forEach((d, i) => {
            const net = d.model?.network;
            if (!net || d.pending || d.inferred === r.tick || r.cars[i].done)
              return;
            d.worker ??= new DriverWorker(net);
            d.pending = true;
            const point = r.tick;
            const x = observe(
              r.cars[i],
              r.t,
              [d.input.steer, d.input.gas - d.input.brake],
              net.meta.rays,
            );
            d.worker
              .run(x)
              .then((y) => {
                d.input = toControls(y);
              })
              .catch(() => {
                d.input = { ...neutral(), brake: 1 };
                d.replica = undefined;
                d.worker?.close();
              })
              .finally(() => {
                d.inferred = point;
                d.pending = false;
              });
          });
          if (r.drivers.some((d) => d.pending)) break;
        }
        r.drivers.forEach((d, i) => {
          if (d.model && !r.cars[i].done) {
            if (!d.model.network && r.tick % 16 === 0)
              d.input = drive(d.model, r.cars[i], r.t, r.contact ? r.cars : []);
            controls.set(i, d.input);
          }
          if (d.replica)
            advance(
              [d.replica],
              r.t,
              d.setup,
              controls,
              1,
              1,
              false,
              undefined,
              r.contacts,
            );
        });
        advance(
          r.cars,
          r.t,
          defaults,
          controls,
          r.laps,
          r.skill,
          r.contact,
          setups,
          r.contacts,
        );
        r.drivers.forEach((d, i) => {
          if (d.replica && r.cars[i].done) {
            const accepted = rankings.record(
              r.track,
              r.cars[i],
              d.replica,
              d.name,
              d.model
                ? d.model.kind === "Hybrid"
                  ? "BC+PPO"
                  : d.model.kind === "Imitation"
                    ? "Imitation"
                    : "PPO"
                : "Human",
              r.weather,
              (d.setup.brakeHelp ? "Brake help" : r.assist) +
                (r.jolt ? " · Jolt" : ""),
            );
            probe?.record(accepted, r.cars[i], d.replica);
            d.replica = undefined;
          }
        });
        r.tick++;
        steps++;
      }
      if (frame % 3 === 0 && r.tick > 0) {
        const cars = r.cars.map(
          ({
            x,
            z,
            y,
            yaw,
            u,
            v,
            r,
            s,
            d,
            steer,
            roll,
            pitch,
            lap,
            cp,
            tick,
            laps,
            done,
            lapStart,
            gear,
            rpm,
            gas,
            brake,
            hit,
            damage,
          }) => ({
            x,
            z,
            y,
            yaw,
            u,
            v,
            r,
            s,
            d,
            steer,
            roll,
            pitch,
            lap,
            cp,
            tick,
            laps,
            done,
            lapStart,
            gear,
            rpm,
            gas,
            brake,
            hit,
            damage,
          }),
        );
        // Round only the visual field. Preserve every bit of each driver's
        // simulation snapshot. Encode the common part once for the room.
        const field = JSON.stringify(cars, (_, value) =>
          typeof value === "number" ? Math.round(value * 10000) / 10000 : value);
        r.drivers.forEach((d, i) => {
          const socket = d.socket;
          if (socket.readyState !== 1 || socket.bufferedAmount > 16384) return;
          socket.send(`{"tick":${r.tick},"cars":${field},"self":${JSON.stringify(r.cars[i])}}`);
        });
      }
    }
    if (begin !== undefined) probe?.tick(performance.now() - begin, steps);
  }, 1000 / 60);
  server.on("close", () => {
    clearInterval(heartbeat);
    for (const r of active.values())
      for (const d of r.drivers) d.worker?.close();
    clearInterval(timer);
    ws.close();
  });
  return ws;
}
