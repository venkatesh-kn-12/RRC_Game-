import { setting, scenery } from "./scenery";
import * as T from "three";
import { defaultGraphics, seeded, type Graphics } from "./graphics";
import { V, flat, box, mesh, paint, texture, rod, batch, decal } from "./model";
import { barrierOffset, clamp, type Circuit } from "../sim/tracks";
import { config } from "./state";
import { brakingSection, rubberRoad, rolledKerbs } from "./spielberg";
import { placeGrandstand, type Grandstand } from "./grandstand";
import { placeKit, planCircuit } from "./circuitKit";
import { type Daylight, summerSurface } from "./daylight";
import { fitGantry, type Gantry } from "./gantry";
import { backlight, eveningSun } from "./sunset";
import { type Bank, floodlights, lampIndices, lampMaterial, lightStrip } from "./night";
import { rainWeather } from "./rain";
import { cloudCover } from "./rainSurface";
export function lights(scene: T.Scene, t: Circuit, day?: Daylight) {
  const night = config.weather === "Night",
    sunset = config.weather === "Sunset",
    wet = t.data.surface === "wet";
  const sky = night
    ? "#101727"
    : wet
      ? "#9badc2"
      : sunset
        ? "#ffc28e"
        : "#cee6f7";
  const top = night
    ? "#04061b"
    : wet
      ? "#596778"
      : sunset
        ? "#49527e"
        : "#3079bc";
  const { alpine } = setting(t);
  const panorama = new T.TextureLoader().load("/ridge.webp");
  panorama.colorSpace = T.SRGBColorSpace;
  panorama.wrapS = T.MirroredRepeatWrapping;
  const skyMesh = mesh(
    scene,
    new T.SphereGeometry(1700, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        panorama: { value: panorama },
        sky: { value: new T.Color(sky) },
        top: { value: new T.Color(top) },
      },
      vertexShader:
        "varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `${wet ? cloudCover : ""}
 uniform sampler2D panorama;uniform vec3 sky,top;varying vec3 v;void main(){vec3 d=normalize(v);float sun=pow(max(0.,dot(d,normalize(vec3(1.,.27,-.48)))),45.);gl_FragColor=vec4(mix(sky,top,smoothstep(-.04,.55,d.y))+vec3(1.,.83,.59)*sun*${night || wet ? "0." : "1.3"},1.);
 ${wet ? "gl_FragColor.rgb=stormSky(d);" : ""}
 vec2 uv=vec2(atan(d.z,d.x)/3.14159265+1.0,0.345+0.92*d.y);
 vec3 mountains=texture2D(panorama,uv).rgb;
 gl_FragColor.rgb = mix(gl_FragColor.rgb, mountains * ${night ? "vec3(.06,.08,.14)" : sunset ? "vec3(1.4,.73,.45)" : wet ? "vec3(.52,.55,.58)" : "vec3(1.0)"}, (1.0-smoothstep(.48,.72,d.y))*${!alpine ? "0." : night ? ".65" : wet ? ".72" : "1."});
 #include <colorspace_fragment>
 }`,
    }),
  );
  // Shade the panorama only through gaps in the opaque track and bodywork.
  skyMesh.renderOrder = 1;
  scene.fog = new T.FogExp2(sky, night ? 0.0028 : wet ? 0.0036 : 0.00165);
  const hemi = new T.HemisphereLight(0xfafaff, 0x9098aa, night ? 0.98 : 1.42);
  const key = new T.DirectionalLight(
    sunset ? 0xffb478 : 0xfff1db,
    night ? 0.42 : wet ? 1 : 2.35,
  );
  key.position.set(130, 150, -65);
  if (wet) {
    hemi.color.set(0xd3e5f6);
    hemi.groundColor.set(0x74818d);
    hemi.intensity = 1.76;
    key.color.set(0xe6f3ff);
    key.intensity = 0.76;
    scene.fog.color.set(0xa8b7c4);
    scene.fog.density = 0.0051;
  }
  if (day?.night) {
    hemi.color.set(0xabbde5);
    hemi.groundColor.set(0x6578a4);
    hemi.intensity = 1.52;
    key.color.set(0xe2efff);
    key.intensity = 1.64;
    scene.fog.color.set(0x18213c);
    scene.fog.density = 0.0034;
  }
  if (day?.sunset) {
    key.position.copy(eveningSun).multiplyScalar(200);
    key.color.set(0xffb46b);
    key.intensity = 3.55;
    hemi.color.set(0xffebee);
    hemi.groundColor.set(0x9c8a99);
    scene.fog.color.set(0xed9a73);
    scene.fog.density = 0.0021;
  }
  scene.add(key, hemi);
  return skyMesh as T.Mesh<T.SphereGeometry, T.ShaderMaterial>;
}
export function studio(scene: T.Scene) {
  scene.background = new T.Color("#15181e");
  scene.add(new T.HemisphereLight(0xe5edff, 0x99999b, 0.73));
  const spot = new T.DirectionalLight(0xffefe6, 1.75);
  spot.position.set(-3, 6, -2);
  scene.add(spot);
  const rim = new T.PointLight("#ff1810", 18, 10);
  rim.position.set(-3, 0.62, 1.8);
  scene.add(rim);
  const floor = paint("#1c1c25", 0.32, 0.74),
    wall = paint("#111218", 0.65),
    lamp = flat("#fafbff"),
    red = flat("#ff2a17");
  const room = new T.Group();
  scene.add(room);
  box(room, floor, 0, -0.055, 0, 32, 0.1, 32);
  for (let j = -3; j <= 3; j++)
    box(room, lamp, j * 1.8, 4.76, 0, 0.067, 0.054, 8.4);
  for (let i = -8; i <= 8; i++) {
    box(room, wall, i * 2, 0, 0, 0.008, 0.002, 32);
    box(room, wall, 0, 0, i * 2, 32, 0.002, 0.008);
  }
  for (const s of [-1, 1]) {
    box(room, wall, 0, 3, 9 * s, 32, 6, 0.1);
    box(room, wall, 10 * s, 3, 0, 0.1, 6, 20);
    for (let i = -9; i <= 9; i += 1.5)
      box(room, paint("#22242b"), i, 2, 8.95 * s, 0.016, 5, 0.1);
    box(room, red, 0, 0.4, 8.85 * s, 20, 0.045, 0.06);
    box(room, red, 9.88 * s, 0.4, 0, 0.1, 0.045, 18);
    box(room, lamp, 0, 4.65, s * 4, 20, 0.085, 0.14);
    box(room, lamp, s * 6, 4.65, 0, 0.14, 0.085, 8);
    box(room, red, 0, 0.004, s * 2.1, 20, 0.002, 0.025);
    const sign = mesh(
      room,
      new T.PlaneGeometry(4, 0.96),
      decal("APEXLAB", ""),
      -3.6,
      1.85,
      -s * 8.84,
    );
    if (s < 0) sign.rotation.y = Math.PI;
  }
  batch(room);
}
export function rise(t: Circuit, s: number) {
  return t.elevation(s);
}
export const slope = (t: Circuit, s: number) =>
  Math.atan((rise(t, s + 2) - rise(t, s - 2)) / 4);
export function buildTrack(
  scene: T.Scene,
  t: Circuit,
  day?: Daylight,
  gfx: Graphics = defaultGraphics,
  panorama?: T.Texture,
  trackArt?: Grandstand,
  gantry?: Gantry,
) {
  const scan =
    day && (!day.plan.preview || day.plan.forced >= 2) ? day : undefined;
  const rng = seeded(7913),
    n = t.path.length,
    W = t.data.width / 2,
    night = config.weather === "Night",
    wet = t.data.surface === "wet";
  const set = new T.Group();
  scene.add(set);
  const { city, desert, alpine } = setting(t);
  const plan = planCircuit(t);
  const compact = !gfx.high;
  // Matte surroundings use diffuse lighting on small buffers. Keep the
  // car's full-resolution materials and environment response.
  const matte = (color: string, metal = 0.25, roughness = 0.42) =>
    compact
      ? new T.MeshLambertMaterial({ color })
      : paint(color, metal, roughness);
  const grass = matte(
    night && !desert && !city ? "#243330" : new T.Color(plan.style.ground).getStyle(),
    0,
    0.9,
  );
  mesh(
    set,
    new T.PlaneGeometry(8000, 8000),
    grass,
    0,
    t.data.type === "Oval" || t.data.name === "Zandvoort" ? -4 : -0.095,
  ).rotation.x = -Math.PI / 2;
  const asphalt = texture(512, 512, (c) => {
    const img = c.createImageData(512, 512);
    for (let i = 0; i < 512 * 512; i++) {
      const x = i % 512;
      const v =
        56 +
        rng() * 30 -
        10 * Math.sin(x / 40) ** 12 -
        9 * Math.sin(x / 21) ** 22 -
        6 * Math.sin(x / 9) ** 16;
      img.data.set([v, v + 1, v + 4, 255], 4 * i);
    }
    c.putImageData(img, 0, 0);
    for (let i = 0; i < 210; i++) {
      c.fillStyle = "#19151712";
      c.fillRect(rng() * 512, rng() * 512, 1, rng() * 65);
    }
  });
  asphalt.wrapT = T.RepeatWrapping;
  const road = scan
    ? summerSurface(scan, false, false)
    : new T.MeshStandardMaterial({
        map: asphalt,
        roughness: 0.89,
        metalness: wet ? 0 : 0.04,
        side: T.DoubleSide,
      });
  const white = flat("#f1eee6"),
    red = flat("#dc342a"),
    dark = matte("#30343e"),
    concrete = matte("#929699"),
    gravel = matte("#ad946f", 0),
    cyan = matte("#0e9892");
  const ribbon = (
    lo: number,
    hi: number,
    y: number,
    Y: number,
    m: T.Material,
    step = 1,
    start = 0,
    parent = set,
  ) => {
    const pos: number[] = [],
      uv: number[] = [],
      idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const p = t.get(i);
      for (const [j, d] of [lo, hi].entries()) {
        const height =
          rise(t, i * t.spacing) - d * Math.tan(t.bank(i * t.spacing));
        pos.push(
          p.x - Math.sin(p.yaw) * d,
          (j ? Y : y) + (Math.abs(d) > W + 22 ? 0 : height),
          p.z + Math.cos(p.yaw) * d,
        );
        uv.push(j, i * 0.32);
      }
      const a = i * 2;
      if (i < n && i % step === start)
        idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geom.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geom.setIndex(idx);
    geom.computeVertexNormals();
    m.side = T.DoubleSide;
    mesh(parent, geom, m);
  };
  const braking = brakingSection(t);
  const poleIndices = day?.night ? lampIndices(n) : [];
  const poles = new Set(poleIndices);
  const banks: Bank[] = [];
  let bankIndex = 0;
  const basicEdges = scan?.plan.high ? new T.Group() : set;
  let updateSurface: ((detail: boolean) => void) | undefined;
  if (scan || braking) {
    road.vertexColors = true;
    // Retain indices on the long surface strips, outside the static batch.
    const surface = rubberRoad(t, braking?.turn, !!scan);
    if (scan?.night) lightStrip(surface, t, poleIndices, false);
    const strip = mesh(scene, surface, road);
    if (scan?.plan.high) {
      scene.add(basicEdges);
      const fine = summerSurface(scan);
      const kerbs = rolledKerbs(t);
      if (scan.night) lightStrip(kerbs, t, poleIndices, true);
      const rolled = mesh(scene, kerbs, summerSurface(scan, true));
      // Do not submit both variants, including in the mirror or depth pass.
      // Both road materials share the same scanned colour map and mesh.
      scan.variants.push(road, fine);
      updateSurface = (enabled) => {
        strip.material = enabled ? fine : road;
        basicEdges.visible = !enabled;
        rolled.visible = enabled;
      };
      updateSurface(false);
    }
  } else ribbon(-W, W, 0, 0, road);
  const meshFence = texture(128, 128, (c) => {
    c.strokeStyle = "#4a5058";
    c.lineWidth = 2;
    for (let i = -128; i <= 128; i += 16) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 128, 128);
      c.moveTo(i + 128, 0);
      c.lineTo(i, 128);
      c.stroke();
    }
  });
  meshFence.wrapT = T.RepeatWrapping;
  const fence = new T.MeshBasicMaterial({
    map: meshFence,
    // Keep mip-filtered coverage on distant wire instead of a binary cutout.
    depthWrite: false,
    transparent: true,
  });
  const line = new T.Group(),
    ad = decal("APEXLAB", "#161920"),
    ad2 = decal("›  ›  ›", "#ce1c13");
  const lights = flat("#fffdf1");
  const panels = day?.night ? lampMaterial() : lights;
  if (day?.night) {
    lights.color.set(0xffd5ac);
    white.color.set(0xbccaea);
    red.color.set(0xde2431);
    concrete.color.set(0x727b94);
    fence.color.set(0x7887ac);
  }
  // One circuit-wide mesh keeps every post in the draw even when most of
  // the track is behind the camera. Let Three.js cull each section instead.
  const sectionSize = 128;
  const posts = Array.from(
    { length: Math.ceil(n / sectionSize) },
    () => new T.Group(),
  );
  for (const side of [-1, 1]) {
    const d = W * side,
      wall = barrierOffset(t.data);
    if (t.data.venue) {
      const end = d + side * (wall + 0.15);
      ribbon(d, end, -0.06, -0.06, grass);
      ribbon(end, end, -0.06, t.data.name === "Suzuka" ? -1.1 : -120, concrete);
      if (side === 1 && t.data.name === "Suzuka")
        ribbon(-W - wall, W + wall, -1.1, -1.1, concrete);
    } else {
      ribbon(d, d + side * 7, -0.06, -0.06, grass);
      ribbon(d + side * 7, d + side * 26, -0.06, -0.18, grass);
      ribbon(d + side * 5.93, d + side * 5.9, 0.25, 0.39, white);
      ribbon(d + side * 5.93, d + side * 5.9, 0.59, 0.73, white);
      ribbon(d + side * 3, d + side * 6.95, -0.045, -0.045, gravel);
    }
    ribbon(d - 0.17 * side, d, 0.012, 0.012, white);
    ribbon(d, d + t.data.kerb * side, 0.016, 0.029, red, 2, 0, basicEdges);
    ribbon(d, d + t.data.kerb * side, 0.016, 0.029, white, 2, 1, basicEdges);
    ribbon(
      d + t.data.kerb * side,
      d + (t.data.kerb + 0.63) * side,
      0.018,
      -0.025,
      cyan,
    );
    ribbon(d + side * wall, d + side * wall, -0.06, 1.12, concrete);
    ribbon(d + side * wall, d + side * wall, 1.12, 3.18, fence);
    for (let i = 0; i < n; i += 2) {
      const section = posts[Math.floor(i / sectionSize)];
      const p = t.at(i * t.spacing, d + side * wall);
      const y =
        rise(t, i * t.spacing) -
        side * (W + wall) * Math.tan(t.bank(i * t.spacing));
      box(section, dark, p.x, 2 + y, p.z, 0.08, 2.4, 0.08);
      if (i % 6 === 0) {
        const s = t.at((i + 1) * t.spacing, d + side * (wall - 0.26));
        const sign = mesh(
          set,
          new T.PlaneGeometry(5.85, 0.89),
          i % 12 ? ad : ad2,
          s.x,
          0.55 +
            rise(t, (i + 1) * t.spacing) -
            side * (W + wall) * Math.tan(t.bank((i + 1) * t.spacing)),
          s.z,
        );
        sign.rotation.x = -slope(t, (i + 1) * t.spacing);
        sign.rotation.y = -s.yaw + (side > 0 ? Math.PI : 0);
      }
      if (day?.night ? poles.has(i) : i % 12 === 0) {
        const p = t.at(i * t.spacing, d + side * (wall + 0.4));
        box(section, dark, p.x, 5 + y, p.z, 0.155, 10, 0.155);
        const panel = box(set, panels, p.x, 10 + y, p.z, 2.4, 0.74, 0.57);
        panel.rotation.y = -p.yaw;
        if (day?.night) {
          if (side < 0) banks.push({s: i * t.spacing, left: panel.position, right: new V()});
          else banks[bankIndex++].right = panel.position;
        }
      }
    }
  }
  posts.forEach(batch);
  const updateLights = day?.night
    ? floodlights(scene, banks, t.length, gfx.high)
    : undefined;
  const mirrorDetails = new T.Group();
  mirrorDetails.add(...posts);
  set.add(mirrorDetails);
  // A simple outside-inside-outside line, sampled ahead of the car.
  const guide = [flat("#31e1ab"), flat("#ffb921"), flat("#ff432d")];
  for (const m of guide) {
    m.transparent = true;
    m.opacity = 0.66;
  }
  for (let i = 0; i < n; i += 2) {
    const pace = (j: number) =>
      Math.sqrt((wet ? 6.5 : 12) / Math.max(0.0001, Math.abs(t.get(j).k)));
    const here = pace(i),
      future = Math.min(...[4, 8, 12, 16, 20, 24].map((j) => pace(i + j)));
    const d = clamp(
      (t.get(i).k - 0.65 * t.get(i + 14).k - 0.35 * t.get(i - 13).k) * 133,
      -W * 0.57,
      W * 0.57,
    );
    const p = t.at(i * t.spacing, d);
    const a = box(
      line,
      guide[future < here * 0.78 && future < 48 ? 2 : here < 44 ? 1 : 0],
      p.x,
      0.045 + rise(t, i * t.spacing) - d * Math.tan(t.bank(i * t.spacing)),
      p.z,
      4.5,
      0.004,
      0.24,
    );
    a.rotation.order = "YXZ";
    a.rotation.y = -p.yaw;
    a.rotation.z = slope(t, i * t.spacing);
  }
  scene.add(line);
  batch(line);
  const start = new T.Group();
  scene.add(start);
  const origin = t.at(0);
  start.position.set(origin.x, 0, origin.z);
  start.rotation.y = -origin.yaw;
  for (let i = 0; i < 32; i++)
    for (let j = 0; j < 2; j++)
      box(
        start,
        (i + j) % 2 ? white : dark,
        j * 0.44,
        0.012,
        -W + ((i + 0.5) * W) / 16,
        0.44,
        0.006,
        W / 16,
      );
  for (let i = 0; i < 20; i++) {
    const mark = new T.Group(),
      pt = t.at(-4 - 7 * i, i % 2 ? -2 : 2);
    set.add(mark);
    mark.position.set(pt.x, rise(t, -4 - 7 * i), pt.z);
    mark.rotation.y = -pt.yaw;
    box(mark, white, 3, 0.015, 0, 0.12, 0.005, 3);
    for (const s of [-1, 1])
      box(mark, white, 2, 0.015, s * 1.5, 2, 0.005, 0.09);
    batch(mark);
  }
  if (gantry) {
    fitGantry(gantry.root, t, plan);
    start.add(gantry.root);
  } else {
    for (const s of [-1, 1]) box(start, dark, 22, 3, s * (W + 3), 0.7, 6, 0.7);
    box(start, dark, 22, 6, 0, 1.12, 1.72, 2 * W + 7);
    for (const s of [-1, 1]) {
      const logo = mesh(start, new T.PlaneGeometry(6.5, 1.53), ad, 21.4, 6, s * 5.8);
      logo.rotation.y = -Math.PI / 2;
    }
  }
  const signals = gantry?.signals ?? Array.from({ length: 5 }, (_, i) => {
    const m = flat("#400907");
    rod(start, m, [21.32, 6, i - 2], [21.43, 6, i - 2], 0.365, 0.365, 24);
    return m;
  });
  const matrix = new T.Matrix4();
  const section = trackArt && plan.stand.count
    ? placeGrandstand(start, trackArt, plan) : undefined;
  if (trackArt) placeKit(start, trackArt.kit, plan, gfx.tier);
  // Preserve the procedural tree sequence when replacing the old seats.
  const oldSeats = gfx.tier === "Low" ? 640 : gfx.tier === "Medium" ? 1280 : 3200;
  for (let i = 0; i < oldSeats; i++) rng();
  batch(start);
  for (const side of [-1, 1])
    for (let i = 0; i < n; i += 30) {
      const p = t.at(i * t.spacing, (W + barrierOffset(t.data) + 0.4) * side);
      const h = rise(t, i * t.spacing);
      rod(set, dark, [p.x, h, p.z], [p.x, h + 5.5, p.z], 0.037);
      const flag = box(
        set,
        i % 60 === 0 ? red : cyan,
        p.x,
        h + 5,
        p.z,
        1.67,
        0.94,
        0.072,
      );
      flag.rotation.y = -p.yaw - 0.33;
    }
  const fir = texture(128, 256, (c) => {
    c.fillStyle = "#493a2c";
    c.fillRect(61, 100, 6, 154);
    for (let i = 0; i < 120; i++) {
      const h = 228 - i * 1.86,
        w = (h * 0.24 + 5) * (0.55 + rng() * 0.44);
      c.fillStyle = ["#244325", "#183320", "#476336", "#2a5130", "#4d6f37"][
        i % 5
      ];
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(64, h - 40);
        for (let j = 0; j < 12; j++)
          c.lineTo(64 + (s * w * j) / 11, h - 32 + 2.5 * j + rng() * 9);
        c.lineTo(64, h - 9);
        c.fill();
      }
    }
  });
  const trees = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: fir, side: T.DoubleSide, alphaTest: 0.37 }),
    2000,
  );
  for (let i = 0; i < 2000; i++) {
    const p = t.at(
      rng() * t.length,
      (rng() > 0.5 ? 1 : -1) * (32 + rng() * 85),
    );
    if (t.path.some((a) => (a.x - p.x) ** 2 + (a.z - p.z) ** 2 < 730)) {
      matrix.makeScale(0, 0, 0);
    } else {
      const h = rng() * 13 + 8;
      matrix.makeRotationY(rng() * Math.PI);
      matrix.scale(new V(h * 0.55, h, 1));
      matrix.setPosition(p.x, h * 0.492, p.z);
      const dx = p.x - origin.x, dz = p.z - origin.z;
      if (Math.abs(dx * Math.cos(origin.yaw) + dz * Math.sin(origin.yaw)) < 120 &&
          Math.abs(dz * Math.cos(origin.yaw) - dx * Math.sin(origin.yaw)) < 49)
        matrix.makeScale(0, 0, 0);
    }
    trees.setMatrixAt(i, matrix);
  }
  trees.count = desert ? 0 : city ? 115 : alpine ? 2000 : 1130;
  if (day?.night) trees.material.color.set(0x475978);
  const treeRange = { value: 2800 };
  const transmission = day?.sunset && day.plan.transmission;
  trees.material.customProgramCacheKey = () => transmission ? "fir-sunset-" + gfx.tier : "fir";
  trees.material.onBeforeCompile = (shader) => {
    shader.uniforms.treeRange = treeRange;
    shader.vertexShader =
      "uniform float treeRange;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        if (-mvPosition.z>treeRange) gl_Position=vec4(2.,2.,2.,1.);`,
      );
    if (transmission) backlight(shader, gfx.high ? day.forest : undefined);
  };
  scene.add(trees);
  // continuous ridgelines
  if (night && alpine && !day?.night)
    for (let j = 0; j < 3; j++) {
      const geo = new T.CylinderGeometry(
          1100 + j * 175,
          1100 + j * 175,
          1,
          256,
          1,
          true,
        ),
        points = geo.attributes.position;
      for (let i = 0; i < 257; i++) {
        const y =
          70 +
          80 * j +
          Math.sin(i * 0.143) * 45 +
          Math.cos(i * 0.31) * 21 +
          rng() * 45;
        points.setY(i, y);
        points.setY(i + 257, -10);
      }
      const mat = flat(["#667f81", "#617794", "#8a9bab"][j]);
      mat.side = T.DoubleSide;
      mesh(set, geo, mat);
    }
  const updateScenery = scenery(set, t, night, rng, braking?.turn);
  batch(set);
  const rain = wet && !scan && road instanceof T.MeshStandardMaterial
    ? rainWeather(scene, road, gfx, location.search, alpine ? panorama : undefined)
    : undefined;
  // Camera flashes and celebration smoke follow the fitted seat block.
  const bulbs = new T.InstancedMesh(new T.SphereGeometry(0.115, 4, 3), lights, 24);
  const haze = new T.InstancedMesh(
    new T.SphereGeometry(0.57, 5, 4),
    new T.MeshBasicMaterial({
      color: 0xff8466, transparent: true, opacity: 0.19, depthWrite: false,
    }),
    20,
  );
  start.add(bulbs, haze);
  const { x, z, count } = plan.stand;
  const spread = 24 * count;
  function animateCrowd(time: number, state: string) {
    const fx = !!section && config.density > 0 && config.flashes &&
      !config.lowMotion && gfx.tier !== "Low";
    bulbs.visible = fx && state === "photo";
    haze.visible = fx && state === "celebrate";
    if (!bulbs.visible && !haze.visible) return;
    const particles = bulbs.visible ? bulbs : haze;
    for (let i = 0; i < particles.count; i++) {
      const col = x + spread * ((i + 0.5) / particles.count - 0.5);
      const row = i % 10;
      particles.setMatrixAt(i, bulbs.visible
        ? matrix.makeTranslation(col, 2.8 + row * 0.5, z - row + 0.4)
        : matrix.makeTranslation(col + Math.cos(i + time), 2 + ((i + time * 2) % 7), z - 2));
    }
    particles.instanceMatrix.needsUpdate = true;
  }
  return {
    updateLights,
    updateScenery,
    treeRange,
    updateSurface,
    mirrorDetails,
    signals,
    line,
    rain,
    section,
    animateCrowd,
  };
}
