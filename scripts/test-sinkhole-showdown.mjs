import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.SINKHOLE_BASE_URL || "http://127.0.0.1:4174";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader", "--disable-audio-output"],
});
const errors = [];
try {
  const p = await browser.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(15000);
  await p.route("**/metro/match.js?*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()) + "\nwindow.probe=()=>game;window.stickInput=()=>input();",
    });
  });
  const root = base + "/games/sinkhole-city/";
  await p.goto(root);
  await p.waitForSelector("#title-play:enabled");
  await p.click('a[href="match.html?daily"]');
  await p.waitForSelector("#go");
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const viewports = [
    [320, 568],
    [568, 320],
    [390, 844],
    [844, 390],
    [430, 932],
    [932, 430],
    [768, 1024],
    [1024, 768],
  ];
  const date = await p.evaluate(() => probe().cfg.seed);
  for (const [width, height] of viewports) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(95);
    assert.ok(await p.evaluate(() => document.querySelector("#grid").scrollWidth <= innerWidth));
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => localStorage.setItem("sinkhole.metro.run.v1", "keep"));
  await p.tap("#go");
  await p.waitForFunction(() => probe().run?.time > 0.1);
  const a = { x: 132, y: 573, id: 1 },
    b = { x: 200, y: 542, id: 1 },
    extra = { x: 264, y: 400, id: 2 };
  await touch("touchStart", a);
  await touch("touchMove", b);
  await p.waitForFunction(() => stickInput().x > 0.5);
  await touch("touchStart", b, extra);
  assert.ok(await p.evaluate(() => stickInput().x > 0.5));
  await touch("touchCancel");
  await p.waitForFunction(() => stickInput().x === 0);
  await p.tap("#map");
  assert.equal(await p.locator("#map").getAttribute("class"), "mini");
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  await p.waitForSelector("#resume");
  await p.tap("#resume");
  for (const [width, height] of viewports) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(180);
    if (await p.locator("#resume").isVisible()) await p.tap("#resume");
    await p.waitForSelector("#hud");
    for (const id of ["map", "pause"]) {
      const rect = await p.locator("#" + id).boundingBox();
      assert.ok(
        rect &&
          rect.x >= 0 &&
          rect.x + rect.width <= width + 1 &&
          rect.y + rect.height <= height + 1 &&
          rect.width >= 44 &&
          rect.height >= 44,
        id + width,
      );
    }
  }
  await p.waitForFunction(() => probe().until === 0);
  // Let the local seat use the same steering as its rivals, exercising every event.
  await p.evaluate(() => {
    const r = probe().run;
    for (let i = 0; i < 5400 && !r.done; i++) r.step(1 / 60, []);
    probe().until = 0.01;
  });
  await p.waitForSelector("#again");
  assert.equal(await p.evaluate(() => localStorage.getItem("sinkhole.metro.run.v1")), "keep");
  assert.ok(
    await p.evaluate((d) => JSON.parse(localStorage.getItem("sinkhole.arena.stats")).daily[d] > 0, date),
  );
  await p.click("#again");
  await p.waitForSelector("#go");
  assert.equal(await p.evaluate(() => probe().cfg.seed), date);
  assert.deepEqual(errors, []);
  console.log("Daily seed, touch capture, rotation, full AI game, campaign isolation and replay passed");
} finally {
  await browser.close();
}
