import { choices, customDefaults } from "./graphics";
import { defaults, type Setup } from "../sim/physics";
import { botCount, raceCapacity } from "../shared/grid";
import { botLevel } from "../shared/bots";
import { tracks, realStart, validate, type Layout } from "../sim/tracks";
export const teams = [
  ["Veloce Ember", "#f11e19", "#ffffff"],
  ["Ion Current", "#1269fa", "#a9e4ff"],
  ["Rayline", "#ffc21c", "#141621"],
  ["Mint Vector", "#14cca4", "#101721"],
  ["Pulse Orchid", "#8845ff", "#ff97cb"],
  ["Silver Vale", "#dae2ef", "#ef3319"],
];
export const names = [
  "You",
  "M. Neri",
  "J. Kade",
  "A. Solis",
  "Y. Ren",
  "F. Voss",
  "H. Deon",
  "K. Seda",
  "I. Frost",
  "Z. Bell",
  "E. Lin",
  "B. Loft",
  "T. Kohl",
  "U. Gray",
  "R. Uri",
  "W. Vara",
  "V. Daro",
  "P. Yun",
  "C. Aldo",
  "O. West",
];
export const modes = ["Quick Race", "Time Trial", "Multiplayer"];
const initial = {
  driver: "Guest Driver",
  camera: 1,
  team: 0,
  color: "",
  track: realStart,
  laps: 3,
  bots: raceCapacity - 1,
  jolt: false,
  difficulty: "Normal",
  weather: "Clear",
  quality: "Auto",
  ...customDefaults,
  frameTarget: "Display",
  meter: true,
  motionBlur: false,
  graphicsVersion: 1,
  volume: 42,
  music: 38,
  effects: 75,
  engine: 85,
  crowd: 80,
  quiet: false,
  density: 100,
  flashes: false,
  ceremony: true,
  burnout: false,
  mute: false,
  lowMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  contrast: false,
  captions: true,
  intro: true,
  line: true,
  height: 42,
  chaseDistance: 6.8,
  chaseHeight: 2.4,
  chaseFov: 50,
  chaseShake: 35,
  eye: 0,
  fov: 100,
  stable: false,
  setup: structuredClone(defaults),
  keys: {
    gas: "KeyW",
    brake: "KeyS",
    left: "KeyA",
    right: "KeyD",
    view: "KeyC",
    reset: "KeyR",
    pause: "Escape",
    lab: "KeyL",
    debug: "F3",
    tear: "KeyT",
  },
};
export type Settings = typeof initial;
export let config = structuredClone(initial);
export const builtins = tracks.length;
try {
  const saved = JSON.parse(localStorage.apexSettings || "{}");
  Object.assign(config, saved);
  if (
    !choices.includes(config.quality) ||
    (!saved.graphicsVersion && saved.auto === true)
  )
    config.quality = "Auto";
  delete (config as { auto?: boolean }).auto;
  // Settings saved by an older version may lack newer setup options.
  config.setup = { ...structuredClone(initial.setup), ...config.setup };
  for (const data of JSON.parse(localStorage.apexTracks || "[]"))
    tracks.push(validate(data).data);
  if (location.hash.startsWith("#circuit=")) {
    const data = validate(
      JSON.parse(decodeURIComponent(location.hash.slice(9))),
    ).data;
    config.track = tracks.push(data) - 1;
    history.replaceState(null, "", location.pathname);
  }
} catch {
  config = structuredClone(initial);
}
if (!tracks[config.track]) config.track = realStart;
config.bots = botCount(config.bots);
config.difficulty = botLevel(config.difficulty);
export const save = () => {
  try {
    localStorage.apexSettings = JSON.stringify(config);
    localStorage.apexTracks = JSON.stringify(tracks.slice(builtins));
  } catch {}
};
export function restore() {
  Object.assign(config, structuredClone(initial));
  save();
}
export function course(index = config.track, weather = config.weather): Layout {
  return { ...tracks[index], surface: weather === "Rain" ? "wet" : "tarmac" };
}
export const formatTime = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + (seconds % 60).toFixed(3).padStart(6, "0");
export const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
export function download(
  name: string,
  contents: string,
  type = "application/json",
) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contents], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
