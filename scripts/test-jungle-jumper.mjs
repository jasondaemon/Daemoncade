import { steer } from "./jungle-pilot.mjs";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const base = process.env.JUNGLE_URL || "http://127.0.0.1:4174/games/jungle-jumper/";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(6500);
  await page.goto(base);
  await page.locator("#actions button").first().tap();
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
    [768, 1024],
  ]) {
    await page.setViewportSize({ width, height });
    await page.locator("#rotate").waitFor({ state: "visible" });
    await page.setViewportSize({ width: height, height: width });
    await page.getByText("Resume", { exact: true }).tap();
    assert.ok(
      await page.evaluate(() =>
        [...document.querySelectorAll("button")]
          .filter((b) => b.offsetWidth)
          .every((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.width >= 44 &&
              r.height >= 44 &&
              r.top >= 0 &&
              r.left >= 0 &&
              r.bottom <= innerHeight &&
              r.right <= innerWidth
            );
          }),
      ),
    );
  }
  assert.ok(await page.locator("#action").isDisabled());
  await page.locator("#shoot").tap();
  await page.waitForFunction(() => document.querySelector("#task").textContent.includes("1/5"));
  const client = await page.context().newCDPSession(page);
  const pt = async (selector, id) => {
    const r = await page.locator(selector).boundingBox();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
  };
  const r = await pt("[data-key=right]", 1),
    j = await pt("#jump", 2);
  const send = (type, ...touchPoints) => client.send("Input.dispatchTouchEvent", { type, touchPoints });
  await send("touchStart", r);
  await send("touchStart", r, j);
  await page.waitForFunction(() => document.querySelectorAll("button.down").length === 2);
  await send("touchEnd", r);
  await page.waitForFunction(() => document.querySelectorAll("button.down").length === 1);
  await send("touchCancel");
  await page.waitForFunction(() => !document.querySelector("button.down"));
  await send("touchStart", r);
  await send("touchMove", { ...r, y: 120 });
  await send("touchEnd");
  await page.locator("#pause").tap();
  await page.getByText("Leave trail").tap();
  await page.getByText("Arcade", { exact: true }).tap();
  await page.keyboard.down("ArrowRight");
  await page.getByText("Play again").waitFor({ timeout: 25000 });
  await page.keyboard.up("ArrowRight");
  await page.getByText("Play again").tap();
  await page.waitForFunction(() => document.getElementById("clock").textContent.includes("♥ 3"));
  // Resume at the flag before the gap and cross it using touch only.
  await page.evaluate(() => localStorage.removeItem("emerald2.journal"));
  await page.evaluate(() => localStorage.setItem("emerald2.trail", JSON.stringify({ camp: 80, found: [] })));
  await page.reload();
  await page.getByText("Classic", { exact: true }).tap();
  await page.getByText("Continue", { exact: true }).tap();
  const move = await pt("[data-key=right]", 1),
    action = await pt("#action", 2);
  await send("touchStart", move);
  await send("touchStart", move, action);
  await send("touchEnd", action);
  await page.waitForFunction(() => document.getElementById("action").disabled);
  await page.waitForFunction(() => parseFloat(document.getElementById("progress").style.width) > 57.4, null, {
    timeout: 5800,
  });
  await send("touchEnd");
  await page.goto(base + "app.html");
  await page.frameLocator("#app-game").getByText("Classic", { exact: true }).tap();
  await page.frameLocator("#app-game").getByText("Continue", { exact: true }).waitFor();
  console.log(
    "Phone and tablet rotation, touch capture, cancellation, retry and Home Screen wrapper passed.",
  );
  // Start unlocked trails via a throwaway browser profile. Use real simultaneous
  // pointers for movement, sliding, diving and climbing.
  for (const [stage, verb, target] of [
    [2, "Slide", 13],
    [4, "Dive", 12],
    [5, "Climb", 7.3],
  ]) {
    await page.evaluate(
      (n) =>
        localStorage.setItem(
          "emerald2.lostKingdom",
          JSON.stringify({
            entries: Array.from({ length: n }, () => ({ best: 100 })),
          }),
        ),
      stage,
    );
    await page.goto(base);

    await page.getByText("Continue", { exact: true }).tap();
    const arrow = await pt("[data-key=right]", 1),
      button = await pt(verb === "Climb" ? "#up" : "#slide", 2);
    await send("touchStart", arrow);
    if (verb === "Climb")
      await page.waitForFunction(() => document.querySelector("#hint").textContent.includes("▲"));
    else if (verb === "Dive")
      await page.waitForFunction(() => document.querySelector("#slide").textContent === "Dive");
    else
      await page.waitForFunction(() => document.querySelector("#hint").textContent.includes("Deadly spikes"));
    await send("touchStart", arrow, button);
    if (verb === "Climb")
      await page.waitForFunction(() => document.querySelector("#hint").textContent.includes("Jump to leave"));
    if (verb === "Climb")
      await page.waitForFunction(
        () => !document.querySelector("#hint").textContent.includes("Jump to leave"),
      );
    await send("touchEnd", button);
    await page.waitForFunction(
      (n) => parseFloat(document.getElementById("progress").style.width) > n,
      target,
    );
    await send("touchEnd");
    await page.locator("#pause").tap();
    assert.equal(
      await page.evaluate(
        (i) => JSON.parse(localStorage.getItem("emerald2.lostKingdom")).saves[i].falls,
        stage,
      ),
      0,
    );
  }
  console.log("Slide, Dive and Climb passed with concurrent touch controls.");
  await page.close();
  const tall = await browser.newPage({ viewport: { width: 800, height: 1060 } });
  tall.on("pageerror", (e) => errors.push(e.message));
  await tall.route("**/jungle-jumper/forest.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        /avatar\.visible = [^;]+;/,
        "$& window.heroVisible = avatar.visible;",
      ),
    });
  });
  await tall.goto(base);
  await tall.getByText("Adventure", { exact: true }).click();
  await tall.keyboard.down("ArrowRight");
  await tall.waitForFunction(() => parseFloat(document.querySelector("#progress").style.width) > 2);
  await tall.keyboard.up("ArrowRight");
  for (const [width, height] of [
    [1318, 1036],
    [800, 800],
    [640, 960],
  ]) {
    await tall.setViewportSize({ width, height });
    assert.ok(await tall.locator("#rotate").isHidden());
    assert.ok(await tall.locator("#stats").isVisible());
    const field = await tall.locator("canvas").boundingBox();
    assert.ok(field.width > field.height && Math.abs(field.y * 2 + field.height - height) < 2);
  }
  for (let death = 0; death < 2; death++) {
    await tall.keyboard.down("ArrowRight");
    await tall.waitForFunction(() => window.heroVisible === false, null, { timeout: 6000 });
    await tall.keyboard.up("ArrowRight");
    await tall.waitForFunction(
      () => window.heroVisible && !document.querySelector("#hint").textContent.includes("Back to the flag"),
      null,
      { timeout: 2000 },
    );
  }
  await tall.keyboard.press("Escape");
  await tall.getByText("Resume", { exact: true }).click();
  await tall.close();
  console.log("Desktop portrait, square and landscape play passed.");
  // Drive the same input handlers and animation loop on a controlled clock.
  // Only the test browser gets a read-only position probe, never the shipped game.
  const desktop = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  desktop.on("pageerror", (e) => errors.push(e.message));
  await desktop.route("**/jungle-jumper/game.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()) + "\nwindow.trailProbe=()=>({...state});",
    });
  });
  await desktop.addInitScript(() => {
    let id = 0;
    const frames = new Map();
    window.requestAnimationFrame = (f) => {
      frames.set(++id, f);
      return id;
    };
    window.cancelAnimationFrame = (i) => frames.delete(i);
    window.stepFrames = (t) => {
      const jobs = [...frames.values()];
      frames.clear();
      jobs.forEach((f) => f(t));
    };
  });
  await desktop.goto(base);
  await desktop.getByText("Classic", { exact: true }).click();
  for (const mode of ["arcade", "expedition"]) {
    for (let level = 0; level < 5; level++) {
      const result = await desktop.evaluate(
        ({ level, mode }) => {
          document.querySelectorAll("#actions button")[level === 0 && mode === "arcade" ? 1 : 0].click();
          const startLives = trailProbe().lives;
          const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
          const { ground, snakes, bloom, vine } = trailProbe().trail;
          const jumps =
            level === 0
              ? [
                  7.3, 13.2, 19, 30.3, 55, 62.8, 68.8, 72.3, 93.3, 100.2, 107, 112.4, 129.2, 137.2, 145.7,
                  154.4,
                ]
              : ground
                  .slice(0, -1)
                  .filter(([, b, , kind]) => kind !== "spring" && b !== bloom)
                  .map(([, b, , kind]) => b - (kind === "wind" ? 1.4 : 1))
                  .concat(snakes.map((x) => x - 2.55))
                  .sort((a, b) => a - b);
          let time = performance.now(),
            held = false;
          key("ArrowRight", true);
          for (let i = 0; i < 1500; i++) {
            const s = trailProbe();
            if (s.status !== "play" || s.falls) break;
            if ((s.standing && held) || (s.swing && s.x > vine + 3)) {
              key("Space", false);
              held = false;
            }
            if (s.standing && s.x >= jumps[0]) {
              key("Space", true);
              held = true;
              jumps.shift();
            }
            if (s.x >= bloom - 3 && !s.awake) {
              key("KeyE", true);
              key("KeyE", false);
            }
            stepFrames((time += 1000 / 30));
          }
          return [
            trailProbe().status,
            trailProbe().x,
            document.getElementById("info").textContent,
            trailProbe().level,
            trailProbe().mode,
            startLives,
            document.querySelector("#actions button").textContent,
          ];
        },
        { level, mode },
      );
      console.log(result);
      assert.equal(result[0], "won", JSON.stringify(result));
      assert.equal(result[3], level);
      assert.equal(result[4], mode);
      if (level < 4) assert.equal(result[6], "Next trail");
      if (mode === "arcade") assert.equal(result[5], Math.min(3 + level, 5));
      if (mode === "arcade" && level === 4) assert.match(result[2], /15 \/ 15 relics/);
      else assert.match(result[2], /3 \/ 3 relics/);
    }
    await desktop.reload();
    await desktop.getByText("Classic", { exact: true }).click();
    if (mode === "arcade") {
      assert.equal(await desktop.evaluate(() => localStorage.getItem("emerald2.journal")), null);
      assert.match(await desktop.locator("#actions").innerText(), /best/i);
    }
  }
  assert.match(await desktop.locator("#info").textContent(), /Sun Crown/);
  await desktop.getByText("Trail map", { exact: true }).evaluate((b) => b.click());
  assert.equal(await desktop.locator("#routes button:enabled").count(), 5);
  // Run the full story on a controlled 30 Hz clock. Keep the actual gate and
  // end-screen WebGL draws, skipping intermediate repaints in this long test.
  const runner = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  runner.on("pageerror", (e) => errors.push(e.message));
  await runner.route("**/jungle-jumper/game.js*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body:
        (await response.text()).replace("render?.(", "if(!dt)render?.(") +
        "\nwindow.runGate=()=>({state,screen,loop,journeyState,setKey,release,now:last});",
    });
  });
  await runner.addInitScript(() => {
    window.requestAnimationFrame = () => 1;
  });
  await runner.addInitScript({ content: "const width=36; window.steer=" + steer.toString() });
  await runner.goto(base);
  const tap = async (name) => runner.getByText(name, { exact: true }).evaluate((el) => el.click());
  await tap("Adventure");
  const drive = () =>
    runner.evaluate(async () => {
      const { steer } = window;
      let frames = 0;
      while (runGate().screen === "play" && frames++ < 12000) {
        const { state, loop, setKey, release, now } = runGate();
        const k = steer(state);
        if (k.dir) setKey("testRight", k.dir < 0 ? "left" : "right");
        else release("testRight");
        if (k.jump) setKey("testJump", "jump");
        else release("testJump");
        dispatchEvent(new KeyboardEvent(k.up ? "keydown" : "keyup", { code: "ArrowUp" }));
        for (const key of ["action", "shoot", "slide"]) {
          if (k[key]) setKey("testButton", key);
          release("testButton");
        }
        loop(now + 1000 / 30);
        if (state.falls) throw Error(state.trail.pattern + " at " + state.x);
      }
      const { screen, journeyState: j } = runGate();
      return [screen, j.part, document.querySelector("#actions button").textContent];
    });
  for (let i = 0; i < 21; i++) {
    const result = await drive();
    assert.deepEqual(result, ["end", i === 20 ? 6 : 5, i === 20 ? "Next goal" : "Next trail"]);
    if (i < 20) await tap("Next trail");
  }
  await runner.reload();
  assert.match(await runner.locator("#info").textContent(), /Dawn restored/);
  for (const name of ["Daily Expedition", "Treasure Rush"]) {
    await tap("Challenges");
    await runner
      .getByText(name + " ·", { exact: false })
      .last()
      .evaluate((el) => el.click());
    const [screen, parts] = await drive();
    assert.equal(screen, "end");
    if (name === "Daily Expedition") assert.equal(parts, 2);
    await tap("Title");
  }
  await tap("Arcade");
  for (let i = 1; i <= 5; i++) {
    const result = await drive();
    assert.deepEqual(result, ["end", i, i === 5 ? "Play again" : "Next trail"]);
    if (i < 5) await tap("Next trail");
  }
  await runner.close();
  console.log("Adventure, Daily Expedition, Treasure Rush and Arcade completed.");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
