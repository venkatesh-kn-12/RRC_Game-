import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const base = process.env.APEX_URL || "http://localhost:5173";
mkdirSync("artifacts", { recursive: true });
const player = await browser.newPage({
  viewport: { width: 1350, height: 815 },
});
const guest = await browser.newPage({ viewport: { width: 1040, height: 720 } });
const errors: string[] = [];
for (const page of [player, guest]) {
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
}
try {
  await player.goto(base);
  await player.locator("[data-go=mode2]").click();
  await player.locator("[data-go=launch]").click();
  await player.fill("#driver", "River");
  await player.click("#host");
  const code = await player.locator(".roomCode").innerText();
  await guest.goto(base + "/?room=" + code);
  assert.equal(await guest.inputValue("#code"), code);
  await guest.fill("#driver", "Sky");
  await guest.click("#join");
  await player.waitForSelector(".roster .row:nth-of-type(3)");
  await player.click("#change");
  await player.screenshot({ path: "artifacts/picker.png" });
  assert.equal(await player.locator("[data-track]").count(), 26);
  await player.locator('[data-track="20"]').click();
  await guest.getByText("Spa", { exact: true }).waitFor();
  await player.click("#change");
  await player.locator("[data-type=Oval]").click();
  await player.locator('[data-track="10"]').click();
  await guest.getByText("Medium Oval").waitFor();
  await player.selectOption("#laps", "1");
  await guest
    .locator("#laps option:checked")
    .getByText("1", { exact: true })
    .waitFor({ state: "attached", timeout: 2100 })
    .catch(() => {});
  await guest.waitForFunction(
    () => document.querySelector<HTMLSelectElement>("#laps")?.value === "1",
  );
  await player.selectOption("#bots", "4");
  await guest.waitForFunction(
    () => document.querySelector<HTMLSelectElement>("#bots")?.value === "4",
  );
  assert.ok(await guest.locator("#bots").isDisabled());
  await guest.click("#ready");
  await player.click("#ready");
  await player.waitForSelector("#start:enabled");
  await player.screenshot({ path: "artifacts/room.png" });
  await player.click("#start");
  await Promise.all(
    [player, guest].map((page) =>
      page.waitForSelector(".lights i", { timeout: 45000 }),
    ),
  );
  await Promise.all([player.keyboard.down("w"), guest.keyboard.down("w")]);
  await Promise.all(
    [player, guest].map((page) =>
      page.waitForFunction(
        () => Number(document.querySelector(".speed")?.textContent) > 80,
      ),
    ),
  );
  await player.screenshot({ path: "artifacts/friends.png" });
  assert.ok(+(await player.locator(".speed").innerText()) > 0);
  assert.ok(+(await guest.locator(".speed").innerText()) > 0);
  assert.deepEqual(errors, []);
  console.log("Two-browser invitation, host rules and race passed", code);
} catch (e) {
  console.log(errors);
  await player.screenshot({ path: "artifacts/player-fail.png" });
  await guest.screenshot({ path: "artifacts/guest-fail.png" });
  throw e;
} finally {
  await browser.close();
}
