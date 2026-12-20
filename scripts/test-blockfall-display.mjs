import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.BLOCKFALL_URL || "http://127.0.0.1:4197/games/blockfall/";
const arcade = new URL("../../index.html", base).href;
const browser = await chromium.launch({ channel: "chrome" });
const mobile = { hasTouch: true, isMobile: true, viewport: { width: 440, height: 772 } };
const errors = [];
function watch(p) {
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
}
async function select(p) {
  await p.goto(arcade);
  await p.click("#search-open");
  await p.fill("#search", "Blockfall");
  await p.locator("#search-results").getByText("Blockfall", { exact: true }).first().click();
  await p.waitForSelector("#stage[data-game=blockfall]");
}
async function check(p) {
  const result = await p.evaluate(() => {
    const problems = [];
    for (const el of document.querySelectorAll("#boardCanvas, .gesture-help, .hud, .side-stack, button")) {
      if (!el.offsetWidth || getComputedStyle(el).visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (
        r.bottom > innerHeight + 1 ||
        r.right > innerWidth + 1 ||
        r.x < 0 ||
        r.y < 0 ||
        (el.matches("button") && (!el.contains(hit) || r.width < 44 || r.height < 44))
      )
        problems.push(el.id || el.dataset.control || el.className);
    }
    const board = document.querySelector("#boardCanvas").getBoundingClientRect();
    if (
      Math.abs(board.width * 2 - board.height) > 1 ||
      board.bottom > document.querySelector(".touch-controls").getBoundingClientRect().top
    )
      problems.push("board");
    return { problems, width: board.width, height: innerHeight };
  });
  assert.deepEqual(result.problems, [], JSON.stringify(result));
  return result.width;
}
try {
  const p = await browser.newPage({
    ...mobile,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
  });
  watch(p);
  await p.addInitScript(() => {
    for (const name of ["fullscreenEnabled", "webkitFullscreenEnabled"])
      Object.defineProperty(document, name, { value: false });
  });
  await select(p);
  assert(await p.isVisible("#phone-tip"));
  assert.match(await p.getAttribute("#install-game", "href"), /blockfall\/app.html\?install=1$/);
  await p.tap("#phone-tip button");
  await p.goto(base);
  assert(!(await p.isVisible("#installTip")));
  for (const theme of ["modern", "gameboy", "eightbit"]) {
    await p.tap("[data-theme-choice=" + theme + "]");
    await p.tap("#startMode");
    for (const [width, height] of [
      [440, 772],
      [440, 860],
      [320, 568],
      [390, 844],
      [430, 932],
      [768, 1024],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(120);
      const w = await check(p);
      if (width === 440) assert(w >= 275, "preserve grid width");
      if (process.env.PREVIEW && theme === "modern" && width === 440)
        await p.screenshot({ path: process.env.PREVIEW + height + ".png" });
      const score = await p.innerText("#score");
      await p.setViewportSize({ width: height, height: width });
      await p.waitForSelector("#rotateNotice[open]");
      await p.setViewportSize({ width, height });
      await p.waitForSelector("#resumeGame");
      assert.equal(await p.innerText("#score"), score);
      await p.tap("#resumeGame");
    }
    if (theme === "modern") {
      await p.setViewportSize({ width: 440, height: 860 });
      await p.evaluate(() => {
        Object.defineProperty(visualViewport, "height", { value: 772, configurable: true });
        visualViewport.dispatchEvent(new Event("resize"));
      });
      await p.waitForFunction(
        () => document.querySelector(".gesture-help").getBoundingClientRect().bottom <= 772,
      );
      assert((await check(p)) >= 275);
    }
    await p.reload();
  }
  await p.close();
  const a = await browser.newPage(mobile);
  watch(a);
  await a.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await a.goto(base + "app.html");
  assert(!(await a.isVisible(".app-bar")));
  const app = a.frameLocator("#app-game");
  await app.locator("#startMode").tap();
  assert(!(await app.locator("#screenMode").isVisible()));
  await check(a.frames()[1]);
  await a.close();

  const d = await browser.newPage();
  watch(d);
  await select(d);
  await d.click("#expand-game");
  await d.waitForFunction(() => document.fullscreenElement?.id === "game-host");
  const game = d.frameLocator("#game-host iframe");
  await game.locator("#startMode").click();
  await game.locator("#boardCanvas").click();
  await d.keyboard.press("Space");
  await d.waitForFunction(
    () =>
      Number(
        document.querySelector("#game-host iframe").contentDocument.querySelector("#score").textContent,
      ) > 0,
  );
  const score = await game.locator("#score").innerText();
  await d.evaluate(() => document.exitFullscreen());
  await d.click("#expand-again");
  await d.waitForFunction(() => !!document.fullscreenElement);
  assert.equal(await game.locator("#score").innerText(), score);
  await d.evaluate(() => document.exitFullscreen());
  d.once("dialog", (dialog) => dialog.accept());
  await d.click("#exit-game");
  assert.equal(await d.locator("#game-host iframe").count(), 0);
  await d.goto(base);
  await d.click("#screenMode");
  await d.waitForFunction(() => !!document.fullscreenElement);
  await d.click("#screenMode");
  await d.waitForFunction(() => !document.fullscreenElement);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: portrait sizing, rotation recovery, Home Screen, install tip, launcher fullscreen and re-entry.",
  );
} finally {
  await browser.close();
}
