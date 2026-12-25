const types = new Map([
  ["html", "text/html; charset=utf-8"],
  ["webp", "image/webp"],
  ["js", "text/javascript; charset=utf-8"],
  ["css", "text/css; charset=utf-8"],
  ["svg", "image/svg+xml"],
]);

export function assetType(file: string) {
  // Vite preserves dotted module names. Only allow nonempty name segments
  // in the web root or the single generated assets directory.
  const match = /^(?:assets\/)?[\w-]+(?:\.[\w-]+)*\.([a-z0-9]+)$/.exec(file);
  return match ? types.get(match[1]) : undefined;
}
