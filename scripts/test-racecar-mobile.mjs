import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const b = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(process.env.RACECAR_URL || "http://127.0.0.1:4197/games/racecar/");
  await p.waitForSelector("#splash");
  const views = [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
  ].flatMap(([w, h]) => [
    [w, h],
    [h, w],
  ]);
  async function fits(selector) {
    const { width, height } = p.viewportSize();
    const box = await p.locator(selector).boundingBox();
    assert.ok(
      box && box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1,
      selector + " " + width + " " + JSON.stringify(box),
    );
  }
  await p.tap("#start");
  for (const [width, height] of views) {
    await p.setViewportSize({ width, height });
    for (const tab of ["garage", "map", "upgrades"]) {
      await p.tap("#show-" + tab);
      await fits("#start");
      await fits("#show-upgrades");
      await fits("#title-screen");
      const overflow = await p.locator("#options").evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(overflow <= 3, [width, height, tab, overflow].join(" "));
      if (width === 320 || width === 568) await p.screenshot({ path: "/tmp/rc" + width + tab + ".png" });
    }
  }
  await p.tap("#start");
  for (const [width, height] of views) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(170);
    await fits("#pause");
    await fits("#fullscreen");
    await fits("#speed");
    const cdp = await p.context().newCDPSession(p);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ id: 1, x: width / 2, y: height * 0.72 }],
    });
    await p.waitForSelector("#steering-stick");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await p.waitForSelector("#steering-stick", { state: "hidden" });
    await cdp.detach();
    if (width === 320 || width === 568) await p.screenshot({ path: "/tmp/rc" + width + "driving.png" });
  }
  await p.tap("#pause");
  await p.tap("#start");
  await p.waitForSelector("#pause");
  assert.deepEqual(errors, []);
  console.log("Phone and tablet layouts, touch cancellation, pause and resume passed");
} finally {
  await b.close();
}
