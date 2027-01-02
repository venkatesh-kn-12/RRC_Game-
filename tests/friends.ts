import { launch, softwareGL } from "./engine";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await launch();
const base = process.env.APEX_URL || "http://localhost:5173";
mkdirSync("artifacts", { recursive: true });
const player = await browser.newPage({
  viewport: { width: 1350, height: 815 },
});
const guest = await browser.newPage({ viewport: { width: 1040, height: 720 } });
const errors: string[] = [];
for (const page of [player, guest]) {
  page.setDefaultTimeout(90000);
  // Two software-rendered clients share the same runner. Use the game's
  // low graphics preset while keeping both cameras and WebGL active.
  if (softwareGL)
    await page.addInitScript(() => {
      localStorage.apexSettings ??= JSON.stringify({ quality: "Low" });
    });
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
  assert.match(code, /^[A-F0-9]{6}$/);
  await player.click("#copyCode");
  await player.waitForFunction(
    (value) =>
      document.getElementById("feedback")?.textContent?.includes(value),
    code,
  );
  await player.click("#invite");
  const invite = base + "/?room=" + code;
  await player.waitForFunction(
    (link) => document.getElementById("feedback")?.textContent?.includes(link),
    invite,
  );
  // A friend with only the code can join from the homepage and leave
  // without reserving a disconnected seat.
  await guest.goto(base);
  await guest.click('[data-go="mode2"]');
  await guest.click('[data-go="launch"]');
  await guest.fill("#driver", "Sky");
  await guest.fill("#code", code.toLowerCase());
  await guest.press("#code", "Enter");
  await guest.locator(".roomCode").waitFor();
  await player.locator(".roster").getByText("Sky", { exact: true }).waitFor();
  await guest.locator('.brief [data-go="close"]').click();
  await player.waitForFunction(
    () => document.querySelectorAll(".roster .row").length === 1,
  );
  assert.equal(await player.inputValue("#bots"), "7");
  await guest.goto(invite);
  await guest.click(".opening [data-go=Race]");
  assert.equal(await guest.inputValue("#code"), code);
  await guest.fill("#driver", "Sky");
  await guest.click("#join");
  await player.waitForSelector(".roster .row:nth-of-type(3)");
  for (const page of [player, guest]) {
    assert.equal(await page.locator("#bots option").count(), 7);
    assert.equal(await page.inputValue("#bots"), "6");
  }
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
  await player.selectOption("#collisions", "Jolt (experimental)");
  await guest.waitForFunction(
    () =>
      document.querySelector<HTMLSelectElement>("#collisions")
        ?.selectedIndex === 1,
  );
  assert.ok(await guest.locator("#collisions").isDisabled());
  await guest.click("#ready");
  await player.click("#ready");
  await player.waitForSelector("#start:enabled");
  await player.screenshot({ path: "artifacts/room.png" });
  await player.click("#start");
  await Promise.all([player, guest].map(p => p.waitForSelector("button.skip")));
  await guest.click("button.skip");
  assert.equal(await player.locator("button.skip").count(), 1);
  assert.equal(await guest.locator(".lights i.on").count(), 0);
  await Promise.all([
    ...[player, guest].map((page) =>
      page.waitForSelector(".lights i", {
        timeout: softwareGL ? 90000 : 45000,
      }),
    ),
  ]);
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
  await player.keyboard.press("Escape");
  await player.click(".liveGraphics summary");
  await player.selectOption("#raceGraphics", "Low");
  await player.selectOption("#raceTarget", "60");
  await player.click("#resume");
  await player.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await player.locator(".skip").count(), 0);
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
