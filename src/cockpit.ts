import * as T from "three";
import { V, box, mesh, paint, flat, texture, rod, ball, batch } from "./model";
import type { Car } from "../sim/physics";
import { formatTime } from "./state";

// Components use local wheel coordinates, with +z facing the driver's chest.
export function cockpit(
  body: T.Group,
  coat: T.MeshPhysicalMaterial,
  trim: T.MeshStandardMaterial,
) {
  const interior = new T.Group(),
    rack = new T.Group(),
    wheel = new T.Group();
  body.add(interior);
  interior.add(rack);
  rack.add(wheel);
  rack.position.set(0.315, 0.666, 0);
  rack.rotation.y = -Math.PI / 2;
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
  for (const s of [-1, 1]) {
    // Coaming, inner padding, outboard mirrors and curved aero fences.
    const outline = [
      [0.016, 0.727, s * 0.274],
      [0.14, 0.705, s * 0.277],
      [0.269, 0.717, s * 0.274],
      [0.424, 0.742, s * 0.217],
      [0.531, 0.731, s * 0.113],
      [0.553, 0.728, 0],
    ];
    curve(interior, coat, outline, 0.052);
    curve(
      interior,
      carbon,
      outline.map(([x, y, z]) => [x - 0.046, y - 0.018, z * 0.956]),
      0.042,
    );
    curve(
      interior,
      trim,
      outline.map(([x, y, z]) => [x, y + 0.043, z + s * 0.027]),
      0.003,
    );
    curve(
      interior,
      coat,
      [
        [0.061, 0.67, s * 0.414],
        [0.234, 0.674, s * 0.356],
        [0.345, 0.71, s * 0.311],
        [0.482, 0.702, s * 0.179],
      ],
      0.071,
    );
    curve(
      interior,
      coat,
      [
        [0.082, 0.663, s * 0.316],
        [0.21, 0.693, s * 0.435],
        [0.434, 0.702, s * 0.56],
        [0.522, 0.701, s * 0.675],
      ],
      0.015,
    );
    curve(
      interior,
      carbon,
      [
        [0.94, 0.434, s * 0.516],
        [1.37, 0.764, s * 0.568],
        [1.49, 0.78, s * 0.63],
      ],
      0.026,
    );
    curve(
      interior,
      coat,
      [
        [1.13, 0.67, s * 0.528],
        [1.37, 0.767, s * 0.55],
        [1.48, 0.779, s * 0.598],
      ],
      0.014,
    );
    curve(
      interior,
      carbon,
      [
        [0.48, 1.108, 0],
        [0.486, 1.11, s * 0.18],
        [0.416, 1.12, s * 0.39],
        [0.25, 1.092, s * 0.56],
      ],
      0.063,
    );
    curve(
      interior,
      coat,
      [
        [0.46, 0.725, 0],
        [0.46, 0.812, 0],
        [0.472, 0.876, 0],
      ],
      0.019,
    );
    for (let j = 0; j < 3; j++) {
      const bolt = rod(
        interior,
        steel,
        [0.397, 0.756, s * (0.068 + j * 0.042)],
        [0.393, 0.76, s * (0.068 + j * 0.042)],
        0.005,
      );
      bolt.position.x -= 0.017;
    }
  }
  // Contoured open grips around a lightweight wheel plate.
  ball(interior, carbon, 0.481, 1.108, 0, 0.065, 0.063, 0.104);
  ball(interior, black, 0.469, 1.067, 0, 0.043, 0.057, 0.04);
  const shape = new T.Shape();
  const corners = [
    [-0.103, -0.117],
    [-0.134, -0.081],
    [-0.139, -0.038],
    [-0.178, -0.035],
    [-0.181, 0.067],
    [-0.144, 0.108],
    [-0.11, 0.128],
    [0.11, 0.128],
    [0.144, 0.108],
    [0.181, 0.067],
    [0.178, -0.035],
    [0.139, -0.038],
    [0.134, -0.081],
    [0.103, -0.117],
  ];
  corners.forEach(([x, y], i) => {
    i ? shape.lineTo(x, y) : shape.moveTo(x, y);
  });
  shape.closePath();
  const geo = new T.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelSize: 0.005,
    bevelThickness: 0.006,
    bevelSegments: 3,
  });
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, uv.getX(i) * 2.8, uv.getY(i) * 2.8);
  mesh(wheel, geo, carbon, 0, 0, -0.02);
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
    curve(
      wheel,
      black,
      [
        [s * 0.135, 0.11, 0],
        [s * 0.194, 0.066, 0],
        [s * 0.191, -0.075, 0],
        [s * 0.12, -0.094, 0],
      ],
      0.022,
    );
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
      wheel,
      fabric,
      [s * 0.234, -0.203, 0.088],
      [x, -0.044, 0.038],
      0.053,
      0.039,
      16,
    );
    rod(
      wheel,
      black,
      [s * 0.209, -0.131, 0.066],
      [s * 0.203, -0.111, 0.061],
      0.054,
      0.052,
      20,
    );
    rod(
      wheel,
      trim,
      [s * 0.211, -0.136, 0.067],
      [s * 0.209, -0.132, 0.066],
      0.053,
      0.054,
      20,
    );
    ball(wheel, fabric, x, -0.022, 0.032, 0.045, 0.082, 0.038);
    for (let j = 0; j < 4; j++) {
      const y = 0.024 - j * 0.024;
      ball(
        wheel,
        black,
        s * (0.203 + j * 0.001),
        y,
        0.008,
        0.032,
        0.016,
        0.031,
      );
      curve(
        wheel,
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
      wheel,
      black,
      [s * 0.174, 0.004, 0.047],
      [s * 0.138, 0.022, 0.039],
      0.021,
      0.014,
      12,
    );
    ball(wheel, fabric, s * 0.141, 0.023, 0.04, 0.017, 0.016, 0.016);
    curve(
      wheel,
      seam,
      [
        [s * 0.179, 0.023, 0.064],
        [s * 0.16, 0.029, 0.057],
        [s * 0.143, 0.032, 0.054],
      ],
      0.0012,
    );
    curve(
      wheel,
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
  batch(interior);
  let last = "";
  function draw(c: Car, startingFuel: number) {
    wheel.rotation.z = -c.steer * 4.3;
    const lapTime = formatTime((c.tick - c.lapStart) / 240),
      speed = Math.round(c.u * 3.6);
    const hash = lapTime.slice(0, -2) + "/" + speed + "/" + c.gear;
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
    label(256, 135, String(c.gear), 152);
    label(72, 48, "L " + (c.lap + 1), 34);
    label(72, 92, String(Math.max(0, speed)), 48);
    label(72, 128, "KM/H", 24, "#d1d9df");
    label(415, 45, String(c.rpm), 34, "#8ff4c0");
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
  return { interior, draw };
}
