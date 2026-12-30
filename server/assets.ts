const types = new Map([
  ["mjs", "text/javascript; charset=utf-8"],
  ["wasm", "application/wasm"],
  ["onnx", "application/octet-stream"],
  ["json", "application/json"],
  ["webmanifest", "application/manifest+json"],
  ["html", "text/html; charset=utf-8"],
  ["webp", "image/webp"],
  ["js", "text/javascript; charset=utf-8"],
  ["css", "text/css; charset=utf-8"],
  ["svg", "image/svg+xml"],
]);

export function assetType(file: string) {
  if (file === "models/rb22.bin") return "application/octet-stream";
  // Vite preserves dotted module names. Only allow nonempty name segments
  // in the web root or the single generated assets directory.
  const match =
    /^(?:(?:assets|models)\/)?[\w-]+(?:\.[\w-]+)*\.([a-z0-9]+)$/.exec(file);
  return match ? types.get(match[1]) : undefined;
}

export function acceptsGzip(header = "") {
  const encodings = header
    .toLowerCase()
    .split(",")
    .map((s) => s.trim().split(/\s*;\s*/));
  const match =
    encodings.find((e) => e[0] === "gzip") ??
    encodings.find((e) => e[0] === "*");
  if (!match) return false;
  const q = match.find((s) => s.startsWith("q="));
  return q === undefined || (Number(q.slice(2)) > 0 && Number(q.slice(2)) <= 1);
}
