import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.CIRCUIT_URL || "http://127.0.0.1:4174/games/circuit-rush/";
const browser = await chromium.launch({ channel: "chrome" }),
  errors = [];
try {
  const p = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(12000);
  // Instrument only the test response. Production never exposes a scene handle.
  await p.route("**/circuit-rush/game.js?*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace("scene=this;", "scene=this;window.s=this;"),
    });
  });
  const load = async () => {
    await p.goto(base);
    await p.waitForFunction(() => window.s?.director?.refreshInput);
  };
  await load();
  await p.waitForSelector("#rotate-device");
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [1024, 768],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(220);
    const box = await p.locator("canvas").boundingBox();
    assert.ok(Math.abs(box.width / 2 + box.x - width / 2) < 2);
    assert.ok(box.height <= height + 1);
  }
  await p.tap("#start");
  await p.tap("#settings");
  await p.tap("#close-settings");
  await p.tap("#pause");
  const c = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) => c.send("Input.dispatchTouchEvent", { type, touchPoints });
  const point = async (sel, id) => {
    const r = await p.locator(sel).boundingBox();
    assert.ok(r.width >= 44 && r.height >= 44);
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
  };
  const gas = await point("#touch-throttle", 1),
    left = await point("#touch-left", 2),
    right = await point("#touch-right", 2);
  await touch("touchStart", gas);
  await p.waitForFunction(() => s.state === "racing" && s.player.speed > 10);
  await touch("touchStart", gas, left);
  await p.waitForFunction(() => s.touch.gas && s.touch.left);
  await touch("touchMove", gas, right);
  await p.waitForFunction(() => s.touch.gas && s.touch.right && !s.touch.left);
  await touch("touchMove", gas, { id: 2, x: 420, y: 160 });
  await p.waitForFunction(() => s.touch.gas && !s.touch.right);
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.ok(await p.evaluate(() => s.state === "paused" && !Object.values(s.touch).some(Boolean)));
  await touch("touchCancel");
  await p.tap("#pause");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForFunction(() => s.state === "paused");
  await p.setViewportSize({ width: 844, height: 390 });
  const save = () =>
    p.evaluate(() =>
      Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith("circuit_rush_a9"))),
    );
  const original = await save();
  assert.equal(original.circuit_rush_a9_active, "1");
  for (const mode of ["trial", "practice", "quick", "custom"]) {
    await load();
    await p.selectOption("#event", mode);
    await p.selectOption("#circuit", "5");
    if (mode === "custom") {
      await p.selectOption("#laps", "7");
      await p.selectOption("#hazards", "off");
    }
    await p.tap("#start");
    await p.waitForFunction(() => s.state === "countdown");
    const solo = ["practice", "trial"].includes(mode);
    assert.deepEqual(
      await p.evaluate(() => [s.trackIndex, s.cars.length, s.raceLaps, s.hazards.length > 0]),
      [5, solo ? 1 : 4, mode === "trial" ? 1 : mode === "custom" ? 7 : 3, mode === "quick"],
    );
    await p.evaluate(() => {
      s.state = "racing";
      s.raceTime = 25;
      s.player.lap = s.raceLaps;
      s.director.samples = [
        [0, 10, 10, 0],
        [0.05, 12, 10, 0],
      ];
      s.checkFinish();
    });
    await p.waitForSelector("#again");
    await p.tap("#again");
    await p.waitForFunction(() => s.state === "countdown");
    if (mode === "trial") assert.ok(await p.evaluate(() => !!s.director.ghost));
    assert.deepEqual(await save(), original);
  }
  await load();
  await p.tap("#continue-game");
  await p.waitForFunction(() => s.state === "countdown" && s.raceLaps === 5);
  await p.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await p.goto(base + "app.html");
  const app = p.frameLocator("#app-game");
  await app.locator("#continue-game").tap();
  await app.locator("#touch-throttle").waitFor();
  assert.ok(await p.locator(".app-bar").isHidden());
  await p.setViewportSize({ width: 390, height: 844 });
  await app.locator("#rotate-device").waitFor();
  await p.setViewportSize({ width: 844, height: 390 });
  await app.locator('#pause[aria-label="Resume"]').waitFor();
  const desktop = await browser.newPage({ viewport: { width: 1406, height: 1660 } });
  desktop.on("pageerror", (e) => errors.push(e.message));
  await desktop.goto(base);
  await desktop.selectOption("#event", "quick");
  await desktop.selectOption("#circuit", "5");
  await desktop.click("#start");
  await desktop.click("#pause");
  async function checkHud() {
    await desktop.waitForTimeout(250);
    const field = await desktop.locator("canvas").boundingBox();
    const unit = field.width / 960;
    let edge = field.x + 790 * unit;
    for (const id of ["settings", "pause", "fullscreen"]) {
      const button = await desktop.locator("#" + id).boundingBox();
      assert.ok(button.x >= edge - 1, id + " overlaps the label or another control");
      assert.ok(Math.abs(button.y + button.height / 2 - (field.y + 34 * unit)) < 2, id + " outside HUD");
      edge = button.x + button.width;
    }
    assert.ok(edge <= field.x + field.width);
  }
  await checkHud();
  await desktop.click("#fullscreen");
  await desktop.waitForFunction(() => document.fullscreenElement);
  await checkHud();
  await desktop.click("#fullscreen");
  await desktop.waitForFunction(() => !document.fullscreenElement);
  for (const [width, height] of [[1920, 900], [1366, 820], [960, 600]]) {
    await desktop.setViewportSize({ width, height });
    await checkHud();
  }
  await desktop.click("#settings");
  await desktop.click("#close-settings");
  await desktop.click("#pause");
  await desktop.locator('#pause[aria-label="Pause"]').waitFor();
  assert.deepEqual(errors, []);
  console.log("Circuit Rush desktop HUD, mobile, interruption, ghost, mode and save checks passed");
} finally {
  await browser.close();
}
