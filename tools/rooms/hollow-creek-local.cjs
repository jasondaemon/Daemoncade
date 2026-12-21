const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    p.setDefaultTimeout(5500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));

    await p.goto(new URL("games/hollow-creek/", process.argv[2] || "http://127.0.0.1:18564/").href);
    await p.tap("#rules");
    await p.tap("#help button >> nth=0");
    await p.tap("#local");
    await p.tap("#choose");
    await p.tap("#start");
    let m;
    for (let i = 0; i < 5; i++) {
      await p.tap("#take");
      if (i === 0) {
        const box = await p.locator("#card").boundingBox();
        const cdp = await p.context().newCDPSession(p);
        const touch = async (type) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: type === "touchStart" ? [{ x: box.x + 10, y: box.y + 10 }] : [],
          });
        await touch("touchStart");
        await p.waitForSelector("#secret");
        await touch("touchCancel");
        assert(!(await p.isVisible("#secret")));
        assert(
          await p
            .locator("#card")
            .evaluate(
              (el) => !el.dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true })),
            ),
        );
      }
      await p.focus("#card");
      await p.keyboard.down("Space");
      if ((await p.innerText("#secret h2")) === "Mafia") m = i;

      await p.keyboard.up("Space");
      assert(!(await p.isVisible("#secret")));
      await p.tap("#lock");
    }
    console.log("deal");
    for (let i = 0; i < 5; i++) {
      await p.tap("#take");
      if (i === 0) {
        for (const [x, y] of [
          [320, 568],
          [390, 844],
          [430, 932],
          [768, 1024],
          [1366, 768],
        ])
          for (const [width, height] of [
            [x, y],
            [y, x],
          ]) {
            await p.setViewportSize({ width, height });
            assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          }
        await p.setViewportSize({ width: 390, height: 844 });
        if (await p.isVisible("#take")) await p.tap("#take");
      }
      await p.tap(".choices button >> nth=0");
      await p.tap("#lock");
    }
    await p.tap("#next");
    await p.tap("#next");
    for (let i = 0; i < 5; i++) {
      await p.tap("#take");
      if (i !== m) await p.tap('[data-seat="' + m + '"]');
      await p.tap("#lock");
    }
    await p.tap("#again");
    await p.waitForSelector("#start");
    assert.deepEqual(errors, []);
    console.log("Shared phone passed");
  } finally {
    await b.close();
  }
})();
