import { chromium, firefox, webkit } from "playwright";
export const engine =
  process.env.APEX_BROWSER || process.env.CHROME_CHANNEL || "chrome";
export async function launch() {
  if (engine === "firefox")
    return firefox.launch({
      firefoxUserPrefs: {
        "webgl.disabled": false,
        "webgl.force-enabled": true,
      },
    });
  if (engine === "webkit") return webkit.launch();
  return chromium.launch({
    channel: engine,
    args: ["--enable-unsafe-swiftshader"],
  });
}
