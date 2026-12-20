import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] });
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.route("**/racecar/game.js?*", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()) + "\nwindow.probe=()=>({run,view,screen});",
    });
  });
  await p.goto(process.env.RACECAR_URL || "http://127.0.0.1:4197/games/racecar/");
  await p.tap("#start");
  await p.tap("#workshop");
  await p.selectOption("#weather", "rain");
  await p.selectOption("#tuning", "-1");
  await p.fill("#number", "44");
  await p.tap("#apply-lab");
  await p.tap('[data-car="touring"]');
  await p.tap("#test-drive");
  await p.waitForFunction(() => probe().run.phase === "playing");
  assert.deepEqual(await p.evaluate(() => [probe().run.car.id, probe().run.weather, probe().run.practice]), [
    "touring",
    "rain",
    true,
  ]);
  // Freeze the camera, rain and car so only the grandstand pose can change pixels.
  const crowd = await p.evaluate(() => {
    const { view, run } = probe();
    const fans = view.scene.getObjectByName("Grandstand fans");
    function capture(time, reduced) {
      view.crowd({ ...run, time }, reduced);
      view.renderer.render(view.scene, view.camera);
      return view.renderer.domElement.toDataURL();
    }
    return {
      animated: capture(0, false) !== capture(0.3, false),
      still: capture(0, true) === capture(0.3, true),
      instances: fans.count,
    };
  });
  assert.deepEqual(crowd, { animated: true, still: true, instances: 240 });
  for (let i = 1; i <= 3; i++) {
    await p.tap("#camera");
    await p.waitForFunction((i) => probe().view.lens === i % 3, i);
  }
  async function complete() {
    await p.evaluate(() => {
      const r = probe().run;
      r.player.z = r.goal - 0.1;
      r.player.speed = 30;
    });
    await p.waitForFunction(() => probe().screen === "results");
  }
  await complete();
  await p.tap("#start");
  await p.tap("#workshop");
  await p.tap("#trial");
  await p.waitForFunction(() => probe().run.time > 0.75);
  await complete();
  assert.equal(await p.innerText("#title"), "PERSONAL BEST");
  await p.reload();
  await p.tap("#start");
  await p.tap("#workshop");
  await p.tap("#trial");
  await p.waitForFunction(() => probe().view.objects.has("paceGhost"));
  const data = await p.evaluate(() => JSON.parse(localStorage.getItem("racecar_careers_v1")).profiles.normal);
  assert.equal(data.races, 0);
  assert.equal(data.wallet, 0);
  assert.equal(data.car, "metro");
  assert.equal(data.tuning.metro, -1);
  assert.equal(data.number.metro, 44);
  assert.ok(data.bests[0] > 0);
  assert.deepEqual(errors, []);
  console.log("Test drive, rain, cameras, setup, trial and ghost reload passed");
} finally {
  await browser.close();
}
