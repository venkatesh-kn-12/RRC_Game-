import { chromium, firefox, webkit } from "playwright";
export const engine =
  process.env.APEX_BROWSER || process.env.CHROME_CHANNEL || "chrome";
export const softwareGL = process.env.LIBGL_ALWAYS_SOFTWARE === "1";
const virtualDisplay =
  softwareGL && process.platform === "linux" && !!process.env.DISPLAY;
export async function launch() {
  if (engine === "firefox")
    return firefox.launch({
      // Linux Firefox needs an X display to create a Mesa WebGL2 context.
      headless: !virtualDisplay,
      firefoxUserPrefs: {
        "webgl.disabled": false,
        "webgl.force-enabled": true,
      },
    });
  if (engine === "webkit") return webkit.launch();
  return chromium.launch({
    channel: engine,
    args: virtualDisplay
      ? ["--enable-gpu", "--use-angle=gl", "--enable-unsafe-swiftshader"]
      : ["--enable-unsafe-swiftshader"],
  });
}
