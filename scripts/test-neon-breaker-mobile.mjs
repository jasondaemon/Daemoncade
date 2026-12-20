// Playwright injects a probe into this response only. The shipped game has no test bridge.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.NEON_URL || "http://127.0.0.1:18159/games/neon-breaker/";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const mobile = { isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } };
async function open(options, install = false) {
  const p = await browser.newPage(options);
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/neon-breaker/game.js*", async (r) => {
    const response = await r.fetch();
    const body = (await response.text()).replace(
      "scene = this;",
      "scene = this; window.probe = {s:scene, pointer:()=>owner};",
    );
    await r.fulfill({ response, body });
  });
  if (install) await p.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  return p;
}
async function ready(p) {
  await p.waitForSelector("#options:enabled");
}
async function state(p, name) {
  await p.waitForFunction((n) => window.probe?.s.runState === n, name);
}
async function check(p) {
  const failures = await p.evaluate(() => {
    const failed = [];
    for (const n of document.querySelectorAll("canvas,button:not([hidden]),select")) {
      if (
        !n.offsetWidth ||
        n.closest("[inert]") ||
        (n.closest(".controls") && !document.querySelector("#settings-panel").hidden)
      )
        continue;
      const r = n.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (
        r.x < -1 ||
        r.y < -1 ||
        r.bottom > innerHeight + 1 ||
        r.right > innerWidth + 1 ||
        (n.matches("button,select") && (!n.contains(hit) || r.width < 44 || r.height < 44)) ||
        (n.matches("canvas") && Math.abs(r.width / r.height - 9 / 16) > 0.005)
      )
        failed.push([n.id, r.toJSON()]);
    }
    return failed;
  });
  assert.deepEqual(failures, []);
}
try {
  const p = await open(mobile);
  await p.goto(base);
  await ready(p);
  await p.tap("#start");
  await state(p, "playing");
  await p.waitForSelector("#steer");
  // A toolbar-only transition changes the visual viewport, not window.innerHeight.
  await p.evaluate(() => {
    Object.defineProperty(visualViewport, "height", { value: 635, configurable: true });
    visualViewport.dispatchEvent(new Event("resize"));
  });
  await p.waitForFunction(
    () => Math.abs(document.querySelector("canvas").getBoundingClientRect().width - (635 * 9) / 16) < 1,
  );
  await p.evaluate(() => {
    delete visualViewport.height;
    visualViewport.dispatchEvent(new Event("resize"));
  });
  await p.waitForFunction(() => document.querySelector("canvas").getBoundingClientRect().width > 389);
  await p.waitForSelector("#steer");
  const c = await p.context().newCDPSession(p);
  const touch = (type, ...touchPoints) => c.send("Input.dispatchTouchEvent", { type, touchPoints });
  const one = { x: 65, y: 815, id: 1 },
    two = { x: 310, y: 580, id: 2 };
  await touch("touchStart", one);
  await p.waitForFunction(() => probe.s.paddle.x < 130 && !probe.s.balls.getChildren()[0].getData("stuck"));
  await touch("touchStart", one, two);
  assert(await p.evaluate(() => probe.s.targetX < 130));
  await touch("touchMove", { ...one, x: 355 }, two);
  await p.waitForFunction(() => probe.s.paddle.x > 395);
  await touch("touchCancel");
  assert.equal(await p.evaluate(() => probe.pointer()), null);
  assert.equal(
    await p.evaluate(() =>
      document
        .querySelector("canvas")
        .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })),
    ),
    false,
  );
  await p.evaluate(() => {
    probe.s.wideUntil = probe.s.time.now + 9000;
  });
  await p.tap("#pause");
  await state(p, "paused");
  const power = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("jasondaemon.neon-breaker.run.v1")).powers.wide);
  const remaining = await power();
  assert(remaining > 0);
  await p.reload();
  await ready(p);
  await state(p, "paused");
  await p.waitForTimeout(400);
  await p.evaluate(() => probe.s.saveRun());
  assert.equal(await power(), remaining);
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [440, 772],
    [768, 1024],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    await check(p);
    await p.tap("#start");
    await state(p, "playing");
    await check(p);
    await p.tap("#options");
    await state(p, "settings");
    await check(p);
    await p.tap("#close-settings");
    await state(p, "paused");
    await p.tap("#start");
    await state(p, "playing");
    await p.setViewportSize({ width: height, height: width });
    await p.waitForSelector("#rotate[open]");
    await state(p, "paused");
    const snapshot = () =>
      p.evaluate(() => [probe.s.score, probe.s.lives, probe.s.paddle.x, probe.s.balls.getChildren()[0]?.y]);
    const before = await snapshot();
    await p.setViewportSize({ width, height });
    await p.waitForSelector("#start");
    await p.waitForTimeout(250);
    assert.deepEqual(await snapshot(), before);
    console.log(width, height, "fit and rotation passed");
  }
  await p.tap("#start");
  await touch("touchStart", { x: 100, y: 510, id: 3 });
  await p.evaluate(() => dispatchEvent(new Event("blur")));
  await state(p, "paused");
  assert.equal(await p.evaluate(() => probe.pointer()), null);
  await touch("touchEnd");
  await p.tap("#start");
  await p.evaluate(() => probe.s.finishLevel());
  await state(p, "level");
  await p.tap("#start");
  await state(p, "playing");
  assert.equal(await p.evaluate(() => probe.s.level), 2);
  await p.evaluate(() => probe.s.finishRun());
  await state(p, "over");
  await check(p);
  await p.tap("#campaign");
  await state(p, "playing");
  assert.equal(await p.evaluate(() => probe.s.level), 2);
  await p.evaluate(() => probe.s.finishRun());
  await p.tap("#start");
  await state(p, "playing");
  assert.equal(await p.evaluate(() => probe.s.level), 1);
  await p.close();
  const app = await open(mobile, true);
  await app.goto(base + "app.html");
  const frame = app.frames()[1];
  await ready(frame);
  assert(!(await app.isVisible(".app-bar")));
  await frame.tap("#start");
  await state(frame, "playing");
  await app.evaluate(() => dispatchEvent(new Event("pagehide")));
  await state(frame, "paused");
  await app.close();
  const d = await open({ viewport: { width: 1366, height: 800 } });
  await d.goto(new URL("../../index.html", base).href);
  await d.click("#search-open");
  await d.fill("#search", "Neon Breaker");
  await d.locator("#search-results").getByText("Neon Breaker", { exact: true }).first().click();
  if (!d.url().includes("/neon-breaker/")) await d.click("#play");
  await ready(d);
  await d.click("#options");
  await d.click("#fullscreen");
  await d.waitForFunction(() => !!document.fullscreenElement);
  await d.click("#fullscreen");
  await d.waitForFunction(() => !document.fullscreenElement);
  await d.click("#close-settings");
  await d.click("#start");
  await state(d, "playing");
  await d.keyboard.down("ArrowLeft");
  await d.waitForFunction(() => probe.s.paddle.x < 195);
  await d.keyboard.up("ArrowLeft");
  await d.keyboard.press("Space");
  const r = await d.locator("canvas").boundingBox();
  await d.mouse.move(r.x + r.width * 0.85, r.y + r.height * 0.65);
  await d.waitForFunction(() => probe.s.paddle.x > 385);
  await d.keyboard.press("p");
  await state(d, "paused");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: steering, cancellation, power recovery, settings, sectors, replay, app suspension, arcade, desktop and fullscreen.",
  );
} finally {
  if (errors.length) console.error(errors);
  await browser.close();
}
