// Offline HyperFrames project. Media is embedded in the generated local bundle
// so a frame can be sought without fetching models or running the game server.
import { buildSync } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
const [film, layout, size, at] = process.argv.slice(2);
if (!["loading", "grid"].includes(film) || !["wide", "phone"].includes(layout))
  throw Error("Use loading|grid wide|phone [short edge] [review time]");
const edge = Number(size ?? 540);
const long = Math.round((edge * 8) / 9) * 2;
const [w, h] = layout === "phone" ? [edge, long] : [long, edge];
const seconds = at === undefined ? (film === "loading" ? 8 : 12) : 1 / 24;
const path = resolve(
  "artifacts/video-engine",
  film + "-" + layout + (at === undefined ? "" : "-test"),
);
mkdirSync(path + "/assets", { recursive: true });
buildSync({
  entryPoints: ["tools/films/stage.js"],
  format: "iife",
  bundle: true,
  target: "chrome130",
  minify: true,
  define: {
    GRID: JSON.stringify(film === "grid"),
    REVIEW: String(at === undefined ? -1 : Number(at)),
  },
  loader: { ".glb": "binary" },
  outfile: path + "/assets/stage.js",
});
writeFileSync(
  path + "/index.html",
  `<!doctype html>
<html><head><meta charset="utf-8"><title>Before the start</title>
<style>html,body{margin:0;background:#03050c}#root{position:relative;width:${w}px;height:${h}px;overflow:hidden}canvas{display:block}</style>
</head><body>
<div id="root" data-composition-id="main" data-width="${w}" data-height="${h}" data-duration="${seconds}" data-start="0" data-fps="24">
<canvas id="stage" width="${w}" height="${h}" class="clip" data-track-index="0" data-start="0" data-duration="${seconds}"></canvas>
</div><script>
window.__timelines={};
window.__timelines["main"]={
  pause(){return this},
  seek(t){window.paintFrame?.(t);return this},
  duration(){return ${seconds}},
  totalDuration(){return ${seconds}}
};
</script><script src="assets/stage.js"></script></body></html>`,
);
