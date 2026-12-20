// LAN only. Uses a private room, 2–12 isolated browser sessions, and one host reconnection.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
async function run() {
  const spoken = process.argv[3] === "spoken";
  const n = Number(process.argv[2] || 4);
  if (!Number.isInteger(n) || n < 2 || n > 12) throw Error("Use 2–12 participants");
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
        const Old = WebSocket;
        window.WebSocket = class extends Old {
          constructor(...args) {
            super(...args);
            window.sock = this;
            window.n = (window.n || 0) + 1;
          }
        };
        Object.defineProperty(navigator, "share", { value: async (data) => (window.invite = data.url) });
      });
      return p;
    };
    const h = await fresh(0);
    await h.goto(base);
    await h.uncheck("#show-beta", { force: true });
    await h.click("#multiplayer-filter");
    await h.click("[data-slug=squigglekin].game-tile");
    await h.click("#host-room");
    await h.fill("#room-name", people[0]);
    await h.click("#room-share");
    const link = await h.evaluate(() => window.invite);
    assert.ok(link?.includes("squigglekin"));
    stage = "join";
    const others = await Promise.all(
      Array.from({ length: n - 1 }, async (_, j) => {
        const p = await fresh(j + 1);
        await p.goto(link);
        await p.fill("#room-name", people[j + 1]);
        return p;
      }),
    );
    for (let i = 0; i < others.length; i++)
      await h.getByRole("button", { name: "Allow", exact: true }).first().click();
    await Promise.all(others.map((p) => p.click("#room-ready")));
    await h.click("#room-ready");
    await h.waitForFunction(
      (n) =>
        [...document.querySelectorAll(".member b")].filter((e) => !e.textContent.startsWith("Player"))
          .length === n,
      n,
    );
    console.log(n, "ready");
    stage = "setup";
    await h.uncheck("#forgiving");
    await others[0].waitForFunction(() => !document.querySelector("#forgiving").checked);
    await h.check("#forgiving");
    await others[0].waitForFunction(() => document.querySelector("#forgiving").checked);
    if (n > 3) await h.click("#shuffle");
    if (n > 3) {
      await h.locator(".member button").first().click();
      if (n === 4) assert.ok(await h.isDisabled("#begin"));
      await h.locator(".member button").last().click();
    }

    if (spoken) {
      await h.selectOption("#mode", "spoken");
      await h.selectOption("#pack", "movies");
      await others[0].waitForFunction(() => document.querySelector("#pack").value === "movies");
      assert.ok(await others[0].isVisible("#mode-tip"));
      assert.ok(!(await h.isVisible("#forgiving")));
    }
    await h.click("#begin");
    for (let j = 0; j < n; j++) {
      stage = "pick " + j;
      await Promise.all(ps.map((p) => p.waitForSelector("#pick")));
      const who = (await Promise.all(ps.map((p) => p.isVisible("#peek")))).indexOf(true);
      const a = ps[who];
      await a.click("#peek");
      const word = await a
        .locator("#cards button")
        .first()
        .evaluate((b) => b.firstChild.textContent);
      await a.click("#cards button:first-child");
      await Promise.all(ps.map((p) => p.waitForSelector("#paper")));
      assert.equal((await Promise.all(ps.map((p) => p.isVisible("#tools")))).filter(Boolean).length, 1);
      stage = "draw " + j;
      const observer = ps[(who + 1) % n];
      assert.ok(!(await observer.textContent("#task")).includes("Draw " + word));
      if (j === 0 || j === 1) {
        const r = await a.locator("#paper").boundingBox();
        const xy = (x, y) => [r.x + r.width * x, r.y + r.height * y];
        await a.tap(".c5");
        if (n >= 4) assert.equal(await observer.locator("#scoreboard .my-team").count(), 1);
        for (let k = 0; k < 3; k++) {
          const offset = 0.3 + k * 0.19;
          await a.mouse.move(...xy(offset, 0.2));
          await a.mouse.down();
          await a.mouse.move(...xy(offset + 0.08, 0.6), { steps: 8 });
          await a.mouse.move(...xy(offset - 0.08, 0.55), { steps: 8 });
          await a.mouse.up();
        }
        await observer.waitForFunction(() =>
          document
            .querySelector("#paper")
            .getContext("2d")
            .getImageData(0, 0, 1000, 720)
            .data.some((x, i) => i % 4 === 0 && x === 40),
        );

        if (j === 1) {
          await h.evaluate(() => window.sock.close());
          await h.waitForFunction(() => window.n === 2 && window.sock.readyState === 1);
          await h.waitForTimeout(650);
          await h.waitForFunction(() =>
            document
              .querySelector("#paper")
              .getContext("2d")
              .getImageData(0, 0, 1000, 720)
              .data.some((x, i) => i % 4 === 0 && x === 40),
          );
          await observer.waitForFunction(() =>
            document
              .querySelector("#paper")
              .getContext("2d")
              .getImageData(0, 0, 1000, 720)
              .data.some((x, i) => i % 4 === 0 && x === 40),
          );
          console.log("reconnected");
        }
      }
      stage = "guess " + j;
      if (j === 1 && n >= 4) {
        await a.click("#pass");
        await h.waitForFunction(() => document.querySelector("#task").textContent.includes("Last Splash"));
      }
      if (j < 2) {
        await Promise.all(
          ps.map((p) =>
            p.waitForFunction(
              (t) => document.querySelector("#task").textContent.includes("Last Splash") === t,
              j === 1 && n >= 4,
            ),
          ),
        );
        if (spoken) {
          for (const p of ps) {
            assert.ok(!(await p.isVisible("#guess")));
            assert.match(await p.textContent("#sub"), /Movie · [0-9]+ word/);
          }
          await a.click("#give");
        } else {
          const guesser = ps[(await Promise.all(ps.map((p) => p.isVisible("#guess")))).indexOf(true)];
          await guesser.fill("#guess", word);
          await guesser.click("#guess-form button");
        }
      } else await a.click("#give");
      await h.waitForSelector("#next");
      if (j === 0) {
        await observer.click("#save-sketch");
        const pending = observer.waitForEvent("download");
        await observer.click("#download");
        const file = await pending;
        assert.match(file.suggestedFilename(), /^Squigglekin-1-[a-z0-9-]+\.png$/i);
        assert.equal(await file.failure(), null);
        await observer.click("#close-art");
      }
      await h.click("#next");
      console.log("turn", j + 1);
    }
    stage = "results";
    await Promise.all(ps.map((p) => p.waitForSelector("#room-dialog.finale .scores")));
    await h.click("#view-art");
    assert.equal(await h.textContent("#art-count"), "Sketch 1 of 2");
    await h.click("#forward");
    assert.equal(await h.textContent("#art-count"), "Sketch 2 of 2");
    await h.click("#close-art");
    stage = "rematch";
    await Promise.all(others.map((p) => p.click("#room-rematch")));
    await h.click("#room-rematch");
    await Promise.all(ps.map((p) => p.waitForSelector("#groups")));
    assert.equal(errors.length, 0);
    h.once("dialog", (d) => d.accept());
    await h.click("#back");
    console.log("PASS", n);
  } catch (e) {
    console.error("Squigglekin smoke failed", stage, e.name);
    process.exitCode = 1;
  } finally {
    await b.close();
  }
}
run();
