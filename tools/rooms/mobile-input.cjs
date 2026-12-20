// Run against a static checkout. No relay connection required.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18149/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const center = async (el) => {
      const r = await el.boundingBox();
      return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) };
    };
    const blur = () => p.evaluate(() => window.dispatchEvent(new Event("blur")));
    const allows = (el, type) =>
      el.evaluate(
        (node, type) => node.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true })),
        type,
      );
    async function open(slug) {
      await p.goto(base + "games/" + slug + "/?seed=42&season=winter");
      assert.equal(
        await p.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorX),
        "none",
      );
      const surfaces = await p.locator("[data-play]").all();
      assert.equal(surfaces.length, slug === "meddle" ? 2 : 1);
      for (const el of surfaces) {
        for (const type of ["contextmenu", "selectstart", "dragstart"])
          assert.equal(await allows(el, type), false);
      }
      assert.deepEqual(errors, []);
    }
    async function fit(selectors) {
      for (const [width, height] of [
        [320, 568],
        [568, 320],
        [844, 390],
        [390, 844],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(150);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        for (const selector of selectors) {
          const r = await p.locator(selector).boundingBox();
          assert.ok(r && r.y >= 0 && r.y + r.height <= height + 1, selector + " at " + width);
        }
      }
    }
    await open("tic-tac-toe");
    await p.selectOption("#mode", "local");
    const first = p.locator("#board button").first();
    assert.equal(await allows(first, "contextmenu"), false);
    await first.press("Enter");
    assert.equal(await p.textContent("#turn"), "O");

    await open("connect-four");
    await p.selectOption("#mode", "local");
    const { x, y } = await center(first);
    await p.touchscreen.tap(x, y);
    await p.touchscreen.tap(x, y);
    assert.equal(await p.locator("#board .yellow").count(), 0);
    await p.locator("#board button").nth(1).tap();
    assert.equal(await p.locator("#board .yellow").count(), 1);
    assert.equal(await p.evaluate(() => visualViewport.scale), 1);

    for (const slug of ["checkers", "dots-and-boxes"]) {
      await open(slug);
      await p.selectOption("#mode", "local");
      const dots = slug === "dots-and-boxes";
      const from = p.locator(dots ? '[data-dot="0"]' : '[data-index="21"]');
      const to = p.locator(dots ? '[data-dot="1"]' : '[data-index="17"]');
      await touch("touchStart", await center(from));
      await touch("touchMove", await center(to));
      if (!dots) await blur();
      await touch(dots ? "touchCancel" : "touchEnd");
      assert.equal(await p.textContent("#turn"), dots ? "A" : "Red");
      assert.equal(await p.locator(".edge[data-owner], .dragging").count(), 0);
    }
    console.log("Board gestures, keyboard and cancelled moves passed");
    await open("chess");
    await fit(["#board", "#zoom"]);
    await p.selectOption("#mode", "three");
    await p.waitForFunction(() => document.querySelectorAll(".square").length === 96);
    for (const s of ["I:e2", "I:e4"]) await p.locator('[data-square="' + s + '"]').tap();
    assert.equal(await p.textContent("#count"), "1");
    await p.tap("#zoom");
    assert.ok(await p.locator("#board").evaluate((el) => el.scrollWidth > el.clientWidth));
    console.log("Chess phone layout, three-player move and board zoom passed");

    await open("squigglekin");
    for (const id of ["#guess", "#preview"]) assert.equal(await allows(p.locator(id), "contextmenu"), true);
    for (const id of ["#local", "#begin", "#peek", "#cards button:first-child"]) await p.tap(id);
    await fit(["#paper", "#colors", "#ref"]);
    const paper = p.locator("#paper");
    const start = await center(paper);
    await touch("touchStart", start);
    await touch("touchMove", { x: start.x + 50, y: start.y });
    await blur();
    await touch("touchEnd");
    await p.tap("#undo");
    await paper.tap();
    await p.waitForSelector("#undo:enabled");
    console.log("Squigglekin layout, drawing recovery and native exceptions passed");

    await open("meddle");
    for (const id of ["#studio-continue", "#launch-new", "#begin"]) await p.tap(id);
    await p.waitForTimeout(450);
    const world = await center(p.locator("#world"));
    const mana = async () => Number(await p.textContent("#mana-value"));
    const before = await mana();
    const edit = () => p.touchscreen.tap(world.x, world.y);
    await edit();
    await blur();
    await edit();
    assert.ok((await mana()) >= before);
    await edit();
    assert.ok((await mana()) < before);
    assert.deepEqual(errors, []);
    console.log("Meddle interrupted and intentional two-tap terrain edits passed");
  } finally {
    await browser.close();
  }
})();
