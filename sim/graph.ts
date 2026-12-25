// Small, fail-closed ONNX subset. A single static float32 stream, dense weights
// and bounded elementwise operations. Reject functions, external data and subgraphs.
export type Meta = {
  version: string;
  physics: string;
  license: string;
  opset: number;
  order: string[];
  mean: number[];
  std: number[];
  clip: number;
  rays: number;
  action: string[];
  frequency: number;
  kind: "BC" | "PPO" | "BC+PPO";
  hidden: number[];
  steps: number;
  sha256: string;
  hash: string;
};
export type Network = { meta: Meta; data: string };
export const order = (rays: number) => [
  "speed/90",
  "heading/0.6",
  "offset/half-width",
  "yaw/3",
  "lateral/15",
  "grip",
  "prevSteer",
  "prevPedal",
  "bearing/0.6",
  "surface",
  ...[0, 10, 25, 50, 100, 160].map((d) => "curvature" + d + "x25"),
  ...Array.from({ length: rays }, (_, i) => "ray" + i + "/100"),
];
export function validateMeta(m: Meta) {
  if (
    !m ||
    m.physics !== "apexlab-0.1" ||
    m.version !== "apex-observation-2" ||
    m.opset !== 17 ||
    m.frequency !== 15 ||
    m.license !== "MIT"
  )
    throw Error(
      "Model requires observation v2, physics 0.1, MIT and ONNX opset 17.",
    );
  if (
    !Number.isInteger(m.rays) ||
    m.rays < 3 ||
    m.rays > 15 ||
    !(m.rays % 2) ||
    JSON.stringify(m.order) !== JSON.stringify(order(m.rays)) ||
    JSON.stringify(m.action) !== '["steer","signedPedal"]' ||
    m.clip !== 5 ||
    !["BC", "PPO", "BC+PPO"].includes(m.kind) ||
    !Number.isInteger(m.steps) ||
    m.steps < 0 ||
    ![m.mean, m.std].every(
      (a) =>
        Array.isArray(a) &&
        a.length === m.order.length &&
        a.every((v) => Number.isFinite(v) && Math.abs(v) <= 10),
    ) ||
    m.std.some((v) => v < 1e-6) ||
    ![m.hash, m.sha256].every(
      (s) => typeof s === "string" && /^[a-f0-9]{64}$/.test(s),
    ) ||
    !Array.isArray(m.hidden) ||
    !m.hidden.length ||
    m.hidden.length > 3 ||
    m.hidden.some((n) => !Number.isInteger(n) || n < 4 || n > 128)
  )
    throw Error(
      "Incompatible network dimensions, normalisation or observation order.",
    );
}
export function normalize(m: Meta, x: number[]) {
  if (x.length !== m.order.length || !x.every(Number.isFinite))
    throw Error("Observation mismatch");
  return Float32Array.from(x, (v, i) =>
    Math.min(m.clip, Math.max(-m.clip, (v - m.mean[i]) / m.std[i])),
  );
}
function check(b: unknown): asserts b {
  if (!b)
    throw Error(
      "Unsupported ONNX graph. Use a static float32 dense actor with two outputs.",
    );
}
type Fields = Map<number, (number | Uint8Array)[]>;
function parse(bytes: Uint8Array, keys: number[], repeat: number[] = []) {
  let i = 0;
  function integer() {
    let n = 0;
    for (let j = 0; j < 5; j++) {
      check(i < bytes.length);
      const v = bytes[i++];
      n += (v & 127) * 2 ** (7 * j);
      if (v < 128) return n;
    }
    throw Error("Invalid number");
  }
  const fields: Fields = new Map();
  while (i < bytes.length) {
    const key = integer(),
      id = Math.floor(key / 8),
      wire = key % 8;
    check(keys.includes(id) && (wire === 0 || wire === 2));
    const length = integer(),
      values = fields.get(id) || [];
    check(!values.length || repeat.includes(id));
    check(values.length < 64);
    if (wire === 0) values.push(length);
    else {
      check(length <= bytes.length - i);
      values.push(bytes.subarray(i, i + length));
      i += length;
    }
    fields.set(id, values);
  }
  return fields;
}
function one(f: Fields, k: number) {
  const a = f.get(k);
  check(a?.length === 1);
  return a[0];
}
function blob(x: unknown) {
  check(x instanceof Uint8Array);
  return x;
}
const dec = new TextDecoder("utf-8", { fatal: true });
function text(x: unknown) {
  const b = blob(x);
  check(b.length > 0 && b.length < 80);
  return dec.decode(b);
}
function io(v: unknown, name: string, width: number) {
  const f = parse(blob(v), [1, 2]);
  check(text(one(f, 1)) === name);
  const type = parse(blob(one(f, 2)), [1]),
    tensor = parse(blob(one(type, 1)), [1, 2]);
  check(one(tensor, 1) === 1);
  const dims = parse(blob(one(tensor, 2)), [1], [1])
    .get(1)
    ?.map((x) => one(parse(blob(x), [1]), 1));
  check(dims?.length === 2 && dims[0] === 1 && dims[1] === width);
}
export function inspect(bytes: Uint8Array, m: Meta) {
  validateMeta(m);
  check(bytes.length <= 160000);
  const model = parse(bytes, [1, 2, 3, 7, 8]);
  check(one(model, 1) === 8);
  const ops = parse(blob(one(model, 8)), [1, 2]);
  check(one(ops, 2) === 17 && (!ops.has(1) || blob(one(ops, 1)).length === 0));
  const graph = parse(blob(one(model, 7)), [1, 2, 5, 11, 12], [1, 5]);
  let width = m.order.length,
    source = "obs";
  const shapes: number[] = [];
  io(one(graph, 11), source, width);
  io(one(graph, 12), "action", 2);
  const params = new Map<string, number[]>(),
    seen = new Set(["obs"]);
  for (const item of graph.get(5) || []) {
    const t = parse(blob(item), [1, 2, 8, 9], [1]),
      name = text(one(t, 8)),
      dims = (t.get(1) || []).map((v) => {
        check(typeof v === "number" && v >= 1 && v <= 128);
        return v;
      });
    check(!seen.has(name) && dims.length <= 2 && one(t, 2) === 1);
    seen.add(name);
    const b = blob(one(t, 9));
    check(b.length === dims.reduce((a, v) => a * v, 1) * 4);
    const data = new Float32Array(b.slice().buffer);
    check(data.every((v) => Number.isFinite(v) && Math.abs(v) < 1e4));
    params.set(name, dims);
  }
  const nodes = graph.get(1) || [];
  check(nodes.length <= 24);
  for (const raw of nodes) {
    const node = parse(blob(raw), [1, 2, 3, 4], [1]),
      op = text(one(node, 4)),
      inputs = (node.get(1) || []).map(text),
      out = text(one(node, 2));
    check(!seen.has(out) && inputs[0] === source);
    const weights = inputs.slice(1).map((n) => {
      const d = params.get(n);
      check(d);
      return d;
    });
    if (op === "Gemm" || op === "MatMul") {
      check(
        weights.length === (op === "Gemm" ? 2 : 1) &&
          weights[0].length === 2 &&
          weights[0][0] === width,
      );
      width = weights[0][1];
      shapes.push(width);
      if (weights[1]) check(weights[1].length === 1 && weights[1][0] === width);
    } else if (op === "Tanh" || op === "Relu") check(!weights.length);
    else if (op === "Clip")
      check(weights.length === 2 && weights.every((a) => a.length === 0));
    else
      check(
        ["Add", "Mul", "Sub", "Div"].includes(op) &&
          weights.length === 1 &&
          weights[0].length <= 1 &&
          [undefined, 1, width].includes(weights[0][0]),
      );
    source = out;
    seen.add(out);
  }
  check(
    source === "action" &&
      width === 2 &&
      JSON.stringify(shapes) === JSON.stringify([...m.hidden, 2]),
  );
}
export function unpack(n: Network) {
  if (typeof n?.data !== "string" || n.data.length > 214000)
    throw Error("Network size limit exceeded");
  const bytes = Uint8Array.from(atob(n.data), (c) => c.charCodeAt(0));
  inspect(bytes, n.meta);
  return bytes;
}
export async function validatePair(bytes: Uint8Array, m: Meta) {
  inspect(bytes, m);
  const hash = new Uint8Array(
    await crypto.subtle.digest("SHA-256", bytes.slice()),
  );
  if (
    Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("") !==
    m.sha256
  )
    throw Error("The ONNX file and metadata do not match.");
  return {
    meta: m,
    data: btoa(Array.from(bytes, (c) => String.fromCharCode(c)).join("")),
  };
}
