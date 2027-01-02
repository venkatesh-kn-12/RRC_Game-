import * as T from "three";
import { loadArt, seeded, standFiles, type Level, type Report } from "./graphics";
import type { Reaction } from "./events";
import { colourTrim, kitParts, type Kit, type CircuitPlan } from "./circuitKit";

export async function loadGrandstand(
  renderer: T.WebGLRenderer,
  tier: Level,
  report?: Report,
) {
  const { createLoader } = await import("./carLoader");
  const { loader, ktx } = createLoader(renderer);
  try {
    const [bay, near, paddock, middle] = await Promise.all(
      standFiles(tier).map((file) => loadArt(loader, file, report)),
    );
    const get = (scene: T.Group, name: string) => {
      const o = scene.getObjectByName(name);
      if (!(o instanceof T.Mesh)) throw Error("Missing trackside mesh " + name);
      return o as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
    };
    const models = (scene: T.Group) =>
      Array.from({ length: 8 }, (_, i) => {
        const geo = get(scene, "Fan" + i).geometry;
        if (
          geo.morphAttributes.position?.length !== 3 ||
          !geo.morphTargetsRelative
        )
          throw Error("Missing reaction poses " + i);
        return geo;
      });
    const card = get(bay.scene, "Silhouettes");
    if (!card.material.map) throw Error("Missing spectator atlas");
    const kit = {} as Kit;
    for (const part of kitParts) kit[part] = get(paddock.scene, part);
    return {
      kit,
      bay: get(bay.scene, "Bay"),
      card,
      near: models(near.scene),
      middle: models((middle ?? near).scene),
      tier,
    };
  } finally {
    ktx.dispose();
  }
}
export type Grandstand = Awaited<ReturnType<typeof loadGrandstand>>;

export function seatPlan(bays = 8, seed = 701) {
  const random = seeded(seed);
  const seats = [];
  const seated = [0, 0, 1, 1, 4, 5, 7, 7],
    rear = [0, 1, 2, 2, 3, 5, 6, 7];
  for (let b = 0; b < bays; b++)
    for (let row = 0; row < 10; row++)
      for (const side of [-1, 1])
        for (let k = 0; k < 17; k++) {
          const actor = (row < 6 ? seated : rear)[Math.floor(random() * 8)];
          const standing = actor === 2 || actor === 3 || actor === 6;
          const x = (b - (bays - 1) / 2) * 24 + side * (1.12 + 0.638 * k);
          const z = -row + (standing ? 0.39 : 0);
          const y = 1.604 + 0.5 * row;
          const size = 0.964 + random() * 0.066;
          const pose = new T.Matrix4()
            .makeRotationY((random() - 0.5) * 0.31)
            .scale(new T.Vector3(size, size, size));
          const color = new T.Color().setHSL(
            random(),
            0.19 + random() * 0.55,
            0.59 + random() * 0.33,
          );
          seats.push({
            actor,
            x,
            y,
            z,
            pose: pose.setPosition(x, y, z),
            color,
            density: random() * 100,
          });
        }
  return seats;
}

const nearMeters = { Low: 18, Medium: 22, High: 24, Ultra: 27 };
export function fanRange(distanceSquared: number, tier: Level, focalPixels = Infinity) {
  // Use the animated atlas for small silhouettes on compact buffers.
  // Keep the distance caps for large screens and close replay shots.
  const compact = tier === "Low" || tier === "Medium";
  const near = Math.min(nearMeters[tier], focalPixels / (compact ? 50 : 34));
  const middle = Math.min(tier === "Low" ? 36 : 54, focalPixels / (compact ? 28 : 16));
  if (distanceSquared < near * near) return 0;
  if (distanceSquared < middle * middle) return 1;
  return 2;
}

export function standReaction(event: Reaction, near: boolean) {
  if (event === "celebrate" || (event === "jump" && near)) return 1;
  if (event === "idle" || !near) return 0.02;
  return event === "photo" ? 0.2 : 0.57;
}

// Each rig was sampled in Blender. Shared morphs let the GPU interpolate
// a different phase for each seat without running thousands of skeletons.
const gesture = `
  vec3 seat = instanceMatrix[3].xyz;
  float seed = fract(sin(dot(seat.xz,vec2(16.836,47.133)))*738.31);
  float cycle = fract(tick * (.29 + .32*seed) + seed*9.0);
  float rate = mix(.12,.93,reaction);
  float motion = smoothstep(seed-.16,seed+.01,rate);
  float pose = (1.0 - abs(cycle*2.0-1.0)) * 2.96;
  vec3 weights = max(vec3(0.), 1.0 - abs(vec3(1.,2.,3.) - pose))*motion;
`;

export function placeGrandstand(
  parent: T.Group,
  data: Omit<Grandstand, "kit">,
  plan: CircuitPlan,
) {
  const { x, z, count } = plan.stand;
  const group = new T.Group();
  group.name = plan.name + " · main grandstand";
  group.position.set(x, 0, z);
  parent.add(group);
  colourTrim(data.bay, plan);
  // Each camera (including the sun) can cull bays independently while
  // retaining the same shared geometry and materials.
  data.bay.material.side = T.DoubleSide;
  for (let b = 0; b < count; b++) {
    const shell = new T.Mesh(data.bay.geometry, data.bay.material);
    shell.position.x = (b - (count - 1) / 2) * 24;
    shell.layers.enable(7);
    shell.receiveShadow = true;
    group.add(shell);
  }
  const seats = seatPlan(count, plan.seed),
    audience = new T.Group();
  group.add(audience);
  const tick = { value: 0 },
    reaction = { value: 0 };
  const cloth = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    side: T.DoubleSide,
  });
  cloth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tick, reaction });
    s.vertexShader =
      "uniform float tick,reaction;\n" +
      s.vertexShader.replace(
        "#include <morphtarget_vertex>",
        gesture +
          `
      for (int j=0; j<3; j++) transformed += weights[j]*getMorph(gl_VertexID,j,0).xyz;
    `,
      );
  };
  const models = [data.near, data.middle].map((level) =>
    level.map((geo, i) => {
      const mesh = new T.InstancedMesh(
        geo,
        cloth,
        seats.filter((s) => s.actor === i).length,
      );
      mesh.morphTargetInfluences = [0, 0, 0];
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      audience.add(mesh);
      return mesh;
    }),
  );
  const print = new T.MeshBasicMaterial({
    map: data.card.material.map,
    alphaTest: 0.32,
    side: T.DoubleSide,
  });
  const ids = new T.InstancedBufferAttribute(new Float32Array(seats.length), 1);
  const cards = new T.InstancedMesh(data.card.geometry, print, seats.length);
  cards.geometry.setAttribute("actorId", ids);
  cards.frustumCulled = false;
  cards.count = 0;
  audience.add(cards);
  print.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tick, reaction });
    s.vertexShader =
      "attribute float actorId; uniform float tick,reaction;\n" +
      s.vertexShader
        .replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\n" +
            gesture +
            `
        float frame = floor(pose*motion+.5);
        vMapUv = (vec2(actorId,frame) + clamp(vMapUv,vec2(.009),vec2(.991))) / vec2(8.,4.);
      `,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        vec3 eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz - seat;
        transformed.xz = position.x*normalize(vec2(eye.z,-eye.x));
      `,
        );
  };
  const all = [...models.flat(), cards];
  const view = new T.Vector3(),
    previous = new T.Vector3(999, 0, 999);
  const projection = new T.Matrix4(), frustum = new T.Frustum();
  const bounds = new T.Sphere(new T.Vector3(), 2.6);
  const rotation = new T.Quaternion();
  let focal = 0, aspectScale = 0;
  let density = -1;
  function update(
    camera: T.Camera,
    time: number,
    event: Reaction,
    amount: number,
    still: boolean,
    near = true,
    bufferHeight = Infinity,
  ) {
    group.worldToLocal(view.copy(camera.position));
    audience.visible = amount > 0 && view.lengthSq() < 330 * 330;
    if (!audience.visible) return;
    tick.value = still ? 0 : time;
    reaction.value = still ? 0 : standReaction(event, near);
    const lens = camera.projectionMatrix.elements;
    const pixels = bufferHeight * lens[5] * 0.5;
    if (previous.distanceToSquared(view) < 1.44 && density === amount &&
      Math.abs(rotation.dot(camera.quaternion)) > 0.99996 &&
      Math.abs(lens[0] - aspectScale) < 0.01 &&
      (pixels === focal || Math.abs(pixels - focal) < 5)) return;
    focal = pixels;
    aspectScale = lens[0];
    rotation.copy(camera.quaternion);
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(group.matrixWorld);
    frustum.setFromProjectionMatrix(projection);
    previous.copy(view);
    density = amount;
    for (const mesh of all) mesh.count = 0;
    for (const seat of seats) {
      if (seat.density >= Math.min(95, amount * 0.93)) continue;
      const dist =
        (view.x - seat.x) ** 2 +
        (view.y - seat.y) ** 2 +
        (view.z - seat.z) ** 2;
      // Retain an animated card for secondary views outside the main lens.
      // Pad bounds for arm motion and travel between batch updates.
      bounds.center.set(seat.x, seat.y + 0.8, seat.z);
      const level = frustum.intersectsSphere(bounds) ? fanRange(dist, data.tier, focal) : 2;
      const mesh = level === 2 ? cards : models[level][seat.actor];
      const i = mesh.count++;
      mesh.setMatrixAt(i, seat.pose);
      mesh.setColorAt(i, seat.color);
      if (mesh === cards) ids.setX(i, seat.actor);
    }
    ids.needsUpdate = true;
    for (const mesh of all) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }
  return { audience, update };
}
