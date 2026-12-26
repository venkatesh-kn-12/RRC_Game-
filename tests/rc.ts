import { launch } from "./engine";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
mkdirSync("artifacts", { recursive: true });
const browser = await launch();
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors: string[] = [];
p.on("pageerror", (e) => errors.push(e.message));
try {
  await p.goto(process.env.APEX_URL || "http://localhost:5173");
  await p.click("[data-go=Academy]");
  await p.click("[data-ed=Training]");
  await p.selectOption("#target", "Real RC car");
  await p.click("#assembly");
  await p.waitForTimeout(600);
  await p.screenshot({ path: "artifacts/rc.png" });
  await p.click("#fit");
  assert.match(await p.innerText("#fitResult"), /21 trials/);
  await p.fill("#floor", "1");
  await p.evaluate(() => (window.print = () => {}));
  await p.click("#plan");
  console.log(
    await p.innerText("#printReport"),
    await p.inputValue("#floor"),
    await p.locator("#sheets article").count(),
  );
  assert.ok((await p.locator("#sheets article").count()) > 1);
  await p.emulateMedia({ media: "print" });
  assert.equal(await p.locator("#sheets article:visible svg").count(), 12);
  assert.ok(
    await p
      .locator("#sheets svg")
      .evaluateAll((nodes) =>
        nodes.every((n) => n.getBoundingClientRect().width > 0),
      ),
  );
  if (browser.browserType().name() === "chromium") {
    const data = await p.pdf({
      path: "artifacts/layout.pdf",
      preferCSSPageSize: true,
    });
    assert.ok(data.length > 1000);
  }
  await p.emulateMedia({ media: "screen" });
  await p.evaluate(() => dispatchEvent(new Event("afterprint")));
  const event = p.waitForEvent("download");
  await p.click("#cad");
  assert.equal((await event).suggestedFilename(), "apex.scad");
  assert.deepEqual(errors, []);
  console.log(
    "RC route, 3D viewer, tuning, print tiles and SCAD export passed",
  );
} finally {
  console.log(errors);
  await browser.close();
}
