import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { grid } from "../sim/physics";
import { Circuit, tracks } from "../sim/tracks";
import { ChaseCamera } from "../src/chase";
import { planCircuit } from "../src/circuitKit";
import { circuitArtwork } from "../src/daylight";
import { celebrationFiles, defaultGraphics, filesFor, gantryFile, levels, standFiles } from "../src/graphics";
import { recordPose, Replay, shots } from "../src/replay";
import { brakingSection, rolledKerbs, rubberRoad } from "../src/spielberg";
import { bankWeight, lampIndices, lightStrip } from "../src/night";
import { tyreSmoke } from "../src/tyreSmoke";

test("all layouts request the shared dry surface, sky, car, venue kit and ceremony at all four tiers", () => {
  assert.equal(circuitArtwork(undefined, "Clear").useSurface, false);
  for (const layout of tracks) {
    const t = new Circuit(layout);
    const plan = planCircuit(t);
    assert.ok(plan.stand.count && plan.pits.count, layout.name);
    const local = layout.venue?.name === "Spielberg";
    assert.equal(!!brakingSection(t), local, layout.name);
    for (const weather of ["Clear", "Sunset", "Night", "Rain"]) {
      const { spielberg, useSurface } = circuitArtwork(layout, weather);
      assert.equal(spielberg, local, layout.name);
      assert.equal(useSurface, weather !== "Rain", layout.name);
      assert.equal(circuitArtwork(layout, weather, 0).useSurface, false);
      for (const tier of levels) {
        const files = filesFor(tier, spielberg, useSurface, false, true, true);
        const label = [layout.name, weather, tier].join(" ");
        assert.ok(files.includes("rb22-0.glb"), label);
        assert.ok(celebrationFiles(tier).every((file) => files.includes(file)), label);
        assert.ok(
          standFiles(tier).every((file) => files.includes(file)),
          label,
        );
        assert.equal(files.includes("spielberg-far.glb"), local, label);
        assert.deepEqual(
          files.filter(f => f.startsWith("spielberg-gantry-")),
          [gantryFile(tier)],
          label,
        );
        assert.equal(files.includes("spielberg-near.glb"), local && tier !== "Low", label);
        assert.equal(files.filter(f => f.endsWith(".hdr")).length, Number(useSurface), label);
        assert.equal(
          files.filter((file) => file.startsWith("spielberg-clear")).length,
          Number(useSurface),
          label,
        );
      }
    }
  }
});

test("every layout has a continuous scanned road, banked kerbs and night lights that fade before handoff", () => {
  for (const layout of tracks) {
    const t = new Circuit(layout);
    const poles = lampIndices(t.path.length);
    for (const [i, p] of poles.entries()) {
      assert.equal(p % 2, 0, layout.name);
      const gap = ((poles[i + 1] ?? t.path.length) - p) * t.spacing;
      assert.equal(bankWeight(gap), 0, layout.name + " gap " + gap);
    }
    const road = rubberRoad(t, brakingSection(t)?.turn, true);
    const edge = rolledKerbs(t);
    for (const mesh of [road, edge]) {
      const { position, uv, color } = mesh.attributes;
      assert.equal(position.count, uv.count, layout.name);
      assert.equal(color.count, uv.count, layout.name);
      assert.ok(position.array.every(Number.isFinite), layout.name);
      assert.ok(uv.array.every(Number.isFinite), layout.name);
      assert.ok(mesh.index!.array.every(v => v < position.count), layout.name);
      const before = color.getZ(0);
      lightStrip(mesh, t, poles, mesh === edge);
      assert.notEqual(color.getZ(0), before, layout.name);
      assert.ok(color.array.every(v => Number.isFinite(v) && v >= 0), layout.name);
    }
    const { position, uv, color } = road.attributes;
    const last = position.count - 1;
    const start = new T.Vector3().fromBufferAttribute(position, 0);
    const end = new T.Vector3().fromBufferAttribute(position, last);
    assert.ok(Math.abs(start.distanceTo(end) - layout.width / Math.cos(t.bank(0))) < 0.01, layout.name);
    assert.equal(uv.getY(last), Math.round(t.length / 2.2), layout.name);
    assert.ok(Math.abs(color.getX(0) - color.getX(last - 5)) < 0.001, layout.name);
    road.dispose();
    edge.dispose();
  }
});

test("all built-in grids support chase, replay camera transforms and a visible local tyre plume", () => {
  const cfg = {
    chaseDistance: 6.8,
    chaseHeight: 2.4,
    chaseFov: 50,
    chaseShake: 0,
    lowMotion: false,
  };
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  const cam = new T.PerspectiveCamera(50, 16 / 9, 0.035, 2800);
  const model = { g: new T.Group() };
  for (const layout of tracks) {
    const t = new Circuit(layout);
    const car = grid(t);
    car.u = 32;
    Object.assign(car.wheels[2], { slip: 0.35, load: 2250, usage: 1 });
    const chase = new ChaseCamera();
    chase.update(t, car, car, cfg, 1 / 60, true, cam.aspect);
    cam.position.copy(chase.eye);
    cam.lookAt(chase.focus);
    cam.fov = chase.fov;
    cam.updateProjectionMatrix();
    model.g.position.set(
      car.x,
      t.elevation(car.s) - car.d * Math.tan(t.bank(car.s)),
      car.z,
    );
    model.g.rotation.set(t.bank(car.s), -car.yaw, 0, "YZX");
    smoke.reset();
    assert.ok(smoke.update(0.1, [car], [model], cam, false), layout.name);
    const pose = recordPose(car);
    assert.ok(pose.smoke, layout.name);
    const replay = new Replay([[pose], [pose]], [car], 0, false);
    for (const shot of shots) {
      replay.shot = shot;
      replay.camera(t, cam);
      cam.updateMatrixWorld();
      assert.ok(
        cam.matrixWorld.elements
          .concat(cam.projectionMatrix.elements)
          .every(Number.isFinite),
        layout.name + " " + shot,
      );
    }
  }
  smoke.dispose();
});
