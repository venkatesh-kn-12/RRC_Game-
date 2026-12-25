import { chromium, type Page } from "playwright";
import { resolve } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const path = resolve("artifacts/extension"),
  channel = process.env.CHROME_CHANNEL || "chromium";
const ctx = await chromium.launchPersistentContext("", {
  channel,
  headless: true,
  args: [
    "--enable-unsafe-extension-debugging",
    "--disable-extensions-except=" + path,
    "--load-extension=" + path,
  ],
});
const errors: string[] = [];
ctx.on("page", (p) => {
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
});
const p = ctx.pages()[0],
  base = process.env.APEX_URL || "http://127.0.0.1:4173";
const files = ["onnx", "json"].map((ext) =>
  resolve("public/models/multi." + ext),
);
const observations = JSON.parse(readFileSync("artifacts/parity.json", "utf8"));
try {
  const target = await ctx.newCDPSession(p),
    browser = ctx.browser()!;
  const cdp = browser ? await browser.newBrowserCDPSession() : target;
  console.log((await cdp.send("Browser.getVersion")).product);
  let id = "";
  if (!id) {
    const list = await cdp.send("Extensions.getExtensions");
    id = list.extensions.find((e) => e.name.includes("ApexLab"))?.id || "";
    if (!id) id = (await cdp.send("Extensions.loadUnpacked", { path })).id;
  }
  if (
    !ctx
      .serviceWorkers()
      .some((w) => w.url() === "chrome-extension://" + id + "/background.js")
  )
    await ctx.waitForEvent("serviceworker", {
      predicate: (w) =>
        w.url() === "chrome-extension://" + id + "/background.js",
      timeout: 12000,
    });
  async function open(page: string, limit: number) {
    await p.goto(base + "/" + page + ".html");
    await p.waitForSelector("[data-apex-adapter]", { state: "attached" });
    await p.bringToFront();
    const { targetInfos } = await cdp.send("Target.getTargets", {
      filter: [{ type: "tab" }, { exclude: true }],
    });
    const targetInfo =
      targetInfos.find((t) => t.url === p.url()) ?? targetInfos[0];
    console.log(id, targetInfo.targetId);
    const popup = ctx.waitForEvent("page", { timeout: 12000 });
    popup.catch(() => {});
    await cdp.send("Extensions.triggerAction", {
      id,
      targetId: targetInfo.targetId,
    });
    const panel = await popup;
    await panel.waitForSelector("#files");
    assert.equal(await panel.innerText("#site"), new URL(base).origin);
    await panel.setInputFiles("#files", files);
    await panel.fill("#seconds", String(limit));
    await panel.click("#start");
    assert.match(await panel.innerText("#status"), /permission/);
    await panel.check("#ok");
    await panel.click("#start");
    await panel.waitForSelector("#review[open]");
    assert.equal(await p.locator("#apex-active").count(), 0);
    await panel.click("#confirm");
    await panel.waitForFunction(
      () =>
        document.querySelector("#status")?.textContent !==
        "Loading the local actor…",
    );
    console.log(page, await panel.innerText("#status"));
    await p.waitForSelector("#apex-active", { timeout: 12000 });
    await p.waitForFunction(
      () => Number(document.querySelector("#keys")?.textContent) > 0,
    );
    return panel;
  }
  async function stopped(panel: Page) {
    await p.waitForSelector("#apex-active", {
      state: "detached",
      timeout: 8000,
    });
    await p.waitForFunction(
      () =>
        document.querySelector<HTMLElement>("#adapter")?.dataset.pressed ===
        "0",
    );
    console.log(await panel.innerText("#status"), await p.innerText("#state"));
    await panel.close();
  }
  const a = await open("mock", 60);
  await p.bringToFront();
  await p.keyboard.press("Escape");
  await stopped(a);
  const b = await open("mock", 2);
  await stopped(b);
  const c = await open("adapter", 110);
  const rows = await c.evaluate(
    async (data) => {
      const w = new Worker("driver.js", { type: "module" });
      await new Promise((resolve, reject) => {
        w.onmessage = (e) =>
          e.data.error ? reject(Error(e.data.error)) : resolve(e.data);
        w.postMessage({ net: data.net });
      });
      const rows = await new Promise((resolve, reject) => {
        w.onmessage = (e) =>
          e.data.error ? reject(Error(e.data.error)) : resolve(e.data.rows);
        w.postMessage({ batch: data.x });
      });
      w.terminate();
      return rows as number[][];
    },
    {
      x: observations.x,
      net: {
        meta: JSON.parse(readFileSync(files[1], "utf8")),
        data: readFileSync(files[0], "base64"),
      },
    },
  );
  const diff = Math.max(
    ...rows.map((v: number[], i: number) =>
      Math.max(...v.map((x, j) => Math.abs(x - observations.y[i][j]))),
    ),
  );
  assert.equal(rows.length, 1000);
  assert.ok(diff < 1e-5);
  await p.bringToFront();
  await p.screenshot({ path: "artifacts/extension-" + channel + ".png" });
  await p.waitForSelector("#apex-active", {
    state: "detached",
    timeout: 115000,
  });
  assert.equal(await p.innerText("#state"), "Lap complete");
  const time = Number(await p.getAttribute("#adapter", "data-time"));
  assert.ok(Math.abs(time - observations.time) <= 1 / 120);
  await stopped(c);
  assert.deepEqual(errors, []);
  const report = {
    channel,
    count: rows.length,
    diff,
    time,
    keys: await p.innerText("#keys"),
  };
  console.log(report);
  writeFileSync(
    "docs/measurements/extension-" + channel + ".json",
    JSON.stringify(report, null, 2),
  );
} finally {
  await ctx.close();
}
