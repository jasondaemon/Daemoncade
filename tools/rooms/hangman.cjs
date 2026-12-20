// Dev only. Two separate browser contexts, no room identifiers in test output.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
let step = "open";
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  const errors = [];
  try {
    async function fresh(width) {
      const p = await b.newPage({
        viewport: { width, height: width === 320 ? 568 : 844 },
        hasTouch: true,
        isMobile: true,
      });
      p.setDefaultTimeout(9500);
      p.on("pageerror", (e) => errors.push(e.name));
      await p.addInitScript(() =>
        Object.defineProperty(navigator, "share", { value: async (data) => (window.link = data.url) }),
      );
      return p;
    }
    const h = await fresh(390),
      g = await fresh(320);
    await h.goto(base);
    step = "select";
    await h.click('[data-slug="hangman"].game-tile');
    assert.match(await h.textContent("#stage-mode-note"), /2 players/);
    step = "host";
    await h.click("#host-room");
    step = "host name";
    await h.fill("#room-name", "River");
    step = "share";
    await h.click("#room-share");
    step = "join";
    await g.goto(await h.evaluate(() => window.link));
    step = "approve";
    await h.getByRole("button", { name: "Allow", exact: true }).click();
    step = "guest name";
    await g.fill("#room-name", "Sky");
    step = "ready";
    await g.tap("#room-ready");
    await h.tap("#room-ready");
    async function set(p, other, phrase) {
      await p.fill("#phrase", phrase);
      await p.tap("#send");
      await other.waitForSelector("#letters button:enabled");
      assert.equal(
        await other.evaluate(
          (phrase) =>
            [document.body.textContent, JSON.stringify(sessionStorage), JSON.stringify(localStorage)].some(
              (v) => v.includes(phrase),
            ),
          phrase,
        ),
        false,
      );
    }
    async function guess(p, key) {
      const button = p.getByRole("button", { name: key, exact: true });
      await button.tap();
      await p.waitForSelector(
        '#letters .hit[aria-label^="' + key + ',"],#letters .miss[aria-label^="' + key + ',"]',
        { state: "attached" },
      );
    }
    async function finish(winner, loser) {
      await Promise.all([winner, loser].map((p) => p.waitForSelector("#room-rematch")));
      assert.equal(await winner.textContent("#room-title"), "You win!");
      assert.match(await loser.textContent("#room-title"), /wins/);
    }
    step = "host sets";
    await set(h, g, "BEE");
    await guess(g, "E");
    await h.waitForSelector("#letters .hit");
    step = "host reload";
    await h.reload();
    await h.waitForSelector("#letters .hit");
    await g.setViewportSize({ width: 568, height: 320 });
    await guess(g, "B");
    await finish(g, h);
    step = "swap";
    await g.click("#room-rematch");
    await h.click("#room-rematch");
    await set(g, h, "ICE-CREAM");
    await guess(h, "A");
    await g.waitForSelector("#letters .hit");
    step = "guest setter reload";
    await g.reload();
    await g.waitForSelector("#letters .hit");
    step = "guesser reload";
    await h.reload();
    await h.waitForSelector("#letters button:enabled");
    for (const k of "BDFGJK") {
      step = "guess " + k;
      await guess(h, k);
    }
    await finish(g, h);
    for (const p of [h, g]) {
      const tally = await p.evaluate(() => JSON.parse(localStorage.getItem("daemoncade.rooms.v1.hangman")));
      assert.equal(tally[p === g ? "win" : "loss"], 2);
    }
    await h.click("#room-exit");
    await g.waitForFunction(() => document.querySelector("#room-title").textContent === "Room closed");
    assert.deepEqual(errors, []);
    console.log("Hangman private room, secret masks, role swap, reloads, win, loss and records passed");
  } catch (e) {
    console.error(
      step,
      e.name,
      e.stack.split("\n").filter((l) => l.includes("hangman.cjs")),
      errors,
    );
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
