// LAN only. Uses a private room, 3–12 isolated browser sessions, and one host reconnection.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
async function run() {
  const n = Number(process.argv[2] || 4);
  if (!Number.isInteger(n) || n < 3 || n > 12) throw Error("Use 3–12 participants");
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
    await h.click("#multiplayer-filter");
    await h.click("[data-slug=mindtwins].game-tile");
    await h.click("#host-room");
    await h.fill("#room-name", people[0]);
    await h.click("#room-share");
    const link = await h.evaluate(() => window.invite);
    assert.ok(link?.includes("mindtwins"));
    stage = "join";
    const others = await Promise.all(
      Array.from({ length: n - 1 }, async (_, j) => {
        const p = await fresh(j + 1);
        await p.goto(link);
        await p.fill("#room-name", people[j + 1]);
        return p;
      }),
    );
    for (const p of others) await h.getByRole("button", { name: "Allow", exact: true }).first().click();
    await Promise.all(others.map((p) => p.click("#room-ready")));
    await h.click("#room-ready");
    stage = "setup";
    await h.selectOption("#goal", "15");
    if (n > 4) await h.selectOption("#reveal", "Together");
    await others[0].waitForFunction(() => document.querySelector("#goal").value === "15");
    await h.click("#begin");
    const answer = async (p, w) => {
      await p.fill("#word", w);
      await p.tap("#lock");
    };
    for (let round = 1; round <= 4; round++) {
      stage = "write " + round;
      await answer(others[0], round === 1 ? "leomn" : "lemon");
      await h.waitForFunction(() => document.querySelector("#clock").textContent.startsWith("1 /"));
      assert(!/leomn|lemon/i.test(await h.innerText("#matches")));
      if (round === 2 && n === 4) {
        stage = "host recovery";
        await h.reload();
        await h.waitForFunction(() => document.querySelector("#clock").textContent.startsWith("1 /"));
      }
      await Promise.all([answer(h, "lemon"), ...others.slice(1).map((p) => answer(p, "orange"))]);
      stage = "review " + round;
      if (round === 1) await h.tap("#suggest button");
      await h.getByRole("button", { name: "Confirm scores" }).click();
      stage = "scores " + round;
      await Promise.all(
        ps.map((p) =>
          p.waitForFunction(
            (points) =>
              document.querySelectorAll("#scores li").length === points[1] &&
              document.querySelector("#scores b").textContent === String(points[0]),
            [round * 4, n],
          ),
        ),
      );
      if (round < 4) await h.getByRole("button", { name: "Next prompt" }).click();
    }
    stage = "rematch";
    for (const p of [...others, h]) {
      await p.getByRole("button", { name: "Rematch lobby" }).click();
      await p.tap("#room-rematch");
    }
    await Promise.all(ps.map((p) => p.waitForSelector("#settings", { state: "visible" })));
    if (n === 3) {
      stage = "timer";
      await h.selectOption("#seconds", "15");
      await h.click("#begin");
      await answer(h, "cake");
      await others[1].reload();
      await others[1].waitForSelector("#word");
      await h.getByRole("button", { name: "Confirm scores" }).waitFor({ timeout: 24000 });
      for (const p of ps) await p.getByText("Passed", { exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(n, "seats passed through rematch");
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
