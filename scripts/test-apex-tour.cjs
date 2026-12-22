const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const url = (process.argv[2] || "http://127.0.0.1:4174/") + "games/apex-run/";
  const b = await chromium.launch({ channel: "chrome", args: ["--disable-audio-output"] });
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.lockRequests = [];
      Object.defineProperty(screen.orientation, "lock", {
        value: async (value) => {
          window.lockRequests.push(value);
          throw new DOMException("Rotation unavailable", "NotSupportedError");
        },
      });
    });
    await p.goto(url);
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [768, 1024],
    ])
      for (const [width, height] of [
        [w, h],
        [h, w],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForSelector("#list a");
        assert.ok(await p.evaluate(() => document.querySelector("#tour").scrollWidth <= innerWidth + 1));
      }
    await p.setViewportSize({ width: 844, height: 390 });
    // Verify the full course on touch before using the straight opening
    // sprint to exercise the finish and retry flow with throttle alone.
    await p.locator("#list a").first().tap();
    await p.waitForSelector("#loading", { state: "hidden" });
    assert.ok(!p.url().includes("sprint=1"));
    // Native fullscreen must be requested synchronously by a real tap.
    await p.evaluate(() => (window.lockRequests.length = 0));
    await p.tap("#start-card [data-fullscreen]");
    await p.waitForFunction(() => !!document.fullscreenElement);
    await p.waitForFunction(() => window.lockRequests?.includes("landscape"));
    await p.tap("#start-card [data-fullscreen]");
    await p.waitForFunction(() => !document.fullscreenElement);
    await p.tap("#start-race");
    await p.waitForSelector("#pads");
    for (const [width, height] of [
      [568, 320],
      [844, 390],
      [932, 430],
      [1024, 768],
      [568, 248],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      const issues = await p.evaluate(() => {
        const targets = [
          ...document.querySelectorAll("#pads button, .quick-actions button, #retryDrive"),
        ].filter((b) => b.offsetWidth);
        const issues = [];
        for (const b of targets) {
          const r = b.getBoundingClientRect();
          if (
            r.width < 44 ||
            r.height < 44 ||
            r.left < 0 ||
            r.top < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight
          )
            issues.push(b.outerHTML);
          for (const other of [...targets, document.querySelector(".hud .speed")]) {
            if (other === b) continue;
            const o = other.getBoundingClientRect();
            if (o.top < r.bottom && o.bottom > r.top && o.left < r.right && o.right > r.left)
              issues.push([b.outerHTML, other.className]);
          }
        }
        return issues;
      });
      assert.deepEqual(issues, [], String(width) + JSON.stringify(issues));
    }
    await p.tap(".expand");
    await p.waitForFunction(() => !!document.fullscreenElement);
    await p.tap(".expand");
    await p.waitForFunction(() => !document.fullscreenElement);
    const pinch = await p.context().newCDPSession(p);
    const fingers = (type, touchPoints) => pinch.send("Input.dispatchTouchEvent", { type, touchPoints });
    const pointAt = (x, y, id) => ({ x, y, id });
    await fingers("touchStart", [pointAt(360, 160, 1), pointAt(470, 160, 2)]);
    await fingers("touchMove", [pointAt(190, 160, 1), pointAt(650, 160, 2)]);
    await fingers("touchEnd", []);
    await p.touchscreen.tap(360, 160);
    await p.touchscreen.tap(360, 160);
    assert.equal(await p.evaluate(() => visualViewport.scale), 1);
    assert.equal(
      await p.evaluate(() =>
        document
          .querySelector("#view")
          .dispatchEvent(new Event("gesturestart", { cancelable: true, bubbles: true })),
      ),
      false,
    );
    const throttle = await p.locator('[data-key="KeyW"]').boundingBox();
    const touchSession = await p.context().newCDPSession(p);
    await touchSession.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: throttle.x + throttle.width / 2, y: throttle.y + throttle.height / 2 }],
    });
    await p.waitForFunction(() => Number(document.querySelector("#speed").textContent) > 100);
    await touchSession.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await p.goto(url);
    await p.getByRole("link", { name: "Sprints", exact: true }).tap();
    await p.waitForURL(/sprint=1/);
    await p.locator("#list a").first().tap();
    await p.waitForSelector("#loading", { state: "hidden" });
    await p.tap("#start-race");
    await p.waitForSelector("#pads");
    const c = await p.context().newCDPSession(p);
    const touch = (type, touchPoints = []) => c.send("Input.dispatchTouchEvent", { type, touchPoints });
    const point = async (key, id) => {
      let { x, y, width, height } = await p.locator('[data-key="' + key + '"]').boundingBox();
      return { x: x + width / 2, y: y + height / 2, id };
    };
    const left = await point("KeyA", 1),
      gas = await point("KeyW", 2);
    await touch("touchStart", [left]);
    await touch("touchStart", [left, gas]);
    assert.equal(await p.locator("#pads .held").count(), 2);
    await p.setViewportSize({ width: 844, height: 365 });
    assert.equal(await p.locator("#pads .held").count(), 2);
    await p.setViewportSize({ width: 844, height: 390 });
    await touch("touchMove", [{ ...left, x: 400 }, gas]);
    await touch("touchCancel");
    assert.equal(await p.locator("#pads .held").count(), 0);
    await touch("touchStart", [gas]);
    await p.waitForFunction(() => Number(document.querySelector("#speed").textContent) > 30);
    await touch("touchEnd");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForSelector("#turn");
    await p.waitForSelector("#pause-card");
    await p.setViewportSize({ width: 844, height: 390 });
    await p.tap("#resume");
    await p.tap("#retryDrive");
    await p.waitForTimeout(1000);
    await touch("touchStart", [gas]);
    await p.waitForSelector("#result", { timeout: 35000 });
    await touch("touchEnd");
    await p.tap("#again");
    await p.waitForSelector("#pads");
    await p.evaluate(() => Object.defineProperty(document, "fullscreenEnabled", { value: false }));
    await p.tap(".expand");
    await p.waitForSelector("#screen-notice");
    await p.goto(url + "garage.html");
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height });
      assert.ok(
        await p.evaluate(
          (w) =>
            document.body.scrollWidth <= w &&
            parseFloat(getComputedStyle(document.querySelector("#number")).fontSize) >= 16,
          width,
        ),
      );
    }
    assert.deepEqual(errors, []);
    console.log("Touch, rotate, finish, retry passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
