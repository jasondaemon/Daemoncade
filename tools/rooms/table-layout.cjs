// Static checkout, no relay. Test the Chess-style table and its puzzle variants.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:4174/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ isMobile: true, hasTouch: true });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    for (const game of [
      "connect-four",
      "checkers",
      "tic-tac-toe",
      "dots-and-boxes",
      "hangman",
      "mines",
      "mines/infinite.html",
    ]) {
      await p.goto(base + "games/" + game + (game.endsWith("html") ? "" : "/"));
      const duel = await p.locator(".seats").count();
      for (const [width, height] of [
        [1440, 900],
        [1280, 720],
        [320, 568],
        [390, 844],
        [430, 932],
        [768, 1024],
        [1024, 768],
        [932, 430],
        [844, 390],
        [568, 320],
      ]) {
        await p.setViewportSize({ width, height });
        await p.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
        );
        const failures = await p.evaluate(() => {
          const bad = [];
          const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
          const main = rect("main"),
            side = rect(".status"),
            field = rect("#board,#letters,#viewport");
          if (document.documentElement.scrollWidth > innerWidth) bad.push("width");
          if (Math.abs(main.left + main.right - innerWidth) > 2)
            bad.push("centering " + [main.left, main.right, innerWidth]);
          if (
            innerWidth >= 1200 &&
            (main.bottom > innerHeight + 1 ||
              field.right > side.left ||
              Math.abs(main.top + main.bottom - innerHeight) > 2)
          )
            bad.push("desktop table");
          for (const el of document.querySelectorAll(
            ".topbar,#board,#letters,#viewport,#turn,#message,.controls > :not([hidden])",
          )) {
            const r = el.getBoundingClientRect();
            if (!r.width || r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1)
              bad.push(el.id || el.className);
          }
          return bad;
        });
        assert.deepEqual(failures, [], game + " " + width + "x" + height + " " + failures);
      }
      await p.setViewportSize({ width: 390, height: 844 });
      if (duel) {
        await p.tap(".heading button");
        assert.ok(await p.isVisible("#rules"));
        await p.tap("#rules button");
        await p.selectOption("#mode", "local");
        assert.ok(await p.isVisible(".seats .local"));
        if (game === "checkers") {
          await p.tap('[data-index="21"]');
          await p.tap('[data-index="17"]');
        } else if (game === "dots-and-boxes") await p.tap('[data-edge="0"]');
        else await p.locator("#board button").first().tap();
        assert.equal(await p.getAttribute(".status", "data-active"), "second");
        await p.tap("#new");
        assert.equal(await p.getAttribute(".status", "data-active"), "first");
      } else if (game === "hangman") {
        await p.selectOption("#mode", "local");
        await p.locator("#phrase").pressSequentially("abc");
        assert.equal(await p.textContent("#misses"), "0 of 6");
        await p.tap("#send");
        for (const ch of "abc") await p.keyboard.press(ch);
        assert.equal(await p.textContent("#result"), "Solved!");
        // The standalone launcher forbids form submissions in its iframe.
        await p.setViewportSize({ width: 320, height: 568 });
        await p.goto(base + "games/hangman/app.html");
        const app = p.frameLocator("#app-game");
        await app.locator("#mode").selectOption("local");
        await app.locator("#phrase").fill("Long-tail words don't hide the punctuation marks");
        await app.locator("#send").tap();
        await app.locator("#setup").waitFor({ state: "hidden" });
        await p.keyboard.type("xxz");
        assert.equal(await app.locator("#misses").textContent(), "2 of 6");
        assert.equal(await app.locator(".word .free").count(), 2);
        await p.setViewportSize({ width: 568, height: 320 });
        await app.locator("#letters").evaluate(async (el) => {
          const w = el.ownerDocument.defaultView;
          await new Promise((r) => w.requestAnimationFrame(() => w.requestAnimationFrame(r)));
          if (el.getBoundingClientRect().bottom > w.innerHeight) throw Error("Letter keys clipped");
        });
      } else if (game === "mines") {
        await p.tap("#flag-mode");
        await p.tap("#board canvas");
        assert.equal(await p.textContent("#remaining"), "9");
        await p.tap("#board canvas");
        assert.equal(await p.textContent("#remaining"), "10");
      } else {
        await p.tap("#center");
        await p.tap("#flag-mode");
        assert.equal(await p.getAttribute("#flag-mode", "aria-pressed"), "true");
      }
      assert.deepEqual(errors, []);
      console.log(game, "passed");
    }
  } finally {
    await browser.close();
  }
})();
