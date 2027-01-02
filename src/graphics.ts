import sizes from "../assets/graphics-sizes.json";

// Give each visual system an independent, repeatable stream.
export function seeded(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const levels = ["Low", "Medium", "High", "Ultra"] as const;
export type Level = (typeof levels)[number];
export const choices = ["Auto", ...levels, "Custom"];
export const customDefaults = {
  resolution: 100,
  shadows: true,
  reflections: true,
  textures: "High",
  vegetation: true,
  particles: true,
  bloom: false,
  rays: false,
  haze: true,
};
type Options = typeof customDefaults & {
  quality: string;
  motionBlur: boolean;
  frameTarget: string;
};
export function level(v: string): Level {
  return levels.find((t) => t === v) ?? "Medium";
}
export function profile(cfg: Options, chosen: Level, phone = false) {
  const auto = cfg.quality === "Auto",
    custom = cfg.quality === "Custom";
  const tier = auto ? chosen : level(custom ? cfg.textures : cfg.quality);
  const ultra = tier === "Ultra",
    high = ultra || tier === "High";
  return {
    mode: cfg.quality,
    auto,
    custom,
    phone,
    tier,
    high,
    ultra,
    label: auto ? "Auto · " + tier : custom ? "Custom · " + tier : tier,
    shadows: custom ? cfg.shadows : high,
    reflections: custom ? cfg.reflections : high,
    vegetation: custom ? cfg.vegetation : tier !== "Low",
    particles: custom ? cfg.particles : true,
    haze: custom ? cfg.haze : high,
    rays: custom ? cfg.rays : ultra,
    bloom: custom ? cfg.bloom : ultra,
    motionBlur: cfg.motionBlur,
    limit: cfg.frameTarget,
    scale: custom
      ? Math.max(0.5, Math.min(2, cfg.resolution / 100))
      : tier === "Low"
        ? 0.64
        : tier === "Medium"
          ? 0.74
          : 1,
  };
}
export type Graphics = ReturnType<typeof profile>;
export const defaultGraphics = profile(
  {
    ...customDefaults,
    quality: "High",
    frameTarget: "Display",
    motionBlur: false,
  },
  "High",
);
export const PHONE_MIB = 160;
// Budget compressed assets after GPU upload plus MSAA, depth, post and
// shadow targets. Reserve space for driver instruments and the UI.
export function scaleLimit(
  p: Graphics,
  width: number,
  height: number,
  textureMiB: number,
  maxSize: number,
  smoke = false,
) {
  const pixels = Math.max(1, width * height);
  const reserved = textureMiB + (p.shadows ? 14 : 0) + 12;
  const bytesPerPixel = (p.high ? 36 : 8) + (p.bloom || p.rays ? 12 : smoke ? 8 : 0);
  return Math.min(
    maxSize / Math.max(1, width, height),
    p.phone
      ? Math.sqrt(
          (Math.max(1, PHONE_MIB - reserved) * 1048576) /
            (pixels * bytesPerPixel),
        )
      : Infinity,
  );
}
export function standFiles(tier: Level) {
  const key = tier.toLowerCase() as Lowercase<Level>;
  const files: (keyof typeof sizes)[] = [
    `spielberg-bay-${key}.glb`, `spielberg-fans-${key}.glb`,
    `circuit-kit-${key}.glb`,
  ];
  if (tier !== "Low") files.push("spielberg-fans-low.glb");
  return files;
}
export function gantryFile(tier: Level) {
  return `spielberg-gantry-${tier.toLowerCase() as Lowercase<Level>}.glb` as const;
}
export function filesFor(
  tier: Level,
  spielberg: boolean,
  useSurface: boolean,
  solo = false,
  onTrack = true,
  celebration = false,
) {
  const files: (keyof typeof sizes)[] = ["rb22-0.glb", "rb22-equipment.glb"];
  if (!solo) {
    if (tier !== "Low") files.push("rb22-1.glb");
    files.push("rb22-2.glb", "rb22-3.glb");
  }
  if (onTrack) files.push(...standFiles(tier), gantryFile(tier));
  if (onTrack && celebration) files.push(...celebrationFiles(tier));
  if (onTrack && spielberg) {
    if (tier !== "Low") files.push("spielberg-near.glb");
    files.push("spielberg-far.glb");
  }
  if (onTrack && useSurface)
    files.push(
      tier === "Low"
        ? "spielberg-clear-low.glb"
        : tier === "Medium"
          ? "spielberg-clear-medium.glb"
          : "spielberg-clear.glb",
      tier === "Ultra" ? "spielberg-sun-ultra.hdr" : "spielberg-sun.hdr",
    );
  return files;
}
export function celebrationFiles(tier: Level) {
  const key = tier.toLowerCase() as Lowercase<Level>;
  return [`celebration/driver-${key}.glb`, `celebration/podium-${key}.glb`] as const;
}
export function packBytes(files: ReturnType<typeof filesFor>) {
  return files.reduce((n, k) => n + sizes[k], 0);
}
export function chooseLevel(ms: number, phone: boolean) {
  if (!Number.isFinite(ms) || ms <= 0 || ms > 6) return "Low";
  if (ms > 2.1 || phone) return "Medium";
  return ms < 0.85 ? "Ultra" : "High";
}
export function progress(
  files: ReturnType<typeof filesFor>,
  element: HTMLElement | null,
  label: string,
) {
  const total = packBytes(files);
  let done = 0;
  const update = () => {
    if (!element) return;
    const bar = element.querySelector("progress");
    if (bar) {
      bar.max = total;
      bar.value = done;
    }
    const text = element.querySelector("span");
    if (text)
      text.textContent =
        label +
        " · " +
        Math.round((100 * done) / total) +
        "% · " +
        (total / 1e6).toFixed(2) +
        " MB of art";
  };
  update();
  return (file: keyof typeof sizes) => {
    done += sizes[file];
    update();
  };
}
export type Report = ReturnType<typeof progress>;
const assetUrls = {
  "spielberg-gantry-low.glb": new URL("../assets/spielberg-gantry-low.glb", import.meta.url).href,
  "spielberg-gantry-medium.glb": new URL("../assets/spielberg-gantry-medium.glb", import.meta.url).href,
  "spielberg-gantry-high.glb": new URL("../assets/spielberg-gantry-high.glb", import.meta.url).href,
  "spielberg-gantry-ultra.glb": new URL("../assets/spielberg-gantry-ultra.glb", import.meta.url).href,
  "celebration/driver-low.glb": new URL("../assets/celebration/driver-low.glb", import.meta.url).href,
  "celebration/podium-low.glb": new URL("../assets/celebration/podium-low.glb", import.meta.url).href,
  "celebration/driver-medium.glb": new URL("../assets/celebration/driver-medium.glb", import.meta.url).href,
  "celebration/podium-medium.glb": new URL("../assets/celebration/podium-medium.glb", import.meta.url).href,
  "celebration/driver-high.glb": new URL("../assets/celebration/driver-high.glb", import.meta.url).href,
  "celebration/podium-high.glb": new URL("../assets/celebration/podium-high.glb", import.meta.url).href,
  "celebration/driver-ultra.glb": new URL("../assets/celebration/driver-ultra.glb", import.meta.url).href,
  "celebration/podium-ultra.glb": new URL("../assets/celebration/podium-ultra.glb", import.meta.url).href,
  "circuit-kit-low.glb": new URL("../assets/circuit-kit-low.glb", import.meta.url).href,
  "circuit-kit-medium.glb": new URL("../assets/circuit-kit-medium.glb", import.meta.url).href,
  "circuit-kit-high.glb": new URL("../assets/circuit-kit-high.glb", import.meta.url).href,
  "circuit-kit-ultra.glb": new URL("../assets/circuit-kit-ultra.glb", import.meta.url).href,
  "spielberg-fans-low.glb": new URL("../assets/spielberg-fans-low.glb", import.meta.url).href,
  "spielberg-bay-low.glb": new URL("../assets/spielberg-bay-low.glb", import.meta.url).href,
  "spielberg-fans-medium.glb": new URL("../assets/spielberg-fans-medium.glb", import.meta.url).href,
  "spielberg-bay-medium.glb": new URL("../assets/spielberg-bay-medium.glb", import.meta.url).href,
  "spielberg-fans-high.glb": new URL("../assets/spielberg-fans-high.glb", import.meta.url).href,
  "spielberg-bay-high.glb": new URL("../assets/spielberg-bay-high.glb", import.meta.url).href,
  "spielberg-fans-ultra.glb": new URL("../assets/spielberg-fans-ultra.glb", import.meta.url).href,
  "spielberg-bay-ultra.glb": new URL("../assets/spielberg-bay-ultra.glb", import.meta.url).href,
  "rb22-0.glb": new URL("../assets/rb22-0.glb", import.meta.url).href,
  "rb22-1.glb": new URL("../assets/rb22-1.glb", import.meta.url).href,
  "rb22-2.glb": new URL("../assets/rb22-2.glb", import.meta.url).href,
  "rb22-3.glb": new URL("../assets/rb22-3.glb", import.meta.url).href,
  "rb22-equipment.glb": new URL("../assets/rb22-equipment.glb", import.meta.url)
    .href,
  "spielberg-near.glb": new URL("../assets/spielberg-near.glb", import.meta.url)
    .href,
  "spielberg-far.glb": new URL("../assets/spielberg-far.glb", import.meta.url)
    .href,
  "spielberg-clear.glb": new URL(
    "../assets/spielberg-clear.glb",
    import.meta.url,
  ).href,
  "spielberg-clear-low.glb": new URL(
    "../assets/spielberg-clear-low.glb",
    import.meta.url,
  ).href,
  "spielberg-clear-medium.glb": new URL(
    "../assets/spielberg-clear-medium.glb",
    import.meta.url,
  ).href,
  "spielberg-sun.hdr": new URL("../assets/spielberg-sun.hdr", import.meta.url)
    .href,
  "spielberg-sun-ultra.hdr": new URL(
    "../assets/spielberg-sun-ultra.hdr",
    import.meta.url,
  ).href,
};
// Keep a single copy until the first consumer, even on a no-cache dev server.
// These GLBs are self-contained. The normal loader can retry failed downloads.
const warming = new Map<keyof typeof sizes, Promise<Blob | undefined>>();
export function warmArt(files: ReturnType<typeof filesFor>) {
  for (const file of files) {
    if (warming.has(file)) continue;
    warming.set(file, fetch(assetUrls[file], { priority: "low" })
      .then((res) => res.ok ? res.blob() : undefined)
      .catch(() => undefined));
  }
}

export async function loadArt<T>(
  loader: { loadAsync: (url: string) => Promise<T> },
  file: keyof typeof sizes,
  report?: Report,
) {
  const url = assetUrls[file];
  if (!url) throw new Error("Missing game asset " + file);
  const blob = await warming.get(file);
  warming.delete(file);
  const temp = blob && URL.createObjectURL(blob);
  try {
    const data = await loader.loadAsync(temp || url);
    report?.(file);
    return data;
  } finally {
    if (temp) URL.revokeObjectURL(temp);
  }
}
