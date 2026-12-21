const { chromium } = require("playwright"),
  assert = require("assert");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    p.setDefaultTimeout(3600);
    await p.goto(new URL("games/mindtwins/", process.argv[2] || "http://127.0.0.1:18564/").href);

    assert(
      await p
        .locator("#local")
        .evaluate((n) => !n.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true }))),
    );
    await p.tap("#local");
    await p.selectOption("#goal", "15");
    await p.selectOption("#reveal", "Together");
    await p.tap("#begin");
    for (let i = 0; i < 4; i++) {
      for (const a of ["hi", "hi", "pie", "fly"]) {
        await p.tap("#take");
        await p.fill("#word", a);
        assert(
          await p
            .locator("#word")
            .evaluate((n) => n.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true }))),
        );
        if (!i && a === "pie") {
          for (let [width, height] of [
            [320, 568],
            [390, 844],
            [430, 932],
            [768, 1024],
            [1366, 768],
          ])
            for (let viewport of [
              { width, height },
              { height: width, width: height },
            ]) {
              await p.setViewportSize(viewport);
              assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            }
          await p.setViewportSize({ width: 320, height: 568 });
        }
        await p.tap("#lock");
      }

      await p.tap("#controls button");
      if (i < 3) await p.tap("#controls button");
    }
    await p.waitForSelector("#turn.done");
    assert.equal(await p.textContent("#scores b"), "16");
    await p.tap("#controls button:first-child");
    await p.waitForSelector("#begin");
    assert.deepEqual(errors, []);
    console.log("local pass");
  } finally {
    await b.close();
  }
})();
