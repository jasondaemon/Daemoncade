const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    p.setDefaultTimeout(4000);
    const shot = async (n) => {
      if (process.env.PREVIEW) await p.screenshot({ path: "/tmp/cc" + n + ".png" });
    };
    await p.goto(new URL("games/caption-chaos/", process.argv[2] || "http://127.0.0.1:18564/").href);
    await shot("home");
    await p.tap("#help");
    await p.tap("#rules button >> nth=0");
    await p.tap("#local");
    await p.tap("#choose");
    await shot("setup");
    await p.tap("#start");
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 4; j++) {
        await p.tap("#take");
        await p.fill("#caption", j === 0 ? "We talked about this, Kevin." : "The rent is due! " + j);
        if (!i && !j) {
          assert(
            await p
              .locator("#caption")
              .evaluate((el) =>
                el.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true })),
              ),
          );
          assert(
            await p
              .locator("#lock")
              .evaluate(
                (el) => !el.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true })),
              ),
          );
          await shot("write");
          for (const [w, h] of [
            [320, 568],
            [390, 844],
            [430, 932],
            [768, 1024],
            [1366, 768],
          ])
            for (const [width, height] of [
              [w, h],
              [h, w],
            ]) {
              await p.setViewportSize({ width, height });
              assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            }
          await p.setViewportSize({ width: 390, height: 844 });
          assert.equal(await p.inputValue("#caption"), "We talked about this, Kevin.");
        }
        await p.tap("#lock");
      }
      if (!i) await shot("show");
      for (let j = 0; j < 4; j++) await p.tap("#next");
      for (let j = 0; j < 4; j++) {
        await p.tap("#take");
        assert.equal(await p.locator(".pick:disabled").count(), 1);
        if (!i && !j) await shot("vote");
        await p.tap(".pick:enabled >> nth=0");
        await p.tap("#lock");
      }
      if (!i) await shot("scores");
      await p.tap(".save >> nth=0");
      await p.waitForSelector("#preview img");
      assert(await p.locator("#preview img").evaluate((i) => i.naturalWidth === 1140));
      if (!i) {
        const download = p.waitForEvent("download");
        await p.tap("#export a");
        assert((await download).suggestedFilename().endsWith(".png"));
        await shot("poster");
      }
      await p.tap("#poster button >> nth=0");
      await p.tap("#next");
    }
    await shot("done");
    assert.equal(await p.locator(".save").count(), 5);
    await p.tap("#again");
    await p.waitForSelector("#start");
    await p.clock.install();
    await p.selectOption("#time", "30");
    await p.tap("#start");
    await p.tap("#take");
    await p.clock.fastForward(31000);
    await p.waitForSelector("#take");
    await p.clock.fastForward(40000);
    await p.tap("#take");
    await p.fill("#caption", "Second person still has a full turn");
    await p.tap("#lock");
    await p.getByText("Pass to Player 3").waitFor();
    assert.deepEqual(errors, []);
    console.log("Shared phone, keyboard, touch, export, gallery and replay passed");
  } finally {
    await b.close();
  }
})();
