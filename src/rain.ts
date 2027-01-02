import * as T from "three";
import settings from "../sim/car.json";
import { benchmarkCapacity } from "../shared/grid";
import type { Graphics } from "./graphics";
import { gpuBudgetMs } from "./pacing";
import { reflectionMode, reflectionPass, wetSurface } from "./rainSurface";

// The screen capture was the cheaper live mode. Require three one-second
// samples with headroom before trying it. If it exceeds the target, keep
// the sky response for the rest of the race to avoid visible mode changes.
export function rainReflectionBudget() {
  let spare = 0;
  let live = false;
  let failed = false;
  return (gpuMs: number | undefined, cpuMs: number) => {
    const cost = Math.max(gpuMs ?? Infinity, cpuMs);
    if (!Number.isFinite(cost) || !gpuMs || gpuMs <= 0 || cost > gpuBudgetMs) {
      if (live) failed = true;
      live = false;
      spare = 0;
    } else if (!live && !failed) {
      spare = cost <= gpuBudgetMs * 0.6 ? spare + 1 : 0;
      live = spare >= 3;
    }
    return live;
  };
}

// Static corners and a particle ID. Only the car transforms, speed and
// weather clock cross the CPU/GPU boundary during a race.
function quads(count: number) {
  const geometry = new T.BufferGeometry();
  const corners = new Float32Array(count * 12);
  const indices = new Uint16Array(count * 6);
  for (let i = 0; i < count; i++) {
    corners.set([-1,-1,i, 1,-1,i, 1,1,i, -1,1,i], i * 12);
    const a = i * 4;
    indices.set([a, a+1, a+2, a, a+2, a+3], i * 6);
  }
  geometry.setAttribute("position", new T.BufferAttribute(corners, 3));
  geometry.setIndex(new T.BufferAttribute(indices, 1));
  return geometry;
}

const shared = /* glsl */ `
uniform float stormTime;
varying vec2 corner;
varying float opacity;
vec3 seeds(float i) {
  vec3 p=fract((i+1.)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xxy+p.yzz)*p.zyx);
}
`;

const streaks = /* glsl */ `
uniform vec3 velocity;
void main() {
  corner=position.xy;
  vec3 seed=seeds(position.z);
  vec3 wind=vec3(1.7,-14.-seed.z*6.,-.85);
  // Wrap in world space so a turn or a camera cut never rotates the storm.
  vec3 box=vec3(36.,21.,36.);
  vec3 delta=(fract(seed+(wind*stormTime-cameraPosition)/box)-.5)*box;
  vec3 p=mat3(viewMatrix)*delta;
  vec3 drift=mat3(viewMatrix)*(wind-velocity);
  vec2 axis=drift.xy*(-p.z)+p.xy*drift.z;
  vec2 side=normalize(vec2(axis.y,-axis.x)+vec2(.0001));
  p+=drift*corner.y*.008;
  p.xy+=side*corner.x*max(.005,-p.z*.00075);
  float dist=length(delta);
  opacity=(.20+.25*seed.y)*smoothstep(.85,2.6,dist)*(1.-smoothstep(10.,17.8,dist));
  gl_Position=projectionMatrix*vec4(p,1.);
}`;

const plume = /* glsl */ `
attribute float roadSpeed;
uniform vec3 axles;
void main() {
  corner=position.xy;
  float id=position.z;
  vec3 seed=seeds(id+float(gl_InstanceID)*193.);
  float side=mod(id,2.)*2.-1.;
  bool front=mod(id,6.)<2.;
  float amount=smoothstep(3.,39.,roadSpeed);
  float age=fract(stormTime*(1.65+seed.z*.9)+seed.x);
  float span=age*(front?.29:1.);
  float drift=span*(.95+amount*1.7);
  vec3 wheel=vec3((front?axles.x:axles.y)-.23,.075,side*axles.z);
  wheel.x-=span*min(roadSpeed,86.)*(.15+.12*seed.z);
  wheel.y+=drift*(.35+seed.y*.75)*(1.-.55*age);
  wheel.z+=side*(.17+seed.x*1.1)*drift;
  vec4 p=viewMatrix*instanceMatrix*vec4(wheel,1.);
  float radius=.063+drift*(.28+seed.z*.37);
  p.xy+=corner*radius*vec2(1.15,.82);
  opacity=(front?.105:.235)*amount*(1.-age)*smoothstep(0.,.095,age);
  opacity*=smoothstep(.45,2.,-p.z)*(1.-smoothstep(52.,95.,-p.z));
  gl_Position=projectionMatrix*p;
}`;

function particleMaterial(
  uniforms: Record<string, T.IUniform>,
  vertex: string,
) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: shared + vertex,
    fragmentShader: /* glsl */ `
      varying vec2 corner;
      varying float opacity;
      void main() {
        float fade=max(0.,1.-dot(corner,corner));
        gl_FragColor=vec4(.69,.79,.89,opacity*fade*fade);
        #include <colorspace_fragment>
      }`,
  });
}

export function rainWeather(
  scene: T.Scene,
  road: T.MeshStandardMaterial,
  gfx: Graphics,
  search: string,
  ridge?: T.Texture,
) {
  const film = wetSurface(road, ridge);
  const forced = new URLSearchParams(search).has("rainReflection");
  const mode = forced ? reflectionMode(search) : "screen";
  const allowCapture = rainReflectionBudget();
  let live = forced && mode !== "sky";
  const pass = reflectionPass(scene, road, mode, film);
  const stormTime = film.stormTime;
  const velocity = { value: new T.Vector3() };
  const low = gfx.tier === "Low" || gfx.phone;
  const drops = new T.Mesh(
    quads(low ? 1200 : gfx.high ? 5200 : 2600),
    particleMaterial({ stormTime, velocity }, streaks),
  );
  const axles = new T.Vector3(
    (1 - settings.front) * settings.wheelbase,
    -settings.front * settings.wheelbase,
    settings.track / 2,
  );
  const mist = new T.InstancedMesh(
    quads(low ? 30 : gfx.ultra ? 114 : 72),
    particleMaterial({ stormTime, axles: { value: axles } }, plume),
    benchmarkCapacity,
  );
  const speeds = new T.InstancedBufferAttribute(new Float32Array(benchmarkCapacity), 1);
  speeds.setUsage(T.DynamicDrawUsage);
  mist.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mist.geometry.setAttribute("roadSpeed", speeds);
  drops.frustumCulled = mist.frustumCulled = false;
  drops.visible = mist.visible = false;
  drops.name = "Rain streaks";
  mist.name = "Tyre spray";
  drops.renderOrder = 3;
  mist.renderOrder = 2;
  scene.add(drops, mist);

  return {
    get liveReflection() { return live; },
    updateBudget(gpuMs: number | undefined, cpuMs: number) {
      if (!forced) live = gfx.reflections && allowCapture(gpuMs, cpuMs);
    },
    begin(time: number, reduced: boolean, speed: number, yaw: number) {
      // Mirrors use the sky response, never the previous forward capture.
      film.rainMode.value = 0;
      stormTime.value = time;
      film.rippleAmount.value = reduced || !gfx.particles ? 0 : low ? .55 : 1;
      velocity.value.set(Math.cos(yaw) * speed, 0, Math.sin(yaw) * speed);
      drops.visible = gfx.particles && !reduced;
      mist.visible = false;
      mist.count = 0;
    },
    emit(car: T.Group, speed: number) {
      if (!drops.visible || !car.visible || speed <= 3 || mist.count >= benchmarkCapacity) return;
      car.updateMatrix();
      mist.setMatrixAt(mist.count, car.matrix);
      speeds.setX(mist.count++, speed);
      mist.visible = true;
      mist.instanceMatrix.needsUpdate = speeds.needsUpdate = true;
    },
    reflect(renderer: T.WebGLRenderer, camera: T.PerspectiveCamera, car: T.Group) {
      if (!live) return;
      const streaksVisible = drops.visible, sprayVisible = mist.visible;
      try {
        drops.visible = mist.visible = false;
        pass.draw(renderer, camera, car);
      } finally {
        drops.visible = streaksVisible;
        mist.visible = sprayVisible;
      }
    },
    dispose: pass.dispose,
  };
}
