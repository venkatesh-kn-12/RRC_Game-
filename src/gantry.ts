import * as T from "three";
import type { Circuit } from "../sim/tracks";
import type { planCircuit } from "./circuitKit";

export function raceClock(seconds: number) {
  const whole = Math.max(0, Math.floor(seconds));
  const digits = (value: number) => String(Math.floor(value) % 60).padStart(2, "0");
  return [String(Math.floor(whole / 3600) % 100).padStart(2, "0"),
    digits(whole / 60), digits(whole)].join(":");
}

function clockFace() {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 80;
  const ctx = canvas.getContext("2d")!;
  const map = new T.CanvasTexture(canvas);
  map.flipY = false; // The Blender UVs already use the glTF texture origin.
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return {
    map,
    draw(label: string) {
      ctx.fillStyle = "#090f15";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#ffcf45";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 70px monospace";
      ctx.fillText(label, 192, 42, 360);
      map.needsUpdate = true;
    },
  };
}

// Each of the five circuits drives one lens pair on each side of the
// cockpit halo, with the same left-to-right order as the countdown HUD.
export function prepareGantry(
  root: T.Group,
  clock: { map: T.Texture; draw(label: string): void } = clockFace(),
) {
  const signals = Array.from({ length: 5 }, () =>
    new T.MeshBasicMaterial({ color: "#370709", toneMapped: false }));
  const display = new T.MeshBasicMaterial({ map: clock.map, toneMapped: false });
  const connected = new Set<string>();
  root.position.x = 22;
  root.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    o.layers.enable(7);
    const material = o.material as T.MeshStandardMaterial;
    const name = material.name;
    const pin = /^Start([1-5])$/.exec(name);
    if (!pin && name !== "Timing") return;
    connected.add(name);
    o.material = pin ? signals[Number(pin[1]) - 1] : display;
    material.map?.dispose();
    material.dispose();
  });
  if (connected.size !== 6) throw Error("Incomplete start gantry wiring");
  let last = -1;
  function setTime(time: number) {
    const second = Math.max(0, Math.floor(time));
    if (second === last) return;
    last = second;
    clock.draw(raceClock(second));
  }
  setTime(0);
  return { root, signals, setTime };
}

export type Gantry = ReturnType<typeof prepareGantry>;

function venuePrint(name: string, accent: number, width: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width / 8;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(width / 1024, width / 1024);
  const stripe = "#" + new T.Color(accent).getHexString();
  ctx.fillStyle = "#0b121e";
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = "#586370";
  ctx.fillRect(0, 0, 1024, 6);
  ctx.fillRect(0, 122, 1024, 6);
  ctx.save();
  ctx.transform(1, 0, -0.46, 1, 56, 0);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i === 1 ? "#fff" : stripe;
    ctx.fillRect(i * 36, 6, 28, 116);
  }
  ctx.restore();
  ctx.fillStyle = stripe;
  ctx.fillRect(483, 20, 7, 88);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "italic 900 70px Arial, sans-serif";
  ctx.fillText("APEXLAB", 313, 89, 290);
  ctx.fillStyle = "#e3efff";
  ctx.font = "bold 68px Arial, sans-serif";
  ctx.fillText(name.toUpperCase(), 754, 88, 474);
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// The compressed mesh has its own quantization transform. Work in metres,
// widening only the free span between the two lamp assemblies. The outer
// sections move intact so lenses stay circular and the clock stays legible.
function extendSpan(mesh: T.Mesh, extra: number) {
  const geo = mesh.geometry;
  const pos = geo.getAttribute("position");
  const points = new T.Float32BufferAttribute(new Float32Array(3 * pos.count), 3);
  const local = mesh.matrixWorld.clone().invert();
  const p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    p.z += extra * T.MathUtils.clamp(p.z / 3, -1, 1);
    p.applyMatrix4(local);
    points.setXYZ(i, p.x, p.y, p.z);
  }
  geo.setAttribute("position", points);
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

// Called once per freshly loaded GLB, before parenting it to the start line.
export function fitGantry(
  root: T.Group,
  track: Circuit,
  plan: ReturnType<typeof planCircuit>,
  print = venuePrint,
) {
  if (track.data.venue?.name === "Spielberg") return;
  const extra = Math.max(0, plan.wall - 9.6);
  root.updateMatrixWorld(true);
  root.traverse(mesh => {
    if (!(mesh instanceof T.Mesh)) return;
    if (extra > 0) extendSpan(mesh, extra);
    const mat = mesh.material as T.MeshStandardMaterial;
    if (mat.name === "Austrian red") mat.color.setHex(plan.style.accent);
    if (mat.name !== "Fascia") return;
    const original = mat.map;
    mat.map = print(plan.name, plan.style.accent, original?.image?.width ?? 1024);
    original?.dispose();
  });
  // Some starting straights curve slightly within the first 22 metres.
  const origin = track.at(0), p = track.at(22);
  const dx = p.x - origin.x, dz = p.z - origin.z;
  const c = Math.cos(origin.yaw), s = Math.sin(origin.yaw);
  root.position.set(c * dx + s * dz, track.elevation(22), c * dz - s * dx);
  root.rotation.y = origin.yaw - p.yaw;
}
