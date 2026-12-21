// LAN only. Uses a private room, 5–12 isolated browser sessions, and one host reconnection.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
async function run() {
  const n = Number(process.argv[2] || 5);
  if (!Number.isInteger(n) || n < 5 || n > 12) throw Error("Use 5–12 participants");
  const b = await chromium.launch({
      channel: "chrome",
      args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
    }),
    ps = [],
    errors = [];

  const people = [
    "Iris",
    "Jules",
    "Kit",
    "Ollie",
    "Jasmine",
    "Ruby",
    "Sage",
    "Max",
    "Pam",
    "Hana",
    "Pia",
    "Jay",
  ];
  let stage = "boot";
  try {
    const fresh = async (i) => {
      const p = await b.newPage({
        isMobile: true,
        hasTouch: true,
        viewport: { width: i === 1 ? 360 : 390, height: i === 1 ? 740 : 844 },
      });
      ps[i] = p;
      p.setDefaultTimeout(10000);
      p.on("pageerror", (e) => {
        errors.push(e.name);
        console.error("Browser error", i, e.name);
      });
      await p.addInitScript(() => {
        Object.defineProperty(navigator, "share", { value: async (data) => (window.invite = data.url) });
      });
      return p;
    };
    const h = await fresh(0);
    await h.goto(base);
    await h.uncheck("#show-alpha", { force: true });
    await h.uncheck("#show-beta", { force: true });
    await h.click("#multiplayer-filter");
    await h.click("[data-slug=hollow-creek].game-tile");
    await h.click("#host-room");
    await h.fill("#room-name", people[0]);
    await h.click("#room-share");
    const link = await h.evaluate(() => window.invite);
    assert.ok(link?.includes("hollow-creek"));
    const code = await h.innerText("#room-invite");
    stage = "join";
    const others = await Promise.all(
      Array.from({ length: n - 1 }, async (_, j) => {
        const p = await fresh(j + 1);
        if (j === 0) {
          await p.goto(base + "games/hollow-creek/?room=join");
          await p.fill("#room-name", people[j + 1]);
          await p
            .locator("#room-digits input")
            .first()
            .evaluate((el, s) => {
              const data = new DataTransfer();
              data.setData("text/plain", s);
              el.dispatchEvent(
                new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }),
              );
            }, code);
          await p.tap("#room-ready");
        } else {
          await p.goto(link);
          await p.fill("#room-name", people[j + 1]);
        }
        return p;
      }),
    );
    for (const p of others) await h.getByRole("button", { name: "Allow", exact: true }).first().click();
    await Promise.all(others.map((p) => p.click("#room-ready")));
    await h.click("#room-ready");

    stage = "setup";
    await h.waitForFunction(
      (n) =>
        document.querySelector("#roster")?.textContent.split(" · ").length === n &&
        !document.querySelector("#roster").textContent.includes("Player"),
      n,
    );
    await h.selectOption("#mode", n === 5 ? "Family" : "After Dark");
    await h.tap("#start");
    stage = "deal";
    async function role(p) {
      await p.waitForSelector("#card");
      await p.focus("#card");
      await p.keyboard.down("Space");
      const r = await p.textContent("#secret h2");
      await p.keyboard.up("Space");
      assert(!(await p.isVisible("#secret")));
      return r;
    }
    const roles = await Promise.all(ps.map(role));
    if (n === 5) {
      stage = "reload";
      await others[0].reload();
      assert.equal(await role(others[0]), roles[1]);
      await h.reload();
      assert.equal(await role(h), roles[0]);
    }
    const clickAll = async (sel, pages = ps) => {
      for (const p of pages) await p.tap(sel);
    };
    await clickAll("#lock");
    const mafia = ps.filter((p, i) => ["Mafia", "Godfather"].includes(roles[i]));
    const alive = new Set(ps);
    let round = 0;
    while (mafia.length) {
      stage = "night " + ++round;
      await h.waitForSelector(".choices");
      if (round === 1) {
        const target = ps.find((p) => !mafia.includes(p));
        const voter = mafia[0];
        if (mafia.length > 1) {
          await mafia[1].bringToFront();
          await mafia[1].focus("#card");
          await mafia[1].keyboard.down("Space");
          await mafia[1].waitForSelector("#signals");
        }
        await voter.getByRole("button", { name: people[ps.indexOf(target)], exact: true }).tap();
        if (mafia.length > 1) {
          await mafia[1].waitForFunction(
            (name) => document.querySelector("#signals")?.textContent.includes("→ " + name),
            people[ps.indexOf(target)],
          );
          await mafia[1].keyboard.up("Space");
          assert(!(await mafia[1].isVisible("#secret")));
        }
      }
      await clickAll("#lock");
      stage = "day";
      await h.tap("#next");
      await h.getByRole("button", { name: "Open voting" }).click();
      stage = "ballot";
      const target = mafia.pop();
      for (const p of alive) {
        await p.waitForSelector(".choices");
        if (p !== target)
          await p.getByRole("button", { name: people[ps.indexOf(target)], exact: true }).tap();
        await p.tap("#lock");
      }
      alive.delete(target);
      if (mafia.length) await h.getByRole("button", { name: "Begin night" }).click();
    }
    stage = "end";
    for (const p of ps) assert.match(await p.textContent(".result"), /safe/);
    stage = "rematch";
    await clickAll("#again");
    await h.waitForSelector("#start");
    assert.deepEqual(errors, []);
    console.log(n, "players passed through town win and rematch");
  } catch (e) {
    console.error(stage, e.name, e.message.split("\n")[0].split("https")[0].slice(0, 85));
    process.exitCode = 1;
  } finally {
    const h = ps[0];
    if (h && !h.isClosed()) {
      h.once("dialog", (d) => d.accept());
      await h
        .click((await h.isVisible("#room-exit")) ? "#room-exit" : "#back", { timeout: 2500 })
        .catch(() => {});
    }
    await b.close();
  }
}
run();
