import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { benchmarkCapacity } from "../shared/grid";
import { defaultGraphics } from "../src/graphics";
import { postFX } from "../src/gpu";
import { rainReflectionBudget, rainWeather } from "../src/rain";
import {
  mirrorCamera,
  reflectionMode,
  reflectionPass,
  wetSurface,
} from "../src/rainSurface";

function setup() {
  const scene = new T.Scene();
  const road = new T.MeshStandardMaterial({ map: new T.Texture() });
  const car = new T.Group();
  car.position.set(3, 11, -5);
  car.rotation.set(.075, .64, .092, "YZX");
  const camera = new T.PerspectiveCamera(60, 16 / 9, .035, 2800);
  camera.position.set(-3, 13, -2);
  camera.lookAt(car.position);
  camera.updateMatrixWorld();
  return { scene, road, car, camera };
}

test("water hooks apply to the installed Three.js standard shader", () => {
  const { road } = setup();
  const ridge = new T.Texture();
  const film = wetSurface(road, ridge);
  const shader = {
    ...T.ShaderLib.standard,
    uniforms: {},
  } as Parameters<T.Material["onBeforeCompile"]>[0];
  road.onBeforeCompile(shader, {} as T.WebGLRenderer);
  assert.match(shader.vertexShader, /wetPosition=\(modelMatrix/);
  assert.match(shader.fragmentShader, /roughnessFactor=mix/);
  assert.match(shader.fragmentShader, /waves=impact/);
  assert.match(shader.fragmentShader, /#define WET_RIDGE/);
  assert.equal(shader.uniforms.wetRidge.value, ridge);
  assert.match(shader.fragmentShader, /reflection=mix\(wetReflection/);
  assert.ok(shader.fragmentShader.indexOf("outgoingLight=mix") <
    shader.fragmentShader.indexOf("#include <colorspace_fragment>"));
  assert.equal(shader.uniforms.rainMode, film.rainMode);
});

test("a banked mirror has equal height below the surface and clips the ground", () => {
  const { car, camera } = setup();
  const eye = camera.clone();
  const normal = new T.Vector3(0, 1, 0).applyQuaternion(car.quaternion);
  const plane = new T.Plane().setFromNormalAndCoplanarPoint(normal, car.position);
  assert.ok(mirrorCamera(eye, camera, car));
  assert.ok(Math.abs(plane.distanceToPoint(eye.position) +
    plane.distanceToPoint(camera.position)) < 1e-6);
  assert.ok(car.position.clone().addScaledVector(normal, -.1).project(eye).z < -1);
  assert.ok(car.position.clone().addScaledVector(normal, .1).project(eye).z > -1);
  assert.ok(Math.abs(car.position.clone().project(eye).z + 1) < 1e-6);
  camera.position.copy(car.position);
  assert.equal(mirrorCamera(eye, camera, car), false);
});

test("live rain requires sustained headroom and drops to the sky if it exceeds 8.3 ms", () => {
  const budget = rainReflectionBudget();
  for (const sample of [undefined, 0, 4, 4, 8.4, 4, 4]) assert.equal(budget(sample, 3), false);
  assert.equal(budget(4, 3), true);
  assert.equal(budget(8.3, 3), true);
  assert.equal(budget(8.31, 3), false);
  for (let i = 0; i < 6; i++) assert.equal(budget(3, 3), false);
  const busy = rainReflectionBudget();
  for (let i = 0; i < 6; i++) assert.equal(busy(3, 10), false);
});

test("matched reflection captures restore state, resize, release and fall back safely", () => {
  assert.equal(reflectionMode(""), "sky");
  assert.equal(reflectionMode("?rainReflection=unknown"), "sky");
  for (const mode of ["sky", "screen", "planar"] as const) {
    const { scene, road, car, camera } = setup();
    const film = wetSurface(road);
    const pass = reflectionPass(scene, road, reflectionMode("?rainReflection=" + mode), film);
    const initial = new T.WebGLRenderTarget();
    let current = initial, renders = 0, fail = false, releases = 0;
    const shadowMap = { autoUpdate: true };
    const renderer = {
      shadowMap,
      getRenderTarget: () => current,
      setRenderTarget: (next: T.WebGLRenderTarget) => { current = next; },
      render: () => {
        assert.equal(shadowMap.autoUpdate, false);
        assert.equal(road.visible, false);
        assert.equal(current.width, renders ? 288 : 512);
        assert.equal(current.height, renders ? 512 : 288);
        assert.equal(!!current.depthTexture, mode === "screen");
        if (fail) throw Error("capture interrupted");
        if (!renders) current.addEventListener("dispose", () => { releases++; });
        renders++;
      },
    } as unknown as T.WebGLRenderer;
    pass.draw(renderer, camera, car);
    assert.equal(renders, mode === "sky" ? 0 : 1);
    assert.equal(film.rainMode.value, mode === "sky" ? 0 : mode === "planar" ? 1 : 2);
    if (mode !== "sky") {
      camera.aspect = 9 / 16;
      camera.updateProjectionMatrix();
      pass.draw(renderer, camera, car);
      fail = true;
      assert.throws(() => pass.draw(renderer, camera, car), /capture interrupted/);
      assert.equal(film.rainMode.value, 0);
    }
    assert.equal(road.visible, true);
    assert.equal(shadowMap.autoUpdate, true);
    assert.equal(current, initial);
    pass.dispose();
    assert.equal(releases, mode === "sky" ? 0 : 2);
    initial.dispose();
  }
});

test("tyre spray uses each rendered chassis and resets on stop or reduced motion", () => {
  const { scene, road, car } = setup();
  const rain = rainWeather(scene, road, defaultGraphics, "");
  const spray = scene.getObjectByName("Tyre spray") as T.InstancedMesh;
  rain.begin(1, false, 40, 0);
  rain.emit(car, 0);
  car.visible = false;
  rain.emit(car, 70);
  assert.equal(spray.count, 0);
  car.visible = true;
  for (let i = 0; i < benchmarkCapacity; i++) {
    car.position.x = i * 12;
    rain.emit(car, 10 + i);
  }
  assert.equal(spray.count, benchmarkCapacity);
  const matrix = new T.Matrix4();
  spray.getMatrixAt(3, matrix);
  assert.equal(matrix.elements[12], 36);
  assert.equal(spray.geometry.getAttribute("roadSpeed").getX(3), 13);
  rain.begin(2, true, 40, 0);
  rain.emit(car, 40);
  assert.equal(spray.count, 0);
  assert.equal(spray.visible, false);
  assert.equal(scene.getObjectByName("Rain streaks")?.visible, false);
  rain.dispose();
});

test("Custom particles off suppresses spray and drops, grading is desktop High and Ultra only", () => {
  const { scene, road, car } = setup();
  const gfx = { ...defaultGraphics, particles: false };
  const rain = rainWeather(scene, road, gfx, "");
  rain.begin(1, false, 30, 0);
  rain.emit(car, 30);
  assert.ok(scene.children.every(o => !o.visible));
  const renderer = {} as T.WebGLRenderer;
  assert.equal(postFX(renderer, gfx), undefined);
  for (const variant of [gfx, { ...gfx, high: false }, { ...gfx, phone: true }]) {
    const post = postFX(renderer, variant, false, false, true);
    assert.equal(!!post?.grade, variant.high && !variant.phone);
    post?.dispose();
  }
  rain.dispose();
});
