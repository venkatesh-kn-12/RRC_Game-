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
  if (engine === "chromium" && virtualDisplay) {
    // Mesa is faster on the Linux runner, but Chromium can start without
    // a working GL context. Test the context before opening the game.
    const browser = await chromium.launch({
      channel: engine,
      args: ["--enable-gpu", "--use-angle=gl", "--ignore-gpu-blocklist"],
    });
    const probe = await browser.newPage();
    const usable = await probe.evaluate(() =>
      Boolean(document.createElement("canvas").getContext("webgl2")),
    );
    await probe.close();
    if (usable) return browser;
    await browser.close();
    console.warn("Mesa WebGL2 unavailable, using Chromium SwiftShader.");
  }
  return chromium.launch({
    channel: engine,
    args: ["--enable-unsafe-swiftshader"],
  });
}
