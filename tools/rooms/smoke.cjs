// Run against the actual development origin. No account or stored session.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");

async function run(){
  const browser=await chromium.launch({channel:"chrome"});
  try {
    const host=await browser.newPage();
    const guest=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844}});
    let errors=0;
    for(const page of [host,guest]){
      page.on("pageerror",()=>errors++);
      page.setDefaultTimeout(12000);
      await page.goto("https://dev.jasondaemon.net/Daemoncade/");
      await page.check("#show-beta",{force:true});
      await page.click("#multiplayer-filter");
      await page.click('.game-tile[data-slug="meddle"]');
      await page.click(page===host?"#host-room":"#join-room");
      await page.click("#studio-continue");
    }
    const code=(await host.innerText("#room-invite")).replace(" ","");
    await guest.focus("#room-digits input:first-child");
    await guest.keyboard.type(code);
    await guest.click("#room-ready");
    await host.getByRole("button",{name:"Allow",exact:true}).click();
    await guest.click("#room-ready");
    await host.click("#room-ready");
    await guest.waitForSelector("body.guest");
    await guest.waitForFunction(()=>document.querySelector("#rival-label").textContent==="Player 1");
    await guest.tap('[data-show="tribe"]');
    await guest.tap('[data-order="roam"]');
    await guest.waitForFunction(()=>document.querySelector("#pace").textContent.includes("roam"));
    assert.ok((await host.textContent("#pace")).includes("settle"));
    await host.click("#pause");
    await guest.waitForFunction(()=>document.querySelector("#net-status").textContent.includes("paused"));
    for(const page of [host,guest])assert.equal(await page.evaluate(()=>localStorage.getItem("meddleSkirmish")),null);
    host.on("dialog",d=>d.accept());
    await host.click("#new-world");
    await guest.waitForSelector("#room-dialog[open]");
    assert.equal(errors,0);
    console.log("PASS · Meddle LAN room");
  }finally{await browser.close()}
}
run().catch(()=>{console.error("Meddle LAN smoke failed. Check relay availability, browser and game version.");process.exitCode=1});
