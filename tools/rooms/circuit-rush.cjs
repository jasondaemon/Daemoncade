// Run explicitly against the LAN dev site. Only the local test response exposes the scene.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const count = Number(process.argv[2] || 2);
assert.ok([2, 3, 4].includes(count));
const url = "https://dev.jasondaemon.net/Daemoncade/games/circuit-rush/";
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--disable-audio-output"] }),
    pages = [],
    errors = [];
  async function page(query) {
    const p = await b.newPage({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });
    pages.push(p);
    p.setDefaultTimeout(15000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/circuit-rush/game.js?*", async (r) => {
      const response = await r.fetch();
      await r.fulfill({
        response,
        body: (await response.text()).replace("scene=this;", "scene=this;window.s=this;"),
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
    await g.waitForSelector("#start");
    await h.selectOption("#event", "prix");
    for (const p of pages.slice(1)) {
      await p.waitForFunction(() => s.director.room.cfg.mode === "prix");
      await p.click("#start");
    }
    await h.click("#start");
    await g.waitForFunction(() => s.state === "racing");
    assert.equal(await h.evaluate(() => s.cars.filter((c) => c.ai).length), 4 - count);
    await g.keyboard.down("ArrowUp");
    await h.waitForFunction(() => s.cars[1].speed > 30);
    await g.keyboard.up("ArrowUp");
    await g.click("#pause");
    await h.waitForFunction(() => s.state === "paused");
    await h.click("#pause");
    await g.waitForFunction(() => s.state === "racing");
    await h.reload();
    await h.waitForFunction(
      () => window.s?.director?.room?.phase === "race" && s.state === "paused" && s.raceTime > 0,
    );
    await h.click("#pause");
    await g.waitForFunction(() => s.state === "racing");
    // Advance only the finish line. Use the real scoring, pit stops and next-grid transitions.
    for (let j = 0; j < 6; j++) {
      await g.waitForFunction((j) => s.trackIndex === j && ["racing", "countdown"].includes(s.state), j);
      await h.evaluate(() => {
        s.state = "racing";
        s.countdown = -1;
        s.raceTime = 80;
        s.playerWrenches[1] = 2;
        s.cars.forEach((c) => {
          c.lap = 3;
          c.fastest = 24 + c.i;
        });
        s.checkFinish();
      });
      await g.waitForSelector("#again");
      assert.deepEqual(
        await g.evaluate(() => s.director.room.points),
        [11, 6, 3, 1].map((v) => v * (1 + j)),
      );
      if (!j) {
        await g.click("#pit button:first-child");
        await h.waitForFunction(() => s.playerUpgrades[1].grip === 1);
        await g.waitForSelector("#pit button", { state: "detached" });
      }
      for (const p of pages.slice(1)) await p.click("#again");
      await h.click("#again");
    }
    for (const p of pages.slice(1)) await p.click("#room-rematch");
    await h.click("#room-rematch");
    for (const p of pages) {
      await p.waitForSelector("#start");
      assert.deepEqual(await p.evaluate(() => s.director.room.points), [0, 0, 0, 0]);
    }
    assert.deepEqual(errors, []);
    console.log(count + " drivers passed invite, steering, pause, reload, Grand Prix and rematch");
  } finally {
    await pages[0]?.evaluate(() => window.s?.director?.room?.leave()).catch(() => {});
    await b.close();
  }
})();
