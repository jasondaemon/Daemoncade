import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.JUNGLE_URL || "http://127.0.0.1:4174/games/jungle-jumper/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6500);
  await page.goto(base);
  await page.locator("#actions button").first().tap();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("#rotate").waitFor({ state: "visible" });
    await page.setViewportSize({ width: height, height: width });
    await page.getByText("Resume", { exact: true }).tap();
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll("button")]
          .filter((b) => b.offsetWidth)
          .every((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              r.top >= 0 &&
              r.left >= 0 &&
              r.bottom <= innerHeight &&
              r.right <= innerWidth
            );
          }),
      ),
    );
  }
  const client = await page.context().newCDPSession(page);
  const pt = async (selector, id) => {
    const r = await page.locator(selector).boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
  };
  const r = await pt("[data-key=right]", 1),
    j = await pt("#jump", 2);
  const send = (type, ...touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", r);
  await send("touchStart", r, j);
  await page.waitForFunction(() => document.querySelectorAll("button.down").length === 2);
  await send("touchEnd", r);
  await page.waitForFunction(() => document.querySelectorAll("button.down").length === 1);
  await send("touchCancel");
  await page.waitForFunction(() => !document.querySelector("button.down"));
  await send("touchStart", r);
  await send("touchMove", { ...r, y: 120 });
  await send("touchEnd");
  await page.locator("#pause").tap();
  await page.getByText("Leave trail").tap();
  await page.getByText("Arcade", { exact: true }).tap();
  await page.keyboard.down("ArrowRight");
  await page.getByText("Play again").waitFor({ timeout: 25000 });
  await page.keyboard.up("ArrowRight");
  await page.getByText("Play again").tap();
  await page.waitForFunction(() => document.getElementById("clock").textContent.includes("♥ 3"));
  await page.goto(base + "app.html");
  await page.frameLocator("#app-game").getByText("Expedition", { exact: true }).waitFor();
  console.log(
    "Phone and tablet rotation, touch capture, cancellation, retry and Home Screen wrapper passed.",
  );
  const tall = await browser.newPage({ viewport: { width: 800, height: 1060 } });
  tall.on("pageerror", (e) => errors.push(e.message));
  await tall.route("**/jungle-jumper/forest.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        /avatar\.visible = [^;]+;/,
        "$& window.heroVisible = avatar.visible;",
      ),
    });
  });
  await tall.goto(base);
  await tall.getByText("Expedition", { exact: true }).click();
  await tall.keyboard.down("ArrowRight");
  await tall.waitForFunction(() => parseFloat(document.querySelector("#progress").style.width) > 2);
  await tall.keyboard.up("ArrowRight");
  for (const [width, height] of [
    [1318, 1036],
    [800, 800],
    [640, 960],
  ]) {
    await tall.setViewportSize({ width, height });
    assert.ok(await tall.locator("#rotate").isHidden());
    assert.ok(await tall.locator("#stats").isVisible());
    const field = await tall.locator("canvas").boundingBox();
    assert.ok(field.width > field.height && Math.abs(field.y * 2 + field.height - height) < 2);
  }
  for (let death = 0; death < 2; death++) {
    await tall.keyboard.down("ArrowRight");
    await tall.waitForFunction(() => window.heroVisible === false, null, { timeout: 6000 });
    await tall.keyboard.up("ArrowRight");
    await tall.waitForFunction(
      () => window.heroVisible && !document.querySelector("#hint").textContent.includes("Back to the flag"),
      null,
      { timeout: 2000 },
    );
  }
  await tall.keyboard.press("Escape");
  await tall.getByText("Resume", { exact: true }).click();
  await tall.close();
  console.log("Desktop portrait, square and landscape play passed.");
  // Drive the same input handlers and animation loop on a controlled clock.
  // Only the test browser gets a read-only position probe, never the shipped game.
  const desktop = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  desktop.on("pageerror", (e) => errors.push(e.message));
  await desktop.route("**/jungle-jumper/game.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()) + "\nwindow.trailProbe=()=>({...state});",
    });
  });
  await desktop.addInitScript(() => {
    let id = 0;
    const frames = new Map();
    window.requestAnimationFrame = (f) => {
      frames.set(++id, f);
      return id;
    };
    window.cancelAnimationFrame = (i) => frames.delete(i);
    window.stepFrames = (t) => {
      const jobs = [...frames.values()];
      frames.clear();
      jobs.forEach((f) => f(t));
    };
  });
  await desktop.goto(base);
  const result = await desktop.evaluate(() => {
    document.querySelector("#actions button").click();
    const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
    const jumps = [
      7.3, 13.2, 19, 30.3, 55, 62.8, 68.8, 72.3, 93.3, 100.2, 107, 112.4, 129.2, 137.2, 145.7, 154.4,
    ];
    let time = performance.now(),
      held = false;
    key("ArrowRight", true);
    for (let i = 0; i < 1000; i++) {
      const s = trailProbe();
      if (s.status !== "play" || s.falls) break;
      if ((s.standing && held) || (s.swing && s.x > 39)) {
        key("Space", false);
        held = false;
      }
      if (s.standing && s.x >= jumps[0]) {
        key("Space", true);
        held = true;
        jumps.shift();
      }
      if (s.x >= 83 && !s.awake) {
        key("KeyE", true);
        key("KeyE", false);
      }
      stepFrames((time += 1000 / 30));
    }
    return [trailProbe().status, trailProbe().x, document.getElementById("info").textContent];
  });
  assert.equal(result[0], "won", JSON.stringify(result));
  assert.match(result[2], /3 \/ 3 relics/);
  assert.deepEqual(errors, []);
  console.log(result[2]);
} finally {
  await browser.close();
}
