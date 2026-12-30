import * as T from "three";
import { V, box, mesh, paint, flat, texture, rod, ball, batch } from "./model";
import type { Car } from "../sim/physics";
import { formatTime } from "./state";

// Components use local wheel coordinates, with +z facing the driver's chest.
export function cockpit(steering: T.Group, trim: T.MeshStandardMaterial) {
  // Mount instruments and gloves on the FBX steering shaft, in its local frame.
  const wheel = new T.Group();
  wheel.rotation.y = -Math.PI / 2;
  wheel.scale.setScalar(0.65);
  wheel.position.x = -0.005;
  steering.add(wheel);
  const gloves = new T.Group();
  wheel.add(gloves);
  const carbon = paint("#28282e", 0.43, 0.56),
    black = paint("#090a0e", 0.13, 0.67),
    steel = paint("#9698a1", 0.88, 0.32);
  const weave = texture(64, 64, (c) => {
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++) {
        const v = (i + j) % 4 < 2 ? 64 : 176;
        c.fillStyle = "rgb(" + [v, v, v] + ")";
        c.fillRect(i * 8, j * 8, 8, 8);
        c.fillStyle = "#eee5";
        c.fillRect(i * 8, j * 8, 2, 8);
      }
  });
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(6, 6);
  carbon.map = weave;
  const fabric = paint("#20232e", 0.03, 0.91);
  fabric.map = weave;
  const seam = paint("#a0a4ae", 0.1, 0.72);
  const curve = (g: T.Group, m: T.Material, points: number[][], r: number) =>
    mesh(
      g,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => new V(...p))),
        20,
        r,
        7,
        false,
      ),
      m,
    );
  const buttons = [
    "#15d29f",
    "#df2325",
    "#276fcd",
    "#f1c330",
    "#42a4ff",
    "#ff6941",
    "#9dd21b",
    "#dcdeec",
  ];
  const face = texture(1024, 768, (c) => {
    c.textAlign = "center";
    c.textBaseline = "middle";
    const label = (
      x: number,
      y: number,
      txt: string,
      color = "white",
      size = 15,
    ) => {
      c.font = "bold " + size + "px Arial";
      c.fillStyle = color;
      c.fillText(txt, 512 + x * 2740, 384 - y * 2740);
    };
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        label(
          s * (0.123 + (i % 2) * 0.037),
          0.105 - Math.floor(i / 2) * 0.048,
          ["RAD", "PIT", "DIFF", "MAP", "ACK", "DRK", "BAL", "LIM"][
            i + (s > 0 ? 4 : 0)
          ],
        );
      for (let j = 0; j < 5; j++)
        label(s * 0.104, -0.01 - j * 0.018, String((j + 1) * 2), "#f2eea8", 13);
    }
    for (const [dx, name] of [
      [-0.071, "ENTRY"],
      [0, "POWER"],
      [0.071, "EXIT"],
    ] as const) {
      label(dx, -0.103, name, "white", 13);
      for (let j = 0; j < 12; j++) {
        const a = (j / 6) * Math.PI;
        label(
          dx + 0.029 * Math.sin(a),
          -0.062 + 0.029 * Math.cos(a),
          String(j + 1),
          buttons[j % 8],
          13,
        );
      }
    }
    label(0, -0.009, "A P E X L A B", "white", 19);
  });
  mesh(
    wheel,
    new T.PlaneGeometry(0.374, 0.281),
    new T.MeshBasicMaterial({
      map: face,
      transparent: true,
      depthWrite: false,
    }),
    0,
    0,
    0.0108,
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = s * (0.123 + (i % 2) * 0.037),
        y = 0.087 - Math.floor(i / 2) * 0.048;
      rod(wheel, steel, [x, y, 0.009], [x, y, 0.017], 0.014, 0.014, 18);
      rod(
        wheel,
        paint(buttons[i + (s > 0 ? 4 : 0)]),
        [x, y, 0.017],
        [x, y, 0.022],
        0.011,
        0.01,
        18,
      );
      rod(wheel, black, [x, y, 0.022], [x, y, 0.023], 0.0045, 0.0045, 12);
    }
    for (let j = 0; j < 5; j++)
      rod(
        wheel,
        paint(buttons[j]),
        [s * 0.121, -0.01 - j * 0.018, 0.01],
        [s * 0.121, -0.01 - j * 0.018, 0.021],
        0.005,
      );
    // Padded racing gloves with individual finger sections, thumb and cuff piping.
    const x = 0.185 * s;
    rod(
      gloves,
      fabric,
      [s * 0.234, -0.203, 0.088],
      [x, -0.044, 0.038],
      0.053,
      0.039,
      16,
    );
    rod(
      gloves,
      black,
      [s * 0.209, -0.131, 0.066],
      [s * 0.203, -0.111, 0.061],
      0.054,
      0.052,
      20,
    );
    rod(
      gloves,
      trim,
      [s * 0.211, -0.136, 0.067],
      [s * 0.209, -0.132, 0.066],
      0.053,
      0.054,
      20,
    );
    ball(gloves, fabric, x, -0.022, 0.032, 0.045, 0.082, 0.038);
    for (let j = 0; j < 4; j++) {
      const y = 0.024 - j * 0.024;
      ball(
        gloves,
        black,
        s * (0.203 + j * 0.001),
        y,
        0.008,
        0.032,
        0.016,
        0.031,
      );
      curve(
        gloves,
        seam,
        [
          [s * 0.211, y + 0.008, 0.035],
          [s * 0.221, y + 0.004, 0.03],
          [s * 0.23, y, 0.015],
        ],
        0.0008,
      );
    }
    rod(
      gloves,
      black,
      [s * 0.174, 0.004, 0.047],
      [s * 0.138, 0.022, 0.039],
      0.021,
      0.014,
      12,
    );
    ball(gloves, fabric, s * 0.141, 0.023, 0.04, 0.017, 0.016, 0.016);
    curve(
      gloves,
      seam,
      [
        [s * 0.179, 0.023, 0.064],
        [s * 0.16, 0.029, 0.057],
        [s * 0.143, 0.032, 0.054],
      ],
      0.0012,
    );
    curve(
      gloves,
      carbon,
      [
        [s * 0.156, -0.003, 0.057],
        [s * 0.179, -0.038, 0.073],
        [s * 0.201, -0.082, 0.09],
        [s * 0.217, -0.142, 0.112],
      ],
      0.003,
    );
  }
  for (const x of [-0.071, 0, 0.071]) {
    rod(wheel, steel, [x, -0.062, 0.01], [x, -0.062, 0.021], 0.021, 0.021, 28);
    rod(wheel, black, [x, -0.062, 0.021], [x, -0.062, 0.032], 0.018, 0.016, 18);
    box(
      wheel,
      flat(x === 0 ? "#ffce32" : "#f74320"),
      x,
      -0.062,
      0.034,
      0.009,
      0.034,
      0.007,
    ).rotation.z = x * 13;
  }
  box(wheel, black, 0, 0.059, 0.009, 0.207, 0.103, 0.015);
  const lcd = texture(512, 224, () => {});
  mesh(
    wheel,
    new T.PlaneGeometry(0.195, 0.088),
    new T.MeshBasicMaterial({ map: lcd }),
    0,
    0.059,
    0.018,
  );
  const lamps = Array.from({ length: 17 }, (_, i) => {
    const bulb = flat("#575858");
    rod(
      wheel,
      bulb,
      [(i - 8) * 0.011, 0.118, 0.01],
      [(i - 8) * 0.011, 0.118, 0.016],
      0.0038,
      0.0038,
      10,
    );
    return bulb;
  });
  batch(wheel);
  batch(gloves);
  // The hands turn with the wheel. Keep the elbows down beside the seat.
  const sleeves = [-1, 1].map((side) => ({
    wrist: new V(side * 0.22, -0.162, 0.076),
    elbow: new V(side * 0.31, -0.49, 0.57),
    sleeve: mesh(gloves, new T.CylinderGeometry(0.052, 0.082, 1, 16), fabric),
  }));
  const up = new V(0, 1, 0),
    shaft = new V(0, 0, 1),
    delta = new V(),
    end = new V();
  function articulate() {
    for (const { wrist, elbow, sleeve } of sleeves) {
      end.copy(elbow).applyAxisAngle(shaft, steering.rotation.x);
      delta.subVectors(wrist, end);
      sleeve.position.lerpVectors(wrist, end, 0.5);
      sleeve.scale.y = delta.length();
      sleeve.quaternion.setFromUnitVectors(up, delta.normalize());
    }
  }

  let last = "";
  function draw(c: Car, startingFuel: number) {
    const lapTime = formatTime((c.tick - c.lapStart) / 240),
      speed = Math.round(Math.abs(c.u) * 3.6);
    const rpm = Math.round(c.rpm);
    const hash = lapTime.slice(0, -2) + "/" + speed + "/" + c.gear + "/" + rpm;
    if (hash === last) return;
    last = hash;
    lamps.forEach((l, i) => {
      l.color.set(
        i < c.rpm / 750
          ? i > 12
            ? "#5caaff"
            : i > 6
              ? "#ff241c"
              : "#58f295"
          : "#414440",
      );
    });
    const ctx = lcd.image.getContext("2d") as CanvasRenderingContext2D;
    ctx.fillStyle = "#040909";
    ctx.fillRect(0, 0, 512, 224);
    ctx.textAlign = "center";
    function label(
      x: number,
      y: number,
      text: string,
      size: number,
      color = "white",
    ) {
      ctx.fillStyle = color;
      ctx.font = "bold " + size + "px Arial";
      ctx.fillText(text, x, y);
    }
    label(256, 135, c.gear < 0 ? "R" : String(c.gear), 152);
    label(72, 48, "L " + (c.lap + 1), 34);
    label(72, 92, String(speed), 48);
    label(72, 128, "KM/H", 24, "#d1d9df");
    label(415, 45, String(rpm), 34, "#8ff4c0");
    label(422, 85, "RPM", 21);
    label(414, 127, lapTime, 29);
    const fuel = Math.round((c.fuel / (startingFuel || 1)) * 100);
    label(256, 173, fuel + "%", 24, "#ffd71a");
    ctx.fillStyle = "#ffda1e";
    ctx.fillRect(136, 185, (240 * fuel) / 100, 11);
    for (const s of [-1, 1]) {
      label(
        256 + s * 195,
        190,
        Math.round(c.wheels[s > 0 ? 1 : 0].temp) + "°C",
        26,
      );
    }
    lcd.needsUpdate = true;
  }
  return { draw, gloves, articulate };
}
