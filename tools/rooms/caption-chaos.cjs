// LAN only. Uses a private room, 3–12 isolated browser sessions, and one host reconnection.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = "https://dev.jasondaemon.net/Daemoncade/";
async function run() {
  const n = Number(process.argv[2] || 3);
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
    await h.uncheck("#show-beta", { force: true });
    await h.click("#multiplayer-filter");
    await h.click("[data-slug=caption-chaos].game-tile");
    await h.click("#host-room");
    await h.fill("#room-name", people[0]);
    await h.click("#room-share");
    const link = await h.evaluate(() => window.invite);
    assert.ok(link?.includes("caption-chaos"));
    const code = await h.innerText("#room-invite");
    stage = "join";
    const others = await Promise.all(
      Array.from({ length: n - 1 }, async (_, j) => {
        const p = await fresh(j + 1);
        if (j === 0) {
          await p.goto(base + "games/caption-chaos/?room=join");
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
    await h.selectOption("#time", "0");
    await h.tap("#start");
    for (let round = 1; round <= 5; round++) {
      stage = "writing " + round;
      await h.fill("#caption", "A very funny day");
      await others[0].fill("#caption", "Found the snacks");
      await others[0].tap("#lock");
      await h.waitForFunction(() => document.querySelector(".count")?.textContent.startsWith("1 of"));
      assert(!(await h.innerText("#scene")).includes("Found the snacks"));
      assert.equal(await h.inputValue("#caption"), "A very funny day");
      if (n === 3 && round === 1) {
        stage = "restore";
        await others[0].reload();
        await others[0].getByText("Locked in!").waitFor();
        await h.reload();
        await h.fill("#caption", "A very funny day");
      }
      await h.tap("#lock");
      await Promise.all(
        others.slice(1).map(async (p, i) => {
          await p.fill("#caption", "Finally Friday " + i);
          await p.tap("#lock");
        }),
      );
      stage = "reveal " + round;
      const seen = new Set();
      for (let j = 0; j < n; j++) {
        await h.getByText("Caption " + (j + 1) + " of " + n, { exact: true }).waitFor();
        seen.add(await h.textContent("figcaption"));
        await h.tap("#next");
      }
      assert.equal(seen.size, n);
      stage = "vote " + round;
      await Promise.all(
        ps.map(async (p, i) => {
          await p.waitForSelector(".pick");
          assert.equal(await p.locator(".pick:disabled").count(), 1);
          await p.getByRole("button", { name: i === 0 ? /Found the snacks/ : /A very funny day/ }).tap();
          await p.tap("#lock");
        }),
      );
      stage = "results " + round;
      await Promise.all(
        ps.map(async (p) => {
          await p.getByText("Iris wins the round!", { exact: true }).waitFor();
          await p.tap("#scores");
          assert.equal(
            await p.textContent("#list .rank:first-child b"),
            ((n * 100 + 250) * (round === 5 ? 6 : round)).toLocaleString("en-US"),
          );
          await p.tap("#board button");
        }),
      );
      await h.tap("#next");
    }
    stage = "gallery";
    for (const p of ps) {
      await p.waitForSelector("#again");
      assert.equal(await p.locator(".save").count(), 5);
    }
    await Promise.all(ps.map((p) => p.tap("#again")));
    await h.waitForSelector("#start");
    assert.deepEqual(errors, []);
    console.log(n, "players passed through anonymous scoring and rematch");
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
