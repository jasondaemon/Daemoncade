const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const url = (process.argv[2] || "http://127.0.0.1:4174/") + "games/apex-run/";
  const b = await chromium.launch({ channel: "chrome", args: ["--disable-audio-output"] });
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true }),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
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
    await p.tap("#start-race");
    await p.waitForSelector("#pads");
    const throttle = await p.locator('[data-key="KeyW"]').boundingBox();
    const touchSession = await p.context().newCDPSession(p);
    await touchSession.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: throttle.x + throttle.width / 2, y: throttle.y + throttle.height / 2 }],
    });
    await p.waitForFunction(() => Number(document.querySelector("#speed").textContent) > 100);
    await touchSession.send("Input.dispatchTouchEvent", {type:"touchEnd",touchPoints:[]});
    await p.goto(url);
    await p.getByRole("link", {name:"Sprints", exact:true}).tap();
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
    await touch("touchMove", [{ ...left, x: 400 }, gas]);
    await touch("touchCancel");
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
    assert.deepEqual(errors, []);
    console.log("Touch, rotate, finish, retry passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
