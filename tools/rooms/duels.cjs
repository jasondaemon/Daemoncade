// Use three private LAN rooms. Never print invitation URLs or room codes.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
const games = ["tic-tac-toe", "connect-four", "checkers"];
let stage;
async function test(browser, slug) {
  const errors = [];
  const fresh = async (width) => {
    const p = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width, height: 740 } });
    p.on("pageerror", (e) => errors.push(e.name));
    p.setDefaultTimeout(9000);
    await p.addInitScript(() => {
      const WS = WebSocket;
      window.WebSocket = class extends WS {
        constructor(...args) {
          super(...args);
          window.socket = this;
          window.connections = (window.connections || 0) + 1;
        }
      };
      Object.defineProperty(navigator, "share", { value: async (data) => (window.link = data.url) });
    });
    return p;
  };
  const h = await fresh(390),
    g = await fresh(320);
  const check = slug === "checkers",
    four = slug === "connect-four";
  const move = async (p, value) => {
    await p.waitForSelector("#board:not([inert])");
    if (check) {
      for (const i of value) await p.tap('[data-index="' + i + '"]');
    } else await p.locator("#board button").nth(value).tap();
  };
  stage = "offline";
  await h.goto(base + "games/" + slug + "/");
  await move(h, check ? [21, 17] : 0);
  if (!check) assert.ok(await h.locator("#board button").nth(1).isDisabled());
  await h.click("#new");
  await h.waitForTimeout(500);
  assert.equal(await h.textContent("#turn"), check || four ? "Red" : "X");
  assert.equal(await h.locator('#board :is([data-mark="O"],.yellow)').count(), 0);
  await move(h, check ? [21, 17] : 0);
  await h.waitForFunction(
    (first) => document.querySelector("#turn").textContent === first,
    check || four ? "Red" : "X",
  );
  if (!check) assert.equal(await h.locator('#board :is([data-mark="O"],.yellow)').count(), 1);
  await h.selectOption("#mode", "local");
  await move(h, check ? [21, 17] : 0);
  await move(h, check ? [11, 15] : 1);
  assert.equal(await h.textContent("#turn"), check || four ? "Red" : "X");
  stage = "opening";
  await h.goto(base);
  await h.click("#multiplayer-filter");
  await h.click('[data-slug="' + slug + '"].game-tile');
  assert.match(await h.textContent("#stage-mode-note"), /2 players/);
  await h.click("#host-room");
  await h.fill("#room-name", "Alice");
  await h.click("#room-share");
  if (four) {
    await g.goto(base + "games/" + slug + "/?room=join");
    const code = (await h.textContent("#room-invite")).replace(" ", "");
    await g.fill("#room-name", "Blake");
    await g.focus("#room-digits input:first-child");
    await g.keyboard.type(code);
    await g.click("#room-ready");
  } else await g.goto(await h.evaluate(() => window.link));
  stage = "admission";
  await g.setViewportSize({ width: 320, height: 568 });
  await h.getByRole("button", { name: "Allow", exact: true }).click();
  await g.fill("#room-name", "Blake");
  await g.click("#room-ready");
  await h.click("#room-ready");
  await g.waitForFunction(() => document.querySelector("#identity").textContent.includes("Alice"));
  await h.waitForFunction(() => document.querySelector("#identity").textContent.includes("Blake"));
  assert.ok(await g.locator("#board").evaluate((el) => el.inert));
  for (const p of [g, h])
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (check) assert.equal(await g.locator(".dark").first().getAttribute("data-index"), "31");
  stage = "portrait and landscape";
  async function fit(page, width, height) {
    await page.setViewportSize({ width, height });
    await page.waitForFunction(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        ["#identity", "#message", "#board", "#turn", "#new", "#resign"].every((selector) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return r.width > 0 && r.top >= 0 && r.bottom <= innerHeight + 1;
        }),
    );
  }
  await fit(g, 320, 568);
  await fit(h, 844, 390);
  const path = check
    ? [
        [21, 17],
        [11, 15],
        [25, 21],
        [8, 12],
        [17, 13],
        [9, 16],
      ]
    : four
      ? [0, 1, 0, 1, 0, 1, 0]
      : [0, 3, 1, 4, 2];
  for (const [i, value] of path.entries()) {
    stage = "move " + i;
    if (i === 1) {
      await fit(g, 568, 320);
      await fit(h, 390, 844);
    }
    await move(i % 2 ? g : h, value);
    if (i === 1 && !check) {
      await h.waitForSelector("#board:not([inert])");
      await g.evaluate(() => window.socket.close());
      await h.waitForSelector("#board[inert]");
      await g.waitForFunction(() => window.connections > 1);
    }
  }
  if (check) {
    stage = "forced jump";
    await g.waitForSelector('[data-index="25"].target');
    assert.equal(await g.locator(".selectable").count(), 1);
    await move(g, [25]);
    await h.waitForSelector("#board:not([inert])");
    assert.equal(await h.textContent("#counts"), "10 red · 12 black");
    h.once("dialog", (d) => d.accept());
    await h.click("#resign");
  }
  stage = "results";
  for (const p of [g, h]) await p.waitForSelector("#room-rematch");
  assert.equal(await (check ? g : h).textContent("#room-title"), "You win!");
  stage = "rematch";
  await g.click("#room-rematch");
  await h.click("#room-rematch");
  await move(g, check ? [21, 17] : 0);
  await h.waitForSelector("#board:not([inert])");
  assert.match(await h.textContent("#stats"), /Round 2/);
  if (!check && !four) {
    stage = "draw";
    for (const [i, cell] of [1, 2, 4, 3, 5, 7, 6, 8].entries()) await move(i % 2 ? g : h, cell);
    for (const p of [g, h]) {
      await p.waitForSelector("#room-rematch");
      assert.equal(await p.textContent("#room-title"), "Draw");
      const record = await p.evaluate(() =>
        JSON.parse(localStorage.getItem("daemoncade.rooms.v1.tic-tac-toe")),
      );
      assert.deepEqual(record, { win: Number(p === h), loss: Number(p === g), draw: 1 });
    }
    await g.click("#room-rematch");
    await h.click("#room-rematch");
    await h.waitForSelector("#board:not([inert])");
  }
  assert.deepEqual(errors, []);
  h.once("dialog", (d) => d.accept());
  await h.click("#new");
  await g.waitForFunction(() => document.querySelector("#room-title").textContent === "Room closed");
  await h.close();
  await g.close();
  console.log(slug, "passed");
}
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const slug of games) if (!process.argv[2] || slug === process.argv[2]) await test(browser, slug);
  } catch (e) {
    console.error(
      stage,
      e.name,
      e.stack.split("\n").filter((l) => l.includes("duels.cjs")),
    );
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
