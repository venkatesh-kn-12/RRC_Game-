import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { Circuit, tracks } from "../sim/tracks";
import { captureRearProjection, finishMaterial, type Finish } from "../src/livery";
import { sunMaps, type Daylight } from "../src/daylight";
import { eveningSun } from "../src/sunset";
import { shadowGrid } from "../src/shadowGrid";
import { carCasterLayer, castsCarShadow } from "../src/carShadow";
import { trackShadows } from "../src/gpu";
import { defaultGraphics } from "../src/graphics";

test("rear reflections stay registered with the captured frame as the viewing camera turns on all layouts", () => {
  const rear = new T.PerspectiveCamera(34, 512 / 96, .18, 420);
  const view = new T.PerspectiveCamera();
  const projection = new T.Matrix3();
  for (const data of tracks) {
    const t = new Circuit(data);
    for (const d of [0, .33, .72]) {
      const s = d * t.length;
      const {x,z,yaw} = t.at(s);
      rear.position.set(x, t.elevation(s) + .91, z);
      rear.lookAt(x - 48 * Math.cos(yaw), t.elevation(s - 48) + .2, z - 48 * Math.sin(yaw));
      rear.updateMatrixWorld();
      captureRearProjection(projection, rear);
      const p = new T.Vector3(4, 1.6, -16).applyMatrix4(rear.matrixWorld);
      const expect = p.clone().project(rear);
      const dir = p.sub(rear.position).normalize();
      assert.ok(dir.clone().negate().applyMatrix3(projection).z < 0, data.name);
      for (const angle of [0, 1.18, Math.PI]) {
        view.rotation.set(-.18, yaw + angle, .07);
        view.updateMatrixWorld();
        const ray = dir.clone().transformDirection(view.matrixWorldInverse);
        const cameraToWorld = new T.Matrix3().setFromMatrix4(view.matrixWorldInverse).transpose();
        ray.applyMatrix3(cameraToWorld).applyMatrix3(projection);
        const error = Math.hypot(2 * ray.x / ray.z - expect.x, 2 * ray.y / ray.z - expect.y);
        assert.ok(ray.z > 0 && error < 1e-8, data.name + " " + error);
      }
    }
  }
});

test("only player paint binds the rear projection and reads the active key colour", () => {
  const maps = {paint:new T.Texture(), carbon:new T.Texture(), rubber:new T.Texture()};
  const finish: Finish = {
    paint:new T.Color(), trim:new T.Color(), light:0, heat:0, exposure:new T.Vector4(),
    clearcoat:{value:1}, rear:{value:null}, reflectRear:{value:1}, rearProjection:{value:new T.Matrix3()},
  };
  for (const player of [true, false]) {
    const mat = finishMaterial(maps, finish, new T.Vector2(), player);
    const shader = {...T.ShaderLib.standard, uniforms:{...T.ShaderLib.standard.uniforms}};
    mat.onBeforeCompile(shader as Parameters<typeof mat.onBeforeCompile>[0], {} as T.WebGLRenderer);
    assert.equal(shader.uniforms.rearProjection, player ? finish.rearProjection : undefined);
    assert.equal(shader.fragmentShader.includes("directionalLights[0].color"), player);
    assert.equal(shader.fragmentShader.includes("rearProjection*(ray*mat3(viewMatrix))"), player);
  }
});

test("dry and wet shadow cameras align to whole texels in light space without shifting depth", () => {
  for (const sun of [eveningSun, new T.Vector3(130,150,-65)]) {
    const snap = shadowGrid(sun);
    const normal = sun.clone().normalize();
    const right = new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP, normal).normalize();
    const up = new T.Vector3().crossVectors(normal, right);
    for (const [span, size] of [[44,1024],[252,512],[96,1024],[96,2048]]) {
      const height = sun === eveningSun ? span * .48 : span;
      const before = new T.Vector3(1423.245, -2.75, -103.99);
      const centre = snap(before.clone(), span, height, size);
      assert.ok(Math.abs(centre.dot(normal)-before.dot(normal)) < 1e-8);
      for (const [axis,step] of [[right, span/size],[up, height/size]] as const) {
        const pixel = centre.dot(axis)/step;
        assert.ok(Math.abs(pixel-Math.round(pixel)) < 1e-8, String(pixel));
        const moved = snap(centre.clone().addScaledVector(axis, .4 * step), span, height, size);
        assert.ok(moved.distanceTo(centre) < 1e-8);
      }
    }
  }
});

test("shell, wing and four tyres cast in the live map and wet pass, never the cached far map", () => {
  const parts = ["shell", "wing", "rotor0", "rotor1", "rotor2", "rotor3"];
  assert.deepEqual([...parts, "steer", "mirror", "empty"].filter(castsCarShadow), parts);
  const scene = new T.Scene();
  const car = new T.Mesh(), stand = new T.Mesh(), decal = new T.Mesh();
  car.layers.enable(carCasterLayer);
  stand.layers.enable(7);
  scene.add(car, stand, decal, new T.DirectionalLight());
  const passes: boolean[][] = [];
  const renderer = {
    shadowMap: {},
    setRenderTarget() {},
    render(_scene: T.Scene, eye: T.Camera) {
      passes.push([car, stand, decal].map(o => eye.layers.test(o.layers)));
      eye.updateMatrixWorld();
    },
  } as unknown as T.WebGLRenderer;
  for (const sunset of [false, true]) {
    const flags = {
      near:{value:new T.Matrix4()}, far:{value:new T.Matrix4()},
      nearTex:{value:null as T.DepthTexture | null}, farTex:{value:null as T.DepthTexture | null},
    };
    const maps = sunMaps({ flags, sunset } as Daylight, scene, renderer);
    maps.draw(new T.PerspectiveCamera());
    assert.deepEqual(passes.splice(0), [[true,true,false], [false,true,false]]);
    assert.equal(flags.nearTex.value?.compareFunction, T.LessEqualCompare);
    assert.equal(flags.nearTex.value?.minFilter, T.LinearFilter);
    maps.dispose();
  }
  const wet = trackShadows(renderer, scene, defaultGraphics);
  assert.deepEqual([car,stand,decal].map(o => o.castShadow), [true,true,false]);
  wet?.dispose();
});

test("ordinary far shadows stay quarter-rate and refresh immediately on a camera cut", () => {
  const flags = {
    near:{value:new T.Matrix4()}, far:{value:new T.Matrix4()}, nearTex:{value:null}, farTex:{value:null},
  };
  let draws = 0;
  const renderer = {
    setRenderTarget() {},
    render(_scene: T.Scene, eye: T.Camera) { draws++; eye.updateMatrixWorld(); },
  };
  const scene = new T.Scene();
  const maps = sunMaps({flags} as Daylight, scene, renderer as unknown as T.WebGLRenderer);
  const camera = new T.PerspectiveCamera();
  const counts: number[] = [];
  for (const x of [0,1,2,3,4,400,401]) {
    const before = draws;
    camera.position.x = x;
    maps.draw(camera);
    counts.push(draws-before);
    assert.equal(scene.overrideMaterial, null);
  }
  maps.dispose();
  assert.deepEqual(counts, [2,1,1,1,2,2,1]);
});
