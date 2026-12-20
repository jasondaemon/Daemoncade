const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18151/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ isMobile: true, hasTouch: true });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 70));
    });
    p.setDefaultTimeout(4500);
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, ...touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    const broken = [];
    async function layout(g, w, h) {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const issue = await p.evaluate(() => {
        const bad = [];
        if (
          document.documentElement.scrollWidth > innerWidth ||
          document.documentElement.scrollHeight > innerHeight + 1
        )
          bad.push("overflow");
        for (const el of document.querySelectorAll("#screen,nav button,#pad button,#meter")) {
          const b = el.getBoundingClientRect();
          if (
            b.x < 0 ||
            b.right > innerWidth ||
            b.top < 0 ||
            b.bottom > innerHeight ||
            (el.tagName === "BUTTON" && (b.height < 44 || b.width < 44))
          )
            bad.push(el.id || el.textContent);
        }
        return bad;
      });
      if (issue.length) broken.push([g, w, h, issue]);
    }
    for (const g of "paddle-duel spacefighter canyon-crawler chilopodophobia snake missiles-away road-hopper orbit-run".split(
      " ",
    )) {
      await p.goto(base + "games/" + g + "/");
      await p.waitForSelector("#screen");
      for (const [w, h] of [
        [320, 568],
        [390, 844],
        [430, 932],
        [768, 1024],
        [320, 510],
      ]) {
        await layout(g, h, w);
        await layout(g, w, h);
      }
      await p.tap("#play");
      await p.waitForSelector("#screen");
      const b = await p.locator("#screen").boundingBox();
      const a = { x: b.x + b.width / 3, y: b.y + b.height / 2, id: 1 };
      await touch("touchStart", a);
      await touch("touchMove", { ...a, y: a.y - 40 });
      await touch("touchCancel");
      assert(
        await p.evaluate(
          () =>
            !document
              .querySelector("#screen")
              .dispatchEvent(new Event("contextmenu", { bubbles: true, cancelable: true })),
        ),
      );
      await p.keyboard.press("ArrowRight");
      await p.keyboard.press("p");
      await p.waitForSelector("#banner:not([hidden])");
      await p.tap("#play");
      await p.evaluate(() => window.dispatchEvent(new Event("blur")));
      await p.waitForFunction(() => document.querySelector("#message").textContent === "Paused");
      await p.tap("#options");
      p.once("dialog", (d) => d.accept());
      await p.tap("#reset");
      if (await p.locator("#mode option[value=local]").count()) {
        await p.selectOption("#mode", "local");
        await p.tap("#close");
        await layout(g + " local", 320, 568);
        await layout(g + " local", 568, 320);
        await p.tap("#play");
        const rect = await p.locator("#screen").boundingBox();
        const left = { x: rect.x + 22, y: rect.y + 36, id: 1 },
          right = { x: rect.x + rect.width - 22, y: rect.y + 45, id: 2 };
        await touch("touchStart", left, right);
        await touch("touchMove", { ...left, y: left.y + 52 }, { ...right, y: right.y + 63 });
        await touch("touchEnd");
      }
      console.log(g, "checked");
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(broken, []);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
