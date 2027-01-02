import type { WebGLRenderer, Scene } from "three";
import { textureBudget } from "./budget";
import { config } from "./state";
export type Sample = {
  ms: number;
  draws: number;
  tris: number;
  maps: number;
  scale: number;
};
export function recorder(
  renderer: WebGLRenderer,
  scene: Scene,
  room: Scene,
  quality = config.quality,
) {
  const samples: Record<string, Sample[]> = {},
    events: { name: string; at: number }[] = [];
  const query = new URLSearchParams(location.search),
    enabled = query.has("measure") || query.has("benchmark");
  const gl = renderer.getContext();
  const debug = enabled ? gl.getExtension("WEBGL_debug_renderer_info") : null;
  const start = performance.now();
  let last = 0;
  const event = (name: string) => {
    if (enabled && events.length < 1000)
      events.push({ name, at: performance.now() - start });
  };
  if (enabled)
    Object.assign(window, {
      apexCapture: {
        samples,
        events,
        quality,
        gpu: gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      },
    });
  function frame(name: string, now: number, scale: number) {
    if (!enabled) return;
    samples[name] ??= [];
    const row = samples[name],
      info = renderer.info.render;
    if (last && row.length < 30000)
      row.push({
        ms: now - last,
        scale,
        draws: info.calls,
        tris: info.triangles,
        maps: row.at(-1)?.maps ?? Number(textureBudget(scene, room)),
      });
    last = now;
  }
  return { frame, event };
}
