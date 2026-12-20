// Drive the fixed-step clock quickly while leaving collisions, scoring and
// results in the real browser game. No network matches are created.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18151/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6500);
    await p.addInitScript(() => {
      if (!location.pathname.includes("/games/")) return;
      if (location.pathname.includes("/snake/")) Math.random = () => 0.522;
      const raf = window.requestAnimationFrame.bind(window);
      let step;
      window.requestAnimationFrame = (fn) => (fn.name === "frame" ? ((step = fn), 1) : raf(fn));
      window.advance = () => {
        let now = performance.now();
        const over = () => document.querySelector("#play").textContent.includes("Again");
        for (let i = 0; i < 2400 && !over(); i++) {
          if (i % 3 === 0 && location.pathname.includes("road-hopper"))
            document.querySelectorAll("#pad button")[1].click();
          if (i === 2 && location.pathname.includes("/snake/")) {
            const buttons = document.querySelectorAll("#pad button");
            for (const j of [1, 0, 2]) buttons[j].click();
          }
          step((now += 100));
        }
        return over();
      };
    });
    for (const slug of "paddle-duel snake road-hopper missiles-away orbit-run spacefighter canyon-crawler chilopodophobia".split(
      " ",
    )) {
      await p.goto(base);
      await p.waitForSelector(".game-tile");
      await p.check("#show-beta");
      await p.click('.game-tile[data-slug="' + slug + '"]');
      await p.waitForFunction(
        (s) => document.querySelector("#play")?.href.includes("/games/" + s + "/"),
        slug,
      );
      await p.click("#play");
      await p.waitForSelector("#screen");
      const modes = await p.locator("#mode option").evaluateAll((items) => items.map((el) => el.value));
      for (const mode of modes.length ? modes : ["solo"]) {
        await p.click("#options");
        if (modes.length) await p.selectOption("#mode", mode);
        await p.click("#close");
        await p.click("#play");
        assert(await p.evaluate(() => window.advance()), slug + " " + mode);
        await p.click("#play");
        assert.match(await p.textContent("#play"), /Pause/);
        console.log(slug, mode, "result and replay passed");
        await p.reload();
        await p.waitForSelector("#screen");
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
