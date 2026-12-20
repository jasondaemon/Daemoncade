// Run explicitly against the LAN dev site. Only the local test response exposes the scene.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const count = Number(process.argv[2] || 2);
assert.ok([2, 3, 4, 5, 6, 7, 8].includes(count));
const cup = process.env.RACECAR_CUP === "1";
const url = "https://dev.jasondaemon.net/Daemoncade/games/racecar/";
(async () => {
  const b = await chromium.launch({
      channel: "chrome",
      args: ["--disable-audio-output", "--enable-unsafe-swiftshader"],
    }),
    pages = [],
    errors = [];
  async function page(query) {
    const p = await b.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    pages.push(p);
    p.setDefaultTimeout(35000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/rooms.js?*", async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body: (await response.text()).replace(/race\s*=\s*new Race/, "window.probe=()=>race;race=new Race"),
      });
    });
    await p.goto(url + "?room=" + query);
    return p;
  }
  try {
    const h = await page("host"),
      code = (await h.innerText("#room-invite")).replace(" ", "");
    await h.fill("#room-name", "Racer");
    for (let i = 1; i < count; i++) {
      const guest = await page("join#invite=" + code);
      await h.getByText("Allow", { exact: true }).click();
      await guest.waitForSelector("#room-ready");
      await guest.fill("#room-name", "Rider" + i);
      await guest.click("#room-ready");
    }
    const g = pages[1];
    await h.click("#room-ready");
    await h.waitForSelector("#grid");
    await h.selectOption("#grid-car", "truck");
    await g.waitForSelector("#grid-car");
    assert.equal(await g.locator("#grid-car option").count(), 25);
    await g.selectOption("#grid-car", "ufo");
    await h.waitForFunction(() => probe().packet().models[1] === "ufo");
    await h.selectOption("#track", "4");
    if (cup) {
      await h.selectOption("#contact", "1");
      await h.selectOption("#fill", "8");
      await h.selectOption("#series", "3");
      await g.selectOption("#ballot", "5");
      await g.click("#vote");
      await h.waitForFunction(() => probe().cfg.track === 5);
    }
    await h.selectOption("#spec", "1");
    for (const p of pages.slice(1)) {
      await p.waitForFunction(() => probe()?.cfg.spec === 1);
      await p.click("#launch");
    }
    await h.click("#launch");
    await g.waitForFunction(() => probe().grid?.tick > 185, null, { timeout: 45000 });
    async function checkCars() {
      for (const p of pages) {
        const models = await p.evaluate(() =>
          probe()
            .grid.runs.slice(0, 2)
            .map((r) => [r.player.carId, r.car.id]),
        );
        assert.deepEqual(models, [
          ["truck", "apex"],
          ["ufo", "apex"],
        ]);
      }
    }
    await checkCars();
    await g.keyboard.down("ArrowUp");
    await h.waitForFunction(() => probe().grid.runs[1].player.speed > 2);
    await g.keyboard.up("ArrowUp");
    await g.click("#pause");
    await h.waitForSelector("#launch:enabled");
    await g.reload();
    await g.waitForSelector("#grid");
    await h.waitForSelector("#launch:enabled");
    await h.click("#launch");
    await g.waitForSelector("#pause");
    await h.reload();
    await h.waitForSelector("#launch:enabled");
    await h.click("#launch");
    await g.waitForSelector("#pause");
    await checkCars();
    if (cup) {
      for (let heat = 0; heat < 3; heat++) {
        await h.waitForFunction(() => probe().grid?.tick > 182);
        await h.evaluate(() => {
          const grid = probe().grid;
          if (grid.runs.length !== 8) throw Error("CPU seats missing");
          grid.runs[0].player.z = grid.runs[0].goal - 0.1;
          grid.runs[0].player.speed = 40;
        });
        await h.click("#watch");
        await h.waitForFunction(() => !!probe().watching);
        await h.evaluate(() => {
          const grid = probe().grid;
          grid.limit = grid.tick + 6;
        });
        for (const p of pages) await p.waitForFunction(() => probe().grid?.done);
        if (heat === 2) break;
        await h.click("#launch");
        for (const p of pages.slice(1)) {
          await p.waitForFunction((i) => probe()?.cfg.heat === i, heat + 1);
          if (p === g) assert.equal(await p.inputValue("#grid-car"), "ufo");
          assert.equal(await p.evaluate(() => probe().cfg.points[0]), 10 * (heat + 1));
          await p.click("#launch");
        }
        await h.click("#launch");
        if (heat === 0) {
          await g.waitForFunction(() => probe().grid?.tick > 6);
          await g.reload();
          await g.waitForSelector("#grid");
          await h.waitForSelector("#launch:enabled");
          await h.click("#launch");
        }
      }
    } else
      await h.evaluate(() => {
        const grid = probe().grid;
        for (const [i, r] of grid.runs.entries()) {
          r.player.z = r.goal - 1 - i;
          r.player.speed = 30;
        }
      });
    for (const p of pages) {
      await p.waitForFunction(() => probe()?.grid?.done);
      assert.equal(await p.innerText("#grid-title"), await h.innerText("#grid-title"));
      assert.equal(await p.evaluate(() => localStorage.getItem("racecar_careers_v1")), null);
    }
    // Compare all visible headings before any client dismisses the result.
    for (const p of pages) await p.click("#launch");
    for (const p of pages.slice(1)) await p.click("#room-rematch");
    await h.click("#room-rematch");
    for (const p of pages) await p.waitForSelector("#setup");
    await g.waitForSelector("#grid-car");
    assert.equal(await g.inputValue("#grid-car"), "ufo");
    assert.equal(await h.inputValue("#grid-car"), "truck");
    assert.deepEqual(errors, []);
    console.log(count, "drivers passed, including pause, recovery and rematch");
  } finally {
    await pages[0]?.click("#quit-grid", { timeout: 1200 }).catch(() => {});
    await b.close();
  }
})();
