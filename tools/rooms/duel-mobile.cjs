// Serve the repository on localhost before running. No live room needed.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18149/";
async function fit(p, width, height) {
  await p.setViewportSize({ width, height });
  await p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const issues = await p.evaluate(() => {
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth) bad.push("overflow");
    for (const el of document.querySelectorAll("#board,.controls > :not([hidden]),#message,#turn")) {
      const r = el.getBoundingClientRect();
      if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) bad.push(el.id);
      if (el.closest(".controls") && r.height < 44) bad.push("control height");
    }
    return bad;
  });
  assert.deepEqual(issues, [], width + "x" + height + " " + issues.join(","));
}
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });
    const cdp = await p.context().newCDPSession(p);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.name));
    for (const slug of ["dots-and-boxes", "checkers", "connect-four", "tic-tac-toe"]) {
      await p.goto(base + "games/" + slug + "/");
      for (const [w, h] of [
        [320, 568],
        [360, 640],
        [375, 667],
        [390, 844],
        [430, 932],
        [768, 1024],
        [412, 741],
      ]) {
        await fit(p, w, h);
        await fit(p, h, w);
      }
      await fit(p, 390, 844);
      await p.selectOption("#mode", "local");
      const dots = slug === "dots-and-boxes";
      const square = (i) => p.locator(dots ? '[data-dot="' + i + '"]' : '[data-index="' + i + '"]');
      if (slug === "checkers" || slug === "dots-and-boxes") {
        const drag = async (a, b) => {
          const center = async (i) => {
            const r = await square(i).boundingBox();
            return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
          };
          const from = await center(a),
            to = await center(b);
          const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
          await touch("touchStart", from);
          await touch("touchMove", { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 });
          await touch("touchMove", to);
          await touch("touchEnd");
        };
        if (dots) {
          for (const size of ["3", "4", "5"]) {
            await p.selectOption("#size", size);
            await fit(p, 320, 568);
            await drag(0, 2);
            assert.equal(await p.locator(".edge[data-owner]").count(), 0);
            await drag(0, 1);
            assert.equal(await p.textContent("#turn"), "B");
            await fit(p, 568, 320);
            await drag(0, Number(size) + 1);
            assert.equal(await p.textContent("#turn"), "A");
            assert.equal(await p.locator(".edge[data-owner]").count(), 2);
          }
        } else {
          await drag(21, 13);
          assert.equal(await p.textContent("#turn"), "Red");
          await drag(21, 17);
          assert.equal(await p.textContent("#turn"), "Black");
          await fit(p, 844, 390);
          await square(11).tap();
          await square(15).tap();
          assert.equal(await p.textContent("#turn"), "Red");
        }
      } else if (slug === "connect-four") {
        const cells = p.locator("#board button");
        const a = await cells.nth(0).boundingBox(),
          b = await cells.nth(1).boundingBox();
        await p.touchscreen.tap(Math.floor((a.x + a.width + b.x) / 2) - 1, a.y + a.height / 2);
        assert.equal(await cells.nth(35).evaluate((el) => el.classList.contains("red")), true);
        await fit(p, 844, 390);
        await cells.nth(35).tap();
        assert.equal(await cells.nth(28).evaluate((el) => el.classList.contains("yellow")), true);
      } else {
        await p.locator("#board button").nth(4).tap();
        await fit(p, 844, 390);
        assert.equal(await p.textContent("#turn"), "O");
        await p.locator("#board button").nth(8).tap();
        assert.equal(await p.textContent("#turn"), "X");
      }
      await fit(p, 320, 568);
      assert.deepEqual(errors, []);
      console.log(slug, "passed");
    }
  } finally {
    await b.close();
  }
})();
