import { icon } from "./icons";

// Keep menus, the WebGL canvas, HUD and dialogs inside the same fullscreen
// element, even when a race replaces the entire contents of #app.
const root = document.documentElement as HTMLElement & {
  webkitRequestFullscreen?: () => void;
};
const doc = document as Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};
const active = () => !!(doc.fullscreenElement || doc.webkitFullscreenElement);

function appearance() {
  return active()
    ? { title: "Exit fullscreen", image: icon("shrink") }
    : { title: "Enter fullscreen", image: icon("full") };
}
export function fullscreenButton(css = "") {
  const { title, image } = appearance();
  return `<button data-go="fullscreen" class="${css}" title="${title}" aria-label="${title}">${image}</button>`;
}
function sync() {
  const { title, image } = appearance();
  for (const button of document.querySelectorAll<HTMLButtonElement>(
    '[data-go="fullscreen"]',
  )) {
    button.title = title;
    button.setAttribute("aria-label", title);
    button.innerHTML = image;
  }
}
document.addEventListener("fullscreenchange", sync);
document.addEventListener("webkitfullscreenchange", sync);

export async function toggleFullscreen(notice: (text: string) => void) {
  try {
    if (active()) {
      if (doc.exitFullscreen) await doc.exitFullscreen();
      else doc.webkitExitFullscreen?.();
    } else if (root.requestFullscreen) {
      await root.requestFullscreen({ navigationUI: "hide" });
    } else if (root.webkitRequestFullscreen) {
      root.webkitRequestFullscreen();
    } else {
      notice(
        "Fullscreen unavailable here. Try Add to Home Screen and open ApexLab as an app.",
      );
    }
  } catch {
    notice("Fullscreen blocked. Open ApexLab directly and allow fullscreen.");
  }
}
