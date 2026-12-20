// Run against dev, or a loopback relay on 18152 + scripts/serve.sh 18151.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const local = process.argv.includes("--local");
const base = local ? "http://127.0.0.1:18152/" : "https://dev.jasondaemon.net/Daemoncade/";
let step = "start";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const pair = process.argv.includes("--pair");
    for (const slug of pair ? ["snake", "orbit-run"] : ["paddle-duel", "spacefighter", "canyon-crawler"]) {
      const errors = [];
      async function page(width) {
        const p = await browser.newPage({
          viewport: { width, height: width === 320 ? 568 : 844 },
          isMobile: true,
          hasTouch: true,
        });
        p.setDefaultTimeout(8000);
        p.on("pageerror", (e) => errors.push(e.name));
        if (local) await p.context().grantPermissions(["local-network-access"], { origin: base });
        if (local)
          await p.route("**/*", async (route) => {
            const u = new URL(route.request().url());
            if (u.pathname === "/") return route.fulfill({ contentType: "text/html", body: "Arcade" });
            if (u.pathname.startsWith("/ws/")) return route.continue();
            if (u.pathname.endsWith("environment.mjs"))
              return route.fulfill({
                contentType: "text/javascript",
                body: 'export const isRoomOrigin=x=>x==="http://127.0.0.1:18152"',
              });
            u.port = "18151";
            const response = await route.fetch({ url: u.href });
            if (route.request().resourceType() === "document")
              return route.fulfill({
                response,
                body: (await response.text()).replace(
                  "connect-src 'self'",
                  "connect-src 'self' ws://127.0.0.1:18152",
                ),
              });
            await route.fulfill({ response });
          });
        await p.addInitScript(() =>
          Object.defineProperty(navigator, "share", { value: async (data) => (window.link = data.url) }),
        );
        return p;
      }
      const h = await page(390),
        g = await page(320);
      step = slug + " create";
      await h.goto(base + "games/" + slug + "/?room=host");
      await h.fill("#room-name", "River");
      await h.click("#room-share");
      step = slug + " share";
      await g.goto(await h.evaluate(() => window.link));
      await h.getByRole("button", { name: "Allow", exact: true }).click();
      await g.fill("#room-name", "Sky");
      await g.tap("#room-ready");
      await h.tap("#room-ready");
      step = slug + " play";
      await g.waitForFunction(
        () =>
          document.getElementById("play").textContent.includes("Pause") &&
          document.getElementById("left").textContent.includes("River"),
      );
      await h.waitForFunction(() => document.getElementById("right").textContent.includes("Sky"));
      await g.tap("#screen", { position: { x: 40, y: 105 } });
      if (slug === "spacefighter") {
        await g.tap("#pad button:first-child");
        await g.waitForFunction(() => document.querySelector("#pad button").textContent.endsWith("4"));
      }
      step = slug + " pause";
      await g.tap("#play");
      await h.waitForFunction(() => document.querySelector("#play").textContent.includes("Resume"));
      step = slug + " reconnect";
      await g.reload();
      await g.waitForSelector("#play");
      await g.waitForFunction(
        () =>
          document.querySelector("#play").textContent.includes("Resume") &&
          !document.querySelector("#play").disabled,
      );
      await h.tap("#play");
      await g.waitForFunction(() => document.querySelector("#play").textContent.includes("Pause"));
      if (slug === "snake") {
        // A remote upward turn takes the guest into the top wall before the host reaches the right wall.
        await g.tap("#pad button:nth-child(2)");
        await h.waitForSelector("#room-rematch", { timeout: 12000 });
        assert.equal(await h.textContent("#room-title"), "You win!");
        assert.match(await g.textContent("#room-title"), /River wins/);
      }
      if (slug === "paddle-duel" || pair) {
        step = slug + " result";
        await h.waitForSelector("#room-rematch", { timeout: 90000 });
        await g.tap("#room-rematch");
        await h.tap("#room-rematch");
        step = slug + " rematch";
        await g.waitForFunction(
          () =>
            document.querySelector("#one").textContent === "00" &&
            !document.querySelector("#room-dialog").open,
        );
      }
      step = slug + " exit";
      await h.tap("#options");
      h.once("dialog", (d) => d.accept());
      await h.tap("#reset");
      await g.waitForSelector("#room-dialog[open]");
      assert.deepEqual(errors, []);
      await h.close();
      await g.close();
      console.log(slug, "passed");
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(step, e.name);
  process.exitCode = 1;
});
