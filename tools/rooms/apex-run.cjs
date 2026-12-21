// Explicit dev smoke. Use two independent clients and real elapsed time.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const url = "https://dev.jasondaemon.net/Daemoncade/games/apex-run/";
(async () => {
  const browser = await chromium.launch({
    channel: "chrome",
    args: [
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
      "--disable-backgrounding-occluded-windows",
      "--disable-audio-output",
    ],
  });
  const count = Number(process.argv[2] || 2);
  assert.ok(Number.isInteger(count) && count >= 2 && count <= 8);
  const pages = [],
    errors = [];
  const cup = process.env.APEX_CUP === "1";
  async function player(query) {
    const p = await browser.newPage({
      viewport: { width: 844, height: 390 },
      hasTouch: true,
      isMobile: true,
    });
    pages.push(p);
    p.setDefaultTimeout(40000);
    p.on("pageerror", (e) => errors.push(e.name));
    if (count > 2) await p.addInitScript(() => localStorage.setItem("apex-run:quality:v1", "low"));
    await p.goto(url + "?room=" + query);
    return p;
  }
  try {
    const host = await player("host");
    const code = (await host.innerText("#room-invite")).replace(" ", "");
    await host.fill("#room-name", "Comet");
    for (let i = 1; i < count; i++) {
      const p = await player("join#invite=" + code);
      await host.getByText("Allow", { exact: true }).click();
      await p.fill("#room-name", "Pilot" + i);
      await p.click("#room-ready");
    }
    await host.click("#room-ready");
    await host.selectOption("#duration", "60");
    if (cup) await host.selectOption("#rounds", "3");
    await host.click("#launch");
    await Promise.all(
      pages.map((p) =>
        p.waitForFunction(
          () =>
            document.querySelector("#clock").innerText.includes("s  ·") ||
            document.querySelector("#clock").innerText.includes("s ·"),
          null,
          { timeout: 100000 },
        ),
      ),
    );
    for (const p of pages) await p.keyboard.down("ArrowUp");
    await Promise.all(pages.map((p) =>
      p.frameLocator("#world").locator("#speed").filter({hasText:/^[1-9][0-9][0-9]$/}).waitFor()
    ));
    await host.waitForFunction(
      () =>
        document.querySelector("#board").textContent.includes(".250s") ||
        /\d+\.\d+s/.test(document.querySelector("#board").textContent),
    );
    console.log(count, "clients racing, finish registered");
    for (const p of pages) await p.keyboard.up("ArrowUp");
    await Promise.all(
      pages.map((p) => p.waitForSelector("#room-rematch", { timeout: cup ? 300000 : 80000 })),
    );
    const titles = await Promise.all(pages.map((p) => p.innerText("#room-title")));
    assert.equal(new Set(titles).size, 1);
    for (const p of pages.slice(1)) await p.click("#room-rematch");
    await host.click("#room-rematch");
    await host.waitForSelector("#launch");
    await host.click("#leave");
    assert.deepEqual(errors, []);
    console.log("Results and same-room rematch passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.split("\n")[0]);
  process.exitCode = 1;
});
