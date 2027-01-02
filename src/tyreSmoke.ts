import * as T from "three";
import dimensions from "../sim/car.json";
import type { Car } from "../sim/physics";
import { seeded, type Graphics } from "./graphics";

type Tyre = Car["wheels"][number];
type Model = { g: T.Object3D };
const { smoothstep } = T.MathUtils;
const budgets = { Low: 40, Medium: 88, High: 160, Ultra: 256 };

// Visual thresholds. The solver already computes the signed ratio as
// (omega * radius - vx) / max(abs(vx), 1) in each tyre's rolling frame.
// Using chassis speed for vx would mistake cornering for wheelspin.
export function smokeIntensity(
  w: Tyre,
  speed: number,
  controls: Pick<Car, "brake" | "gas">,
  driven: boolean,
) {
  if (w.surface !== "tarmac" || w.load <= 100 || speed <= 0) return 0;
  const lock = speed > 40 / 3.6 && controls.brake >= 0.7 && w.ratio <= -0.30;
  const spin = driven && speed < 120 / 3.6 && controls.gas > 0.7 && w.ratio > 0.25;
  const angle = Math.abs(w.slip) * T.MathUtils.RAD2DEG;
  const slide = speed > 60 / 3.6 && angle > 8;
  if (!lock && !spin && !slide) return 0;

  // Usage measures delivered force, which drops again past peak grip.
  // Allow for that falloff on a locked tyre or a deep sideways slide.
  const slip = Math.abs(w.ratio);
  let demand = 0;
  if ((lock || spin) && w.usage >= 0.95 - 0.31 * (slip - 0.1))
    demand = T.MathUtils.clamp((slip - 0.25) * 2, 0, 1);
  if (slide && w.usage >= 0.97 - 0.24 * smoothstep(angle, 8, 40)) {
    const turn = 0.25 * smoothstep(angle, 8, 15) + 0.75 * smoothstep(angle, 15, 20);
    demand = Math.max(demand, turn);
  }
  if (!demand) return 0;
  const heat = 0.45 + 0.55 * smoothstep(w.temp, 25, 92) + 0.2 * smoothstep(w.temp, 92, 125);
  return Math.min(1, demand * heat) * smoothstep(w.load, 100, 1450);
}

function puff() {
  return {
    p: new T.Vector3(),
    v: new T.Vector3(),
    axis: new T.Vector3(),
    stretch: 0,
    lift: 0,
    age: 0,
    life: 0,
    radius: 0,
    alpha: 0,
    phase: 0,
    depth: 0,
  };
}
type Puff = ReturnType<typeof puff>;

function advancePuff(p: Puff, dt: number) {
  // The tyre wake carries fresh smoke along briefly. Drag leaves the older
  // plume hanging above the track. Integrate the same way at any frame rate.
  const decay = Math.exp(-4.6 * dt);
  p.p.addScaledVector(p.v, (1 - decay) / 4.6);
  p.v.multiplyScalar(decay);
  p.p.y += 0.92 * dt;
  p.age += dt;
}

function radiusAt(p: Puff) {
  return (
    p.radius + 0.84 * p.age + (0.56 + p.lift * 0.9) * (1 - Math.exp(-4 * p.age))
  );
}

// Separate from the physics RNG and from the circuit's scenery seed.
function randomStream() {
  return seeded(0x25361);
}

function densityVolume() {
  const random = randomStream();
  const pixels = new Uint8Array(32 ** 3);
  for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256;
  const volume = new T.Data3DTexture(pixels, 32, 32, 32);
  volume.format = T.RedFormat;
  volume.wrapS = volume.wrapT = volume.wrapR = T.RepeatWrapping;
  volume.minFilter = volume.magFilter = T.LinearFilter;
  volume.needsUpdate = true;
  return volume;
}

const vertex = `
attribute vec4 centreRadius;
attribute vec3 ageAlphaSeed;
attribute vec4 wake;
varying vec4 centre;
varying vec3 detail;
varying vec3 eyeRay;
varying vec3 axis;
varying float squeeze;
void main() {
  centre = vec4((viewMatrix * vec4(centreRadius.xyz,1.)).xyz, centreRadius.w);
  detail = ageAlphaSeed;
  float r = centre.w;
  axis = mat3(viewMatrix) * wake.xyz;
  float along = r + wake.w;
  squeeze = r/along - 1.;
  // Tight camera-space bounds for the stretched volume.
  vec3 bounds = sqrt(vec3(r*r) + axis*axis*(along*along-r*r));
  float depth = -centre.z;
  vec2 extent = (bounds.xy*depth + abs(centre.xy)*bounds.z) / max(.25,depth-bounds.z);
  eyeRay = centre.xyz + vec3(position.xy * extent, 0.);
  gl_Position = projectionMatrix * vec4(eyeRay,1.);
}`;

const fragment = `
uniform highp sampler3D density;
uniform sampler2D depthMap;
uniform vec2 inverseSize, clip;
uniform vec3 tint;
varying vec4 centre;
varying vec3 detail;
varying vec3 eyeRay;
varying vec3 axis;
varying float squeeze;
vec3 toSphere(vec3 d) {
  return d + axis*(dot(d,axis)*squeeze);
}
void main() {
  vec3 ray = normalize(eyeRay);
  float r = centre.w;
  vec3 origin = toSphere(centre.xyz);
  vec3 dir = toSphere(ray);
  float invLen2 = 1./dot(dir,dir);
  float closest = dot(origin,dir)*invLen2;
  vec3 delta = dir * closest - origin;
  float chord2 = r*r-dot(delta,delta);
  if (chord2 <= 0.) discard;
  float halfChord = sqrt(chord2*invLen2);
  float start = max(.1,closest - halfChord);
  float z = texture2D(depthMap,gl_FragCoord.xy * inverseSize).x * 2. - 1.;
  float wall = clip.y / (z + clip.x) / max(.001,-ray.z);
  // Integrate only the visible length of the ray through the puff. This
  // softens tyre/road intersections and keeps dashboards and cars opaque.
  float span = min(wall,closest+halfChord) - start;
  if (span <= 0.) discard;
  float transmit = 1.;
  float light = 0.;
  float stepSize = span / float(SMOKE_STEPS);
  vec3 drift = vec3(detail.z,detail.z*.61-detail.x*.13,detail.z*.37);
  float curl = detail.x * 2.4 + detail.z * 6.283;
  mat2 turn = mat2(cos(curl),sin(curl),-sin(curl),cos(curl));
  // Lock the turbulence to the plume when looking around or changing cameras.
  mat3 world = transpose(mat3(viewMatrix));
  vec3 p = world*(dir*(start+.5*stepSize)-origin)/r;
  vec3 dp = world*dir*(stepSize/r);
  for (int i=0;i<SMOKE_STEPS;i++) {
    vec3 flow = vec3(turn*p.xy,p.z)*.065 + drift;
    float n = texture(density,flow).r;
    #if SMOKE_STEPS > 2
      flow += vec3(.052,-.039,.064)*(n-.5);
      n = .61*n + .39*texture(density,flow*2.57+detail.x*.095).r;
    #endif
    #if SMOKE_STEPS > 4
      n = .83*n + .17*texture(density,flow*6.3-detail.x*.11).r;
    #endif
    float edge = 1. - dot(p,p);
    float fog = smoothstep(.0,.23,edge) * smoothstep(.08,.55,edge + 2.65*(n-.62));
    float absorbed = 1. - exp(-fog * detail.y * stepSize / r);
    // Approximate skylight attenuation with a density sample higher in the cloud.
    float shade = .36+.74*smoothstep(-.68,.66,p.y+(n-.5)*2.35);
    #if SMOKE_STEPS > 4
      vec3 sun = vec3(turn*vec2(.16,.43),-.18);
      float cover = texture(density,flow+sun*.065).r;
      shade *= 1. - .51*smoothstep(.23,.79,cover)*smoothstep(-.05,.56,1.-dot(p+vec3(.16,.43,-.18),p+vec3(.16,.43,-.18)));
    #endif
    light += transmit * absorbed * shade;
    transmit *= 1.-absorbed;
    if (transmit < .018) break;
    p += dp;
  }
  float alpha = 1.-transmit;
  if(alpha < .001) discard;
  gl_FragColor = vec4(tint * (light/alpha),alpha);
  #include <colorspace_fragment>
}`;

export function tyreSmoke(gfx: Graphics, weather: string) {
  if (!gfx.particles || weather === "Rain") return;
  const low = gfx.phone || gfx.tier === "Low";
  const capacity = low ? budgets.Low : budgets[gfx.tier];
  const pool = Array.from({ length: capacity }, puff);
  const visible: Puff[] = [];
  let random = randomStream();
  const sources = new Map<
    Car,
    { last: T.Vector3; credit: number; active: boolean; count: number }[]
  >();
  const contact = new T.Vector3();
  const forward = new T.Vector3();
  const frustum = new T.Frustum();
  const projection = new T.Matrix4();
  const bound = new T.Sphere();
  let cursor = 0;
  let hasSmoke = false;

  const geometry = new T.InstancedBufferGeometry();
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const centres = new T.InstancedBufferAttribute(
    new Float32Array(capacity * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  const details = new T.InstancedBufferAttribute(
    new Float32Array(capacity * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const wakes = new T.InstancedBufferAttribute(
    new Float32Array(capacity * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("centreRadius", centres);
  geometry.setAttribute("ageAlphaSeed", details);
  geometry.setAttribute("wake", wakes);
  geometry.instanceCount = 0;

  const uniforms = {
    density: { value: densityVolume() },
    depthMap: { value: null as T.DepthTexture | null },
    inverseSize: { value: new T.Vector2() },
    clip: { value: new T.Vector2() },
    tint: {
      value: new T.Color(
        weather === "Night"
          ? "#8089a3"
          : weather === "Sunset"
            ? "#edcfc0"
            : "#f0edeb",
      ),
    },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    defines: { SMOKE_STEPS: low ? 3 : gfx.ultra ? 10 : gfx.high ? 7 : 5 },
    vertexShader: vertex,
    fragmentShader: fragment,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = "Dry tyre smoke";
  const layer = new T.Scene();
  layer.add(mesh);

  function reset() {
    random = randomStream();
    for (const p of pool) p.life = 0;
    hasSmoke = false;
    sources.clear();
    visible.length = geometry.instanceCount = cursor = 0;
  }

  function emit(
    car: Car,
    g: T.Object3D,
    dt: number,
    reduced: boolean,
    recorded?: number,
  ) {
    let wheels = sources.get(car);
    if (!wheels) {
      wheels = Array.from({ length: 4 }, () => ({
        last: new T.Vector3(),
        credit: 0,
        active: false,
        count: 0,
      }));
      sources.set(car, wheels);
    }
    const speed = Math.hypot(car.u, car.v);
    forward.set(car.u, 0, car.v).applyQuaternion(g.quaternion);
    for (let i = 0; i < 4; i++) {
      const src = wheels[i];
      const strength =
        recorded === undefined
          ? smokeIntensity(car.wheels[i], speed, car, i >= 2)
          : ((recorded >>> (i * 8)) & 255) / 255;
      if (strength <= 0.01) {
        src.credit = 0;
        src.active = false;
        continue;
      }
      contact
        .set(
          ((i < 2 ? 1 : 0) - dimensions.front) * dimensions.wheelbase,
          0.09,
          (i % 2 ? 1 : -1) * dimensions.track * 0.5,
        )
        .applyQuaternion(g.quaternion)
        .add(g.position);
      if (
        !src.active ||
        src.last.distanceToSquared(contact) > (speed * dt + 2) ** 2
      ) {
        src.last.copy(contact);
        src.credit = 0;
        src.active = true;
      }
      const amount =
        dt * (low ? 14 : gfx.high ? 30 : 22) * strength * (reduced ? 0.5 : 1);
      src.credit += amount;
      while (src.credit >= 1) {
        src.credit--;
        const f = src.credit / amount;
        const p = pool[cursor];
        hasSmoke = true;
        cursor = (cursor + 1) % capacity;
        p.p.lerpVectors(contact, src.last, f);
        p.axis.copy(forward).normalize();
        p.stretch = Math.min(1.55, speed * (low ? 0.034 : 0.018));
        // Strong rear slip feeds both a low contact trail and larger rolls
        // lifted by the wake. Stagger them independently on the two sides.
        const rising = i >= 2 && !reduced && (src.count++ + i) % 3 !== 2;
        p.lift = rising ? smoothstep(strength, 0.28, 0.84) : 0;
        p.v
          .copy(forward)
          .multiplyScalar(0.49 + 0.16 * random() + 0.26 * p.lift);
        const turbulence = Math.min(4.7, speed * 0.16);
        p.v.x += (random() - 0.5) * turbulence;
        p.v.z += (random() - 0.5) * turbulence;
        // Keep the low rear layer close to the contact patch, even if
        // only one tyre slips. The other rolls rise in the car's wake.
        p.v.y += i >= 2 && !rising
          ? 0.5 + 0.55 * strength + random()
          : 0.6 + 1.15 * strength + (i < 2 ? 1.2 : 3.7) * random() + p.lift * 7.8;
        p.life =
          (1.1 + 0.89 * strength + 0.55 * random()) * (reduced ? 0.62 : 1);
        p.age = 0;
        advancePuff(p, f * dt);
        p.radius = 0.19 + 0.13 * random() + 0.16 * strength + p.lift * 0.12;
        // Use only recorded strength here. Live tyre data can be from
        // a different instant when rebuilding a replay after a seek.
        p.alpha =
          (0.19 + 0.72 * strength + 0.52 * p.lift) *
          (reduced ? 0.48 : 1);
        p.phase = random();
      }
      src.last.copy(contact);
    }
  }

  function update(
    dt: number,
    cars: readonly Car[],
    models: readonly Model[],
    camera: T.Camera,
    reduced: boolean,
    recorded?: readonly { smoke: number }[],
  ) {
    visible.length = 0;
    geometry.instanceCount = 0;
    if (dt > 0.2) {
      reset();
      return false;
    }
    if (hasSmoke) {
      hasSmoke = false;
      for (const p of pool) {
        if (p.age >= p.life) continue;
        advancePuff(p, dt);
        if (p.age >= p.life) continue;
        hasSmoke = true;
      }
    }
    for (let i = 0; i < cars.length; i++) {
      const g = models[i].g;
      if (
        !g.visible ||
        cars[i].done ||
        g.position.distanceToSquared(camera.position) > 120 ** 2
      ) {
        sources.delete(cars[i]);
        continue;
      }
      if (dt > 0) emit(cars[i], g, dt, reduced, recorded ? recorded[i]?.smoke ?? 0 : undefined);
    }
    if (!hasSmoke) return false;
    camera.updateMatrixWorld();
    projection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse,
    );
    frustum.setFromProjectionMatrix(projection);
    const m = camera.matrixWorldInverse.elements;
    for (const p of pool) {
      if (p.age <= 0 || p.age >= p.life) continue;
      p.depth = -(m[2] * p.p.x + m[6] * p.p.y + m[10] * p.p.z + m[14]);
      const radius = radiusAt(p);
      if (p.depth < radius + 0.35 || p.depth > 120) continue;
      if (frustum.intersectsSphere(bound.set(p.p, radius + p.stretch)))
        visible.push(p);
    }
    visible.sort((a, b) => b.depth - a.depth);
    for (let i = 0; i < visible.length; i++) {
      const p = visible[i],
        age = p.age / p.life;
      const radius = radiusAt(p);
      const fade =
        smoothstep(p.depth - radius, 0.35, 2.6) *
        (1 - smoothstep(p.depth, 75, 120));
      const opacity =
        p.alpha * fade * smoothstep(p.age, 0, 0.038) * (1 - age) ** 1.65;
      centres.setXYZW(i, p.p.x, p.p.y, p.p.z, radius);
      details.setXYZ(i, age, opacity, p.phase);
      wakes.setXYZW(
        i,
        p.axis.x,
        p.axis.y,
        p.axis.z,
        p.stretch * Math.exp(-3 * p.age),
      );
    }
    geometry.instanceCount = visible.length;
    if (!visible.length) return false;
    centres.needsUpdate = details.needsUpdate = wakes.needsUpdate = true;
    return true;
  }

  return {
    update,
    reset,
    draw(
      renderer: T.WebGLRenderer,
      camera: T.Camera,
      depth: T.DepthTexture,
      size: T.Vector2,
      prepare = false,
    ) {
      // Three binds the shader, instance buffers and 3D texture before it
      // checks the instance count. Zero instances produce no pixels.
      if (!geometry.instanceCount && !prepare) return;
      const m = camera.projectionMatrix.elements;
      uniforms.depthMap.value = depth;
      uniforms.clip.value.set(m[10], m[14]);
      uniforms.inverseSize.value.set(1 / size.x, 1 / size.y);
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      try {
        renderer.render(layer, camera);
      } finally {
        renderer.autoClear = clear;
        uniforms.depthMap.value = null;
      }
    },
    dispose() {
      reset();
      geometry.dispose();
      material.dispose();
      uniforms.density.value.dispose();
    },
  };
}
export type TyreSmoke = NonNullable<ReturnType<typeof tyreSmoke>>;
