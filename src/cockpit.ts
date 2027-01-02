import * as T from "three";
import { formatTime } from "./state";
import type { Car } from "../sim/physics";
import type { loadCars } from "./rb22";

type Equipment = Awaited<ReturnType<typeof loadCars>>["parts"];

// Blender stores all steering parts relative to the same shaft. The original
// wheel, its fitted controls and the live screen rotate together.
export function cockpit(steering: T.Group, parts: Equipment) {
  const panel = new T.Mesh(parts.panel.geometry, parts.panel.material);
  const gloves = new T.Mesh(
    parts.gloves.geometry,
    parts.gloves.material.clone(),
  );
  panel.name = "Wheel trim";
  gloves.name = "Gauntlets";
  const turn = { value: 0 };
  // Fingers follow the grip. Counter-rotate the fabric progressively toward
  // the elbows so they stay by the seat even during full lock.
  gloves.material.customProgramCacheKey = () => "rb22-cuffs";
  gloves.material.onBeforeCompile = (shader) => {
    shader.uniforms.shaftAngle = turn;
    shader.vertexShader =
      "uniform float shaftAngle;\n" +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
        float a = -shaftAngle*smoothstep(.081,.34,-position.x);
        mat2 correct = mat2(cos(a),sin(a),-sin(a),cos(a));
        objectNormal.yz = correct * objectNormal.yz;`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
        transformed.yz = correct * transformed.yz;`,
        );
  };
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const display = new T.CanvasTexture(canvas);
  display.colorSpace = T.SRGBColorSpace;
  display.flipY = false; // glTF already uses a top-left texture origin.
  display.generateMipmaps = false;
  display.minFilter = T.LinearFilter;
  const lcd = new T.Mesh(
    parts.screen.geometry,
    new T.MeshBasicMaterial({ map: display, toneMapped: false }),
  );
  lcd.name = "Telemetry";
  steering.add(panel, gloves, lcd);

  ctx.textAlign = "center";
  function label(
    x: number,
    y: number,
    value: string,
    size: number,
    color = "#ffffff",
  ) {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + "px Arial";
    ctx.fillText(value, x, y);
  }
  function bar(x: number, y: number, w: number, h: number, ink: string) {
    ctx.fillStyle = ink;
    ctx.fillRect(x, y, w, h);
  }
  function clear() {
    bar(0, 0, 512, 256, "#050b11");
    bar(160, 53, 2, 121, "#203847");
    bar(348, 53, 2, 121, "#203847");
  }
  clear();
  label(256, 142, "12", 110);
  label(256, 203, "SYSTEM READY", 26, "#80fce3");
  let lastTick = -Infinity,
    lastGear = 0,
    lastLights = -1;
  function draw(c: Car, startingFuel: number) {
    const lights = Math.min(17, Math.max(0, Math.ceil((c.rpm - 5300) / 440)));
    if (
      c.gear === lastGear &&
      lights === lastLights &&
      c.tick >= lastTick &&
      c.tick - lastTick < 8
    )
      return;
    lastTick = c.tick;
    lastGear = c.gear;
    lastLights = lights;
    clear();
    for (let i = 0; i < 17; i++) {
      const col = i < 7 ? "#41ff96" : i < 13 ? "#ff412d" : "#49acff";
      bar(13 + i * 29, 9, 21, 17, i < lights ? col : "#26313a");
      if (i < lights) bar(15 + i * 29, 11, 17, 3, "#e6fffe");
    }
    label(
      256,
      166,
      c.gear < 0 ? "R" : String(c.gear),
      164,
      lights === 17 ? "#ff754a" : "#fff",
    );
    label(81, 72, "LAP " + (c.lap + 1), 30, "#b3d6e4");
    label(81, 132, String(Math.round(Math.abs(c.u) * 3.6)), 63);
    label(81, 165, "KM/H", 25, "#b3d6e4");
    label(428, 72, String(Math.round(c.rpm)), 39, "#7bfedf");
    label(428, 102, "RPM", 22, "#b3d6e4");
    label(428, 152, formatTime((c.tick - c.lapStart) / 240), 28);
    for (let i = 0; i < 4; i++) {
      const temp = Math.round(c.wheels[i].temp);
      label(
        i % 2 ? 454 : 58,
        i < 2 ? 207 : 240,
        temp + "°",
        30,
        temp > 113 ? "#ff773f" : "#ffffff",
      );
    }
    const fuel = Math.max(
      0,
      Math.min(100, Math.round((c.fuel * 100) / (startingFuel || 1))),
    );
    label(256, 207, "FUEL " + fuel + "%", 27, "#ffda38");
    bar(130, 220, 252, 12, "#26313a");
    bar(130, 220, (252 * fuel) / 100, 12, "#ffda38");
    display.needsUpdate = true;
  }
  return {
    gloves,
    draw,
    articulate() {
      turn.value = steering.rotation.x;
    },
  };
}
