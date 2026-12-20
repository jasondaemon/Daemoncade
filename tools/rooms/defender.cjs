// Run against a local static checkout with Playwright and Chrome.
// Install a test-only probe in the intercepted module. No debug API ships with the game.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18159/";
const url = base + "games/space-defender/";
const probe = `
  window.testFlight = {
    read:()=>({
      hudText:hudKey,
      hudFits:hud.length>0 && hud.every(v=>v.y+v.size/2<HUD_HEIGHT && v.y>=v.size/2 && v.x>=v.size/2 && v.x+v.size/2<=BASE_WIDTH),
      x:player.x,state,shots,hits,score,level,lives,resumeTime,intermission,pointers:pointers.size,elapsed}),
    // Set up edge cases, then let the actual simulation resolve the collisions.
    ready(){resumeTime=intermission=impactFreeze=0;enemyBullets=[];fireCooldown=0},
    shield(){
      shields=[{x:100,y:380,hp:3}];
      enemyBullets=[{x:102,y:379,vy:240}];
      step(.05);return shields[0].hp;
    },
    upper(){formationY=HUD_HEIGHT+302;invaders=invaders.filter(i=>i.row===0);step(.016);return state},
    clear(){
      score=4740;
      formationY=70;formationX=60;
      invaders=[{row:4,col:0,alive:true}];bullets=[{x:60,y:200,vy:-280}];shots++;
      step(.016);
    },
    gold(){
      ufo={gold:true,x:200,y:HUD_HEIGHT+8,vx:165};bullets=[{x:202,y:HUD_HEIGHT+10,vy:-280}];shots++;step(.016);
    },
    lose(){formationY=460;step(.016);step(.016)},
    die(){lives=1;enemyBullets=[{x:player.x,y:player.y,vy:200}];step(.016)},
  };
`;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    const page = await browser.newPage({
      isMobile: true,
      hasTouch: true,
      viewport: { width: 390, height: 844 },
    });
    page.setDefaultTimeout(6500);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/space-defender/game.js*", async (r) => {
      const response = await r.fetch();
      const body = (await response.text()).replace("const canvasToken =", probe + "\n  const canvasToken =");
      await r.fulfill({ response, body });
    });
    await page.goto(url);
    await page.evaluate(() => {
      localStorage.setItem("daemoncade.name.v1", "Riley");
      GameScores.record({ game: "space-defender", value: 9400, difficulty: "arcade-hard" });
    });
    await page.reload();
    assert.equal(await page.getAttribute("#cabinet", "data-controls"), "drag");
    assert.equal(await page.innerText("[data-stat=high]"), "000000");
    const cd = await page.context().newCDPSession(page);
    const touch = (type, ...touchPoints) => cd.send("Input.dispatchTouchEvent", { type, touchPoints });
    const point = async (sel, id = 1) => {
      const { x, y, width, height } = await page.locator(sel).boundingBox();
      return { x: x + width / 2, y: y + height / 2, id };
    };
    const read = () => page.evaluate(() => testFlight.read());
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [768, 1024],
    ])
      for (const [width, height] of [
        [w, h],
        [h, w],
      ]) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(180);
        const checks = await page.evaluate(() => {
          const problems = [];
          if (document.querySelector("#stats").offsetWidth > 1 || !testFlight.read().hudFits)
            problems.push("in-game scoreboard");
          for (const node of document.querySelectorAll("nav button,#start,.game-surface,#pad")) {
            if (!node.offsetHeight) continue;
            const r = node.getBoundingClientRect();
            if (
              r.left < -0.5 ||
              r.right > innerWidth + 0.5 ||
              r.bottom > innerHeight + 0.5 ||
              r.y < -0.5 ||
              r.width < 44 ||
              (r.height < 44 && node.matches("button"))
            )
              problems.push([node.id, r.toJSON()]);
          }
          if (
            document.documentElement.scrollWidth > innerWidth ||
            document.documentElement.scrollHeight > innerHeight
          )
            problems.push("overflow");
          return problems;
        });
        assert.deepEqual(checks, [], width + " layout " + JSON.stringify(checks));
        await page.tap("#settings");
        await page.tap('[aria-label="Close settings"]');
        console.log(width, height, "layout ok");
      }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(240);
    await page.tap("#start");
    await page.waitForFunction(() => testFlight.read().elapsed > 0);
    const pad = await point("#pad");
    await touch("touchStart", pad);
    await touch("touchMove", { ...pad, x: pad.x + 75 });
    await page.waitForFunction(() => testFlight.read().shots >= 2);
    assert((await read()).x > 370);
    await touch("touchStart", { ...pad, id: 2, x: 75 });
    assert.equal((await read()).pointers, 1);
    await touch("touchCancel");
    assert.equal((await read()).pointers, 0);
    assert.equal(
      await page.evaluate(() =>
        document
          .querySelector("#pad")
          .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })),
      ),
      false,
    );
    await page.tap("#settings");
    assert.equal((await read()).state, "paused");
    assert(await page.isDisabled("#difficulty"));
    await page.selectOption("#controls", "buttons");
    await page.tap(".done");
    await page.tap("#start");
    await page.waitForFunction(() => testFlight.read().resumeTime > 0);
    await page.evaluate(() => testFlight.ready());
    const left = await point("[data-hold=left]"),
      fire = await point("[data-hold=fire]", 2);
    const before = await read();
    await touch("touchStart", left);
    await touch("touchStart", fire);
    await page.waitForFunction((b) => testFlight.read().x < b.x && testFlight.read().shots > b.shots, before);
    await touch("touchEnd", left);
    assert.equal((await read()).pointers, 1);
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    assert.equal((await read()).pointers, 0);
    assert.equal((await read()).state, "paused");
    await touch("touchEnd");
    await page.tap("#start");
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForFunction(() => testFlight.read().state === "paused");
    await page.tap("#start");
    await page.evaluate(() => testFlight.ready());
    const right = await point("[data-hold=right]");
    const shoot = await point("[data-hold=fire]", 2);
    assert(right.x < 200 && shoot.x > 644, "Landscape must support two thumbs");
    await touch("touchStart", right);
    await touch("touchStart", shoot);
    assert.equal((await read()).pointers, 2);
    await touch("touchEnd");
    assert.equal(
      await page.evaluate(() => {
        testFlight.ready();
        return testFlight.shield();
      }),
      2,
    );
    assert.equal(await page.evaluate(() => testFlight.upper()), "playing");
    const clear = await page.evaluate(() => {
      testFlight.clear();
      return testFlight.read();
    });
    assert.deepEqual([clear.score, clear.level, clear.lives], [5000, 2, 4]);
    assert(clear.intermission > 0);
    await page.waitForFunction(() => testFlight.read().hudText.startsWith("5000/0/2/4/"));
    await page.evaluate(() => {
      testFlight.ready();
      testFlight.gold();
      testFlight.ready();
      testFlight.lose();
    });
    assert.equal((await read()).score, 5500);
    assert.equal((await read()).state, "gameover");
    assert.match(await page.innerText("#results"), /Riley/);
    assert.match(await page.innerText("#results"), /New personal best/);
    assert.equal(await page.evaluate(() => GameScores.game("space-defender").recent.length), 2);
    await page.reload();
    assert.match(await page.innerText("#records"), /Riley/);
    assert.doesNotMatch(await page.innerText("#records"), /9400/);
    await page.tap("#settings");
    await page.selectOption("#difficulty", "Hard");
    await page.tap(".done");
    assert.equal(await page.innerText("[data-stat=high]"), "009400");
    await page.tap("#start");
    await page.evaluate(() => {
      testFlight.ready();
      testFlight.die();
    });
    assert.equal((await read()).state, "gameover");
    await page.tap("#start");
    const fresh = await read();
    assert.deepEqual([fresh.level, fresh.lives, fresh.shots, fresh.score], [1, 2, 0, 0]);
    assert.deepEqual(errors, []);
    console.log("Touch, interruption, scoring, replay and progression passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 880));
  process.exitCode = 1;
});
