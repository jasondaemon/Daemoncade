// Two private dev rooms, five isolated Chrome contexts. Keep room codes and credentials out of logs.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
(async () => {
  const b = await chromium.launch({ channel: "chrome", args: ["--disable-audio-output"] });
  const errors = [];
  try {
    async function make(host, name, mobile) {
      const p = await b.newPage({
        hasTouch: true,
        isMobile: mobile,
        viewport: mobile ? { width: 390, height: 844 } : { width: 1260, height: 825 },
      });
      p.setDefaultTimeout(9000);
      p.on("pageerror", (e) => errors.push(e.name));
      await p.addInitScript(() => {
        const Old = WebSocket;
        window.WebSocket = class extends Old {
          constructor(...args) {
            super(...args);
            window.sock = this;
            window.n = (window.n || 0) + 1;
          }
        };
      });
      await p.goto(base + "?game=chess");
      await p.click("#multiplayer-filter");
      await p.click('[data-slug="chess"].game-tile');

      await p.click(host ? "#join-room" : "#host-room");
      await p.fill("#room-name", name);
      if (host) {
        const code = (await host.textContent("#room-invite")).replace(" ", "");
        await p.focus("#room-digits input:first-child");
        await p.keyboard.type(code);
        await p.click("#room-ready");
        await host.getByRole("button", { name: "Allow", exact: true }).click();
        await p.waitForSelector("#room-invite");
        await p.click("#room-ready");
      } else await p.waitForSelector("#room-invite");
      return p;
    }
    const count = async (ps, n) =>
      Promise.all(
        ps.map((p) =>
          p.waitForFunction((n) => document.querySelector("#count").textContent === String(n), n),
        ),
      );
    async function play(p, a, c) {
      for (const s of [a, c]) await p.locator('[data-square="' + s + '"]').tap();
    }
    const h = await make(null, "Lily", false),
      g = await make(h, "Jay", true),
      t = await make(h, "Ada", true),
      tri = [h, g, t];
    await h.click("#room-ready");
    await t.waitForFunction(() => document.querySelectorAll(".square").length === 96);
    await t.waitForFunction(() => document.querySelector("#players").textContent.includes("Jay"));

    const a = await make(null, "Ben", true),
      c = await make(a, "Rob", false),
      classic = [a, c];
    await a.click("#room-ready");
    await c.waitForSelector("#room-dialog", { state: "hidden" });
    await play(h, "I:e2", "I:e4");
    await count(tri, 1);
    await play(g, "B:e2", "B:e4");
    await count(tri, 2);
    await t.click("#zoom");
    await play(t, "R:d2", "R:d4");
    await t.click("#zoom");
    await count(tri, 3);
    await count(classic, 0);
    console.log("two rooms isolated, tri moves and zoom OK");
    await t.evaluate(() => window.sock.close());
    await t.waitForFunction(() => window.n === 2 && window.sock.readyState === 1);
    await t.waitForTimeout(650);
    await play(h, "I:d2", "I:d4");
    await count(tri, 4);
    console.log("resumed");
    let i = 0;
    for (const [p, from, to] of [
      [a, "f2", "f3"],
      [c, "e7", "e5"],
      [a, "g2", "g4"],
      [c, "d8", "h4"],
    ]) {
      await play(p, from, to);
      await count(classic, ++i);
    }
    await a.waitForSelector("#room-rematch");
    await c.click("#room-rematch");
    await a.click("#room-rematch");
    await count(classic, 0);
    await play(c, "e2", "e4");
    await count(classic, 1);
    console.log("classic mate and swapped seats OK");
    for (const p of [g, t]) {
      p.once("dialog", (d) => d.accept());
      await p.click("#resign");
      await count(tri, ++i);
    }
    await h.waitForSelector("#room-rematch");
    await t.click("#room-rematch");
    assert.ok(await h.isDisabled("#room-rematch"));
    await g.click("#room-rematch");
    await h.click("#room-rematch");
    await count(tri, 0);
    await play(g, "I:d2", "I:d4");
    await count(tri, 1);
    console.log("three-player rematch rotated");
    for (const p of [h, a]) {
      p.once("dialog", (d) => d.accept());
      await p.click("#new");
    }
    await g.waitForSelector("#room-dialog[open]");
    assert.deepEqual(errors, []);
    console.log("PASS");
  } catch {
    console.error("Chess LAN smoke failed. Check relay capacity, published build and player turn.");
    process.exitCode = 1;
  } finally {
    await b.close();
  }
})();
