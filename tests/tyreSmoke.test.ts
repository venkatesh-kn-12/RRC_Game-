import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Circuit, tracks } from "../sim/tracks";
import { grid, neutral, step, defaults, playerAids } from "../sim/physics";
import { defaultGraphics, levels, scaleLimit } from "../src/graphics";
import { postFX } from "../src/gpu";
import { smokeIntensity, tyreSmoke, type TyreSmoke } from "../src/tyreSmoke";
import { recordPose } from "../src/replay";

const track = new Circuit(tracks[18]);
function fixture() {
  const camera = new T.PerspectiveCamera(64, 16 / 9, 0.035, 2800);
  camera.position.set(-10, 2.5, 0);
  camera.lookAt(0, 0, 0);
  const car = grid(track);
  car.u = 32;
  Object.assign(car.wheels[2], { load: 2200, slip: 0.45, usage: 1, temp: 92 });
  return { car, camera, model: { g: new T.Group() } };
}

function inspect(smoke: TyreSmoke, camera: T.Camera) {
  const depth = new T.DepthTexture(480, 270);
  let samples: { p: T.Vector3; radius: number; alpha: number }[] = [];
  const renderer = {
    autoClear: true,
    render(layer: T.Scene) {
      assert.equal(renderer.autoClear, false);
      const mesh = layer.children[0] as T.Mesh<
        T.InstancedBufferGeometry,
        T.ShaderMaterial
      >;
      const { geometry, material } = mesh;
      assert.equal(material.uniforms.depthMap.value, depth);
      assert.equal(material.depthWrite, false);
      assert.equal(material.uniforms.density.value.image.depth, 32);
      const c = geometry.getAttribute("centreRadius");
      const d = geometry.getAttribute("ageAlphaSeed");
      samples = Array.from({ length: geometry.instanceCount }, (_, i) => ({
        p: new T.Vector3().fromBufferAttribute(c, i),
        radius: c.getW(i),
        alpha: d.getY(i),
      }));
    },
  };
  smoke.draw(
    renderer as unknown as T.WebGLRenderer,
    camera,
    depth,
    new T.Vector2(480, 270),
  );
  assert.equal(renderer.autoClear, true);
  depth.dispose();
  return samples;
}

test("240 Hz wheel telemetry distinguishes a slide from clean running and normal ABS", () => {
  const straight = grid(track),
    slide = grid(track);
  straight.u = slide.u = 32;
  slide.v = 12;
  step(straight, neutral(), track);
  step(slide, neutral(), track);
  assert.equal(recordPose(straight).smoke, 0);
  assert.ok(slide.wheels.some((w, i) => smokeIntensity(w, 32, slide, i >= 2) > 0.1));
  assert.ok(recordPose(slide).smoke);
});

test("unassisted 240 Hz braking and wheelspin reach the corresponding replay channels", () => {
  const t = new Circuit(tracks[0]);
  const setup = { ...defaults, assist: "Simulator", tc: false, abs: false };
  for (const braking of [false, true]) {
    const car = grid(t, 0, setup);
    car.u = braking ? 32 : 19;
    let plume = 0;
    for (let i = 0; i < 80; i++) {
      step(car, { steer: 0, gas: braking ? 0 : 1, brake: braking ? 1 : 0 }, t, setup);
      plume |= recordPose(car).smoke;
    }
    assert.ok(braking ? plume & 0xffff : plume >>> 16, String(plume));
    if (!braking) assert.equal(plume & 0xffff, 0);
  }
});

test("lock-up and driven-wheel spin require signed slip, speed, grip and the correct pedal", () => {
  const w = { ...fixture().car.wheels[2], slip: 0 };
  const demand = (ratio: number, kmh: number, brake = 0, gas = 0, rear = true) =>
    smokeIntensity({ ...w, ratio }, kmh / 3.6, { brake, gas }, rear);
  assert.equal(demand(-0.1, 100, 1), 0);
  assert.equal(demand(-0.299, 100, 1), 0);
  assert.equal(demand(-0.5, 40, 1), 0);
  assert.equal(demand(-0.5, 41, 0.69), 0);
  assert.equal(demand(-0.5, 41, 0.7, 0, false), 0.5);
  assert.equal(demand(-0.75, 160, 1), 1);
  assert.equal(demand(-0.5, 70, 0, 1), 0);
  assert.equal(demand(0.5, 70, 1), 0);
  assert.equal(demand(0.25, 50, 0, 1), 0);
  assert.equal(demand(0.5, 50, 0, 0.7), 0);
  assert.equal(demand(0.5, 50, 0, 1, false), 0);
  assert.equal(demand(0.5, 120, 0, 1), 0);
  assert.equal(demand(0.5, 119, 0, 1), 0.5);
  assert.equal(demand(0.8, 15, 0, 1), 1);
  assert.equal(demand(0.75, 0, 0, 1), 0);
  w.usage = 0.3;
  assert.equal(demand(0.75, 80, 0, 1), 0);
  w.usage = 1;
  for (const surface of ["wet", "grass", "gravel", "kerb"]) {
    w.surface = surface;
    assert.equal(demand(-0.75, 80, 1), 0);
  }
  w.surface = "tarmac";
  w.load = 0;
  assert.equal(demand(-0.75, 80, 1), 0);
});

test("slide demand uses tyre angle and temperature, independent of steering and longitudinal slip", () => {
  const { car } = fixture();
  const w = car.wheels[2];
  car.steer = 0.55;
  const at = (degrees: number, temp = 92, kmh = 90, usage = 1) =>
    smokeIntensity({ ...w, slip: degrees * Math.PI / 180, temp, usage }, kmh / 3.6, car, true);
  assert.equal(at(0), 0);
  assert.equal(at(8), 0);
  assert.equal(at(20, 92, 60), 0);
  assert.equal(at(20, 92, 90, 0.6), 0);
  assert.ok(at(10) > 0 && at(10) < at(15) && at(15) <= 0.3);
  assert.equal(at(-20), 1);
  assert.ok(at(15, 40) < at(15) && at(15) < at(15, 115));
  car.steer = 0;
  assert.equal(at(20), 1);
  w.temp = 35;
  const cold = recordPose(car).smoke;
  w.temp = 110;
  assert.ok(cold > 0 && cold < recordPose(car).smoke);
});

test("assisted launches and sub-eight-degree rear slip stay clear", () => {
  const setup = { ...defaults, ...playerAids };
  const car = grid(track, 0, setup);
  const input = { ...neutral(), gas: 1 };
  for (let i = 0; i < 2200 && car.u < 31; i++) {
    step(car, input, track, setup);
    assert.equal(recordPose(car).smoke, 0);
  }
  assert.ok(car.u >= 31);
  input.steer = -1;
  let peak = 0;
  for (let frame = 0; frame < 45; frame++) {
    for (let i = 0; i < 4; i++) step(car, input, track, setup);
    for (const w of car.wheels.slice(2)) peak = Math.max(peak, Math.abs(w.slip));
    assert.equal(recordPose(car).smoke >>> 16, 0);
  }
  assert.ok(peak > 0.04 && peak < 8 * Math.PI / 180, String(peak));
});

test("a large rear slide leaves a low and a rising trail", () => {
  const { car, model, camera } = fixture();
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  for (let frame = 0; frame < 45; frame++) {
    model.g.position.x += car.u / 60;
    camera.position.x = model.g.position.x - 6.8;
    camera.lookAt(model.g.position);
    smoke.update(1 / 60, [car], [model], camera, false);
  }
  const trail = inspect(smoke, camera).filter(
    ({ p, alpha }) => p.x < model.g.position.x - 1.5 && alpha > 0.4,
  );
  assert.ok(trail.length > 2, String(trail.length));
  assert.ok(trail.some(({ radius, p }) => radius > 0.6 && p.y > 0.75));
  assert.ok(trail.some(({ p }) => p.y < 0.45));
  smoke.dispose();
});

test("clean running and a newly emitted transparent puff skip the render pass", () => {
  const { model, car, camera } = fixture();
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  car.wheels[2].slip = 0;
  for (let i = 0; i < 60; i++)
    assert.equal(smoke.update(1 / 60, [car], [model], camera, false), false);
  car.wheels[2].slip = 0.45;
  assert.equal(smoke.update(1 / 30, [car], [model], camera, false), false);
  assert.equal(inspect(smoke, camera).length, 0);
  assert.ok(smoke.update(1 / 60, [car], [model], camera, false));
  assert.ok(inspect(smoke, camera)[0].alpha > 0);
  smoke.dispose();
});

test("fresh smoke follows the car velocity and slows in world space after release", () => {
  function travel(speed: number) {
    const { car, camera, model } = fixture();
    const smoke = tyreSmoke(defaultGraphics, "Clear")!;
    car.u = speed;
    const sampleX = (dt: number) => {
      smoke.update(dt, [car], [model], camera, false);
      return inspect(smoke, camera)[0].p.x;
    };
    const start = sampleX(0.034);
    car.wheels[2].slip = 0;
    const middle = sampleX(0.05);
    const end = sampleX(0.05);
    smoke.dispose();
    assert.ok(middle - start > end - middle && end > middle, JSON.stringify({start, middle, end}));
    return middle - start;
  }
  assert.ok(travel(50) > 1.7 * travel(24));
});

test("only slipping wheels emit, using the rendered chassis on slopes and banks", () => {
  const { model, car, camera } = fixture();
  model.g.rotation.set(0.18, -0.5, 0.09, "YZX");
  const snapshot = structuredClone(car);
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  assert.equal(
    smoke.update(1 / 30 + 0.00025, [car], [model], camera, false),
    true,
  );
  const [first] = inspect(smoke, camera);
  const wheel = new T.Vector3(
    -defaults.front * defaults.wheelbase,
    0.09,
    -defaults.track / 2,
  ).applyQuaternion(model.g.quaternion);
  assert.ok(wheel.distanceTo(first.p) < 0.01);
  assert.deepEqual(car, snapshot);
  car.wheels[2].slip = 0;
  model.g.position.x += 50;
  assert.ok(smoke.update(0.1, [car], [model], camera, false));
  const [later] = inspect(smoke, camera);
  assert.ok(
    later.p.distanceTo(wheel) < 2.1 &&
      later.p.y > first.p.y &&
      later.radius > first.radius &&
      later.alpha > 0,
  );
  for (let j = 0; j < 26; j++) smoke.update(0.1, [car], [model], camera, false);
  assert.equal(inspect(smoke, camera).length, 0);
  smoke.dispose();
});

test("a missing replay sample stays clear instead of inheriting the live opponent's slide", () => {
  const a = fixture(), b = fixture();
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  assert.equal(smoke.update(0.1, [a.car, b.car], [a.model, b.model], a.camera, false, [{smoke: 0}]), false);
  smoke.dispose();
});

test("nearby opponents contribute independently and hidden, offscreen or reset trails do not draw", () => {
  const { car, camera, model } = fixture(),
    bot = fixture();
  car.wheels[2].slip = 0;
  bot.model.g.position.x = 12;
  const smoke = tyreSmoke(defaultGraphics, "Sunset")!;
  const update = () =>
    smoke.update(0.09, [car, bot.car], [model, bot.model], camera, false);
  assert.ok(update());
  assert.ok(inspect(smoke, camera).every(({ p }) => p.x > 8));
  smoke.reset();
  assert.equal(inspect(smoke, camera).length, 0);
  bot.model.g.visible = false;
  assert.equal(update(), false);
  bot.model.g.visible = true;
  bot.model.g.position.x = -50;
  assert.equal(update(), false);
  smoke.dispose();
});

test("emission is frame-rate independent, reduced motion is lighter and every pool is bounded", () => {
  function count(fps: number, reduced: boolean) {
    const { car, model, camera } = fixture();
    const smoke = tyreSmoke(defaultGraphics, "Clear")!;
    for (let n = 0; n < fps / 2; n++)
      smoke.update(1 / fps, [car], [model], camera, reduced);
    const p = inspect(smoke, camera);
    smoke.dispose();
    return p;
  }
  const full = count(60, false),
    limited = count(60, true);
  assert.equal(full.length, count(120, false).length);
  assert.ok(
    limited.length < full.length &&
      Math.max(...limited.map((p) => p.alpha)) <
        Math.max(...full.map((p) => p.alpha)),
  );
  const { camera } = fixture();
  const fleet = Array.from({ length: 20 }, () => {
    const { model, car } = fixture();
    for (const w of car.wheels) Object.assign(w, car.wheels[2]);
    return { model, car };
  });
  for (const tier of levels) {
    const smoke = tyreSmoke(
      {
        ...defaultGraphics,
        tier,
        high: tier === "High" || tier === "Ultra",
        ultra: tier === "Ultra",
      },
      "Night",
    )!;
    for (let i = 0; i < 6; i++)
      smoke.update(
        0.099,
        fleet.map((x) => x.car),
        fleet.map((x) => x.model),
        camera,
        false,
      );
    assert.equal(
      inspect(smoke, camera).length,
      { Low: 40, Medium: 88, High: 160, Ultra: 256 }[tier],
    );
    smoke.dispose();
  }
  assert.equal(tyreSmoke(defaultGraphics, "Rain"), undefined);
  assert.equal(
    tyreSmoke({ ...defaultGraphics, particles: false }, "Clear"),
    undefined,
  );
  const phone = { ...defaultGraphics, phone: true, high: false };
  assert.ok(
    scaleLimit(phone, 2400, 1080, 116, 8192, true) <
      scaleLimit(phone, 2400, 1080, 116, 8192, false),
  );
});

test("grid preparation uses zero instances once, then clean frames bypass the depth target", () => {
  const { car, camera, model } = fixture();
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  const scene = new T.Scene();
  let target: T.WebGLRenderTarget | null = null;
  const passes: string[] = [];
  const renderer = {
    autoClear: true,
    info: { autoReset: true },
    getDrawingBufferSize: (v: T.Vector2) => v.set(640, 360),
    setRenderTarget(t: T.WebGLRenderTarget | null) {
      target = t;
    },
    render(o: T.Object3D) {
      if (o === scene) {
        passes.push(target?.depthTexture ? "depth" : "direct");
      } else if (o instanceof T.Scene) {
        assert.equal(target, null);
        const mesh = o.children[0] as T.Mesh<T.InstancedBufferGeometry>;
        passes.push(mesh.geometry.instanceCount ? "smoke" : "empty");
      } else passes.push("quad");
    },
  };
  const gl = renderer as unknown as T.WebGLRenderer;
  const post = postFX(gl, defaultGraphics, false, false, false, smoke)!;
  const present = (plume = false, bloom = false) => {
    post.present(scene, camera, false, bloom, true, plume);
    assert.equal(renderer.autoClear, true);
    assert.equal(renderer.info.autoReset, true);
    assert.equal(target, null);
    return passes.splice(0);
  };
  assert.deepEqual(present(), ["depth", "quad", "empty", "direct"]);
  assert.deepEqual(present(), ["direct"]);
  assert.deepEqual(present(false, true), ["depth", "quad"]);
  assert.ok(smoke.update(0.1, [car], [model], camera, false));
  assert.deepEqual(present(true), ["depth", "quad", "smoke"]);
  smoke.reset();
  assert.deepEqual(present(), ["direct"]);
  // The context restoration path reuses the disposed JavaScript objects.
  smoke.dispose();
  post.dispose();
  assert.deepEqual(present(false, true), ["depth", "quad", "empty"]);
  assert.deepEqual(present(), ["direct"]);
  post.dispose();
  smoke.dispose();
});

test("smoke reads the resolved scene depth and restores render state on a failed draw", () => {
  const { car, camera, model } = fixture();
  const smoke = tyreSmoke(defaultGraphics, "Clear")!;
  const scene = new T.Scene();
  let target: T.WebGLRenderTarget | null = null;
  let depth: T.DepthTexture | null = null;
  let passes = 0,
    released = 0;
  const renderer = {
    autoClear: true,
    info: { autoReset: true },
    getDrawingBufferSize: (v: T.Vector2) => v.set(640, 360),
    setRenderTarget(t: T.WebGLRenderTarget | null) {
      target = t;
    },
    render(o: T.Object3D) {
      passes++;
      if (o === scene) {
        assert.ok(target);
        depth = target.depthTexture;
        assert.ok(depth);
        assert.equal(target.width, 640);
        return;
      }
      if (!(o instanceof T.Scene)) return;
      assert.equal(target, null);
      assert.equal(renderer.autoClear, false);
      const mesh = o.children[0] as T.Mesh<
        T.InstancedBufferGeometry,
        T.ShaderMaterial
      >;
      assert.equal(mesh.material.uniforms.depthMap.value, depth);
      assert.deepEqual(mesh.material.uniforms.inverseSize.value.toArray(), [
        1 / 640,
        1 / 360,
      ]);
      for (const obj of [
        mesh.material,
        mesh.geometry,
        mesh.material.uniforms.density.value,
      ])
        obj.addEventListener("dispose", () => released++);
      throw Error("deliberate interruption");
    },
  };
  const gl = renderer as unknown as T.WebGLRenderer;
  const post = postFX(gl, defaultGraphics, false, false, false, smoke)!;
  assert.ok(smoke.update(0.1, [car], [model], camera, false));
  assert.throws(
    () => post.present(scene, camera, false, false, true, true),
    /deliberate interruption/,
  );
  assert.equal(passes, 3);
  assert.equal(renderer.autoClear, true);
  assert.equal(renderer.info.autoReset, true);
  assert.equal(target, null);
  post.dispose();
  smoke.dispose();
  assert.equal(released, 3);
});
