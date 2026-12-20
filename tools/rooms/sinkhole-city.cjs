// Run explicitly against the LAN dev site. Only the local test response exposes the scene.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const count = Number(process.argv[2] || 2);
assert.ok([2, 3, 4].includes(count));
const url = "https://dev.jasondaemon.net/Daemoncade/games/sinkhole-city/";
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
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/metro/match.js?*", async (r) => {
      const response = await r.fetch();
      await r.fulfill({ response, body: (await response.text()) + "\nwindow.probe=()=>game;" });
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
    for (const mode of ["team", "coop", "solo"]) {
      await g.waitForSelector("#go");
      await h.selectOption("#mode", mode);
      await h.selectOption("#worldPick", mode === "coop" ? "basecamp" : "metro");
      if (mode === "team") {
        await h.click("#shuffle");
        const teams = await h.evaluate(() => probe().cfg.teams);
        const j = teams.findIndex((n) => n !== teams[0]);
        await h.locator("#roster button").nth(0).click();
        await h.locator("#roster button").nth(j).click();
        assert.notEqual(await h.evaluate(() => probe().cfg.teams[0]), teams[0]);
      }
      if (mode === "solo") {
        await h.uncheck("#bots");
        await h.check("#predator");
      }
      for (const guest of pages.slice(1)) {
        await guest.waitForFunction(
          (m) =>
            probe().cfg.mode === m &&
            (m !== "solo" || probe().cfg.predator) &&
            (m !== "coop" || probe().cfg.world === "basecamp"),
          mode,
        );
        await guest.click("#go");
      }
      await h.click("#go");
      await g.waitForFunction(() => probe().run?.time > 0.3, null, { timeout: 35000 });
      assert.equal(await h.evaluate(() => probe().run.actors.length), mode === "solo" ? count : 4);
      await g.keyboard.down("ArrowDown");
      await h.waitForFunction(() => probe().run.actors[1].player.vz > 5);
      await g.keyboard.up("ArrowDown");
      if (mode === "team") {
        await g.click("#pause");
        await h.waitForSelector("#resume:enabled");
        await h.click("#resume");
        await g.waitForSelector("#hud");
        await g.reload();
        await g.waitForSelector("#break");
        await h.waitForFunction(() => probe().pauseBy === 0 && !probe().msg);
        await h.click("#resume");
        await g.waitForSelector("#hud");
        await h.reload();
        await h.waitForSelector("#resume:enabled");
        await h.click("#resume");
        await g.waitForSelector("#hud");
      }
      await h.waitForFunction(() => probe().until === 0);
      // Advance only the clock. Gameplay still decides the winner.
      await h.evaluate(() => {
        const r = probe().run;
        r.tick = r.duration * 60 - 4;
      });
      for (const p of pages) await p.waitForSelector("#again");
      assert.equal(await h.innerText("#winner"), await g.innerText("#winner"));
      assert.equal(
        await g.evaluate(() =>
          Object.values(JSON.parse(localStorage.getItem("daemoncade.rooms.v1.sinkhole-city"))).reduce(
            (a, b) => a + b,
          ),
        ),
        ["team", "coop", "solo"].indexOf(mode) + 1,
      );
      console.log(mode, "passed", count, "players");
      for (const p of pages) await p.click("#again");
      for (const p of pages.slice(1)) await p.click("#room-rematch");
      await h.click("#room-rematch");
      await g.waitForSelector("#go");
    }
    assert.deepEqual(errors, []);
  } finally {
    await pages[0]?.evaluate(() => window.probe?.()?.leave()).catch(() => {});
    await b.close();
  }
})();
