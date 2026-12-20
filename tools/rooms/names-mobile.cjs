const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18155/";
const game = "games/the-names-we-own/";
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.stack.slice(0, 310));
    });
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(12000);
    await p.goto(base + game);
    const click = (t) => p.getByText(t, { exact: true }).first().tap();
    await click("Guided adventure");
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
        await p.waitForTimeout(70);
        const dims = await p.evaluate(() => [
          document.documentElement.scrollWidth,
          main.getBoundingClientRect().width,
          Array.from(document.querySelectorAll("button"))
            .filter((b) => b.offsetHeight && b.offsetHeight < 44)
            .map((b) => b.innerText),
        ]);
        console.log(width, height, dims);
        assert(dims[0] <= width);
        assert.deepEqual(dims[2], []);
        for (const label of ["Map", "Journal", "Mailbag", "Evidence", "Saves", "Options"]) {
          await p.locator('#tools [data-page="' + label + '"]').tap();
          assert(await p.isVisible("#book"));
          await p.tap("#shut");
        }
      }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await click("Hint");
    await click("Hint");
    assert.equal(await p.locator("#commands .hinted").innerText(), "Examine ledger");
    await click("Examine ledger");
    await click("Journal");
    await click("Show next step");
    assert.equal(await p.locator("#commands .hinted").innerText(), "Talk to Fen");
    await click("Examine gate");
    await click("Climb the barred gate");
    await click("Force the crossing");
    await p.tap("#retry-run");
    assert(await p.evaluate(() => player.sawLedger && !runFailed));
    await click("Talk to Fen");
    await click("South · riverbank");
    assert.equal(await p.evaluate(() => player.loc), "riverbank");
    assert.notEqual(await p.evaluate(() => document.activeElement.id), "textbox");
    await click("Saves");
    await p.fill("#pages input", "river");
    await click("Save a copy");
    await click("Restart from Bellwick");
    await click("Classic adventure");
    console.log("restart", await p.evaluate(() => [player.loc, player.routeLog, runFailed]));
    assert.equal(await p.evaluate(() => player.loc), "tollhouse");
    await click("Saves");
    await click("river");
    assert.equal(await p.evaluate(() => player.loc), "riverbank");
    await p.reload();
    assert.equal(await p.evaluate(() => player.loc), "riverbank");
    await click("Saves");
    await click("Restart from Bellwick");
    await click("Guided adventure");
    for (const cmd of require("./names.cjs").route("council")) {
      const normalized = await p.evaluate((cmd) => normalizeCourier(cmd), cmd);
      await p.locator('#commands button[data-command="' + normalized + '"]:visible').tap();
    }
    assert(await p.evaluate(() => player.completed && player.hearingDecision === "council"));
    await click("View journey & endings");
    assert(await p.isVisible("#book"));
    assert.deepEqual(errors, []);
    console.log("Touch route and saved journey passed");
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 460));
  process.exitCode = 1;
});
