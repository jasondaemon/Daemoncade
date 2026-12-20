// Exercise the guidance as a player would. No route script supplies the puzzle answers.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18155/";
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(base + "games/the-names-we-own/");
    for (const mode of ["Guided", "Classic", "Detour"]) {
      await p.evaluate(() => localStorage.removeItem(checkpointKey));
      await p.reload();
      await p.getByText((mode === "Classic" ? "Classic" : "Guided") + " adventure", { exact: true }).click();
      const run = await p.evaluate((mode) => {
        const trail = [],
          seen = new Set();
        const detours = {
          tollhouse: ["examine gate", "climb the gate"],
          riverbank: ["west", "take rope", "tie stern", "examine chalk", "call orra"],
          washout: [
            "west",
            "north",
            "examine span",
            "take coal",
            "south",
            "examine basket",
            "light one wick",
          ],
          village: [
            "north",
            "east",
            "examine slate",
            "deliver prescription",
            "west",
            "south",
            "read address",
            "address letter to bellwick",
          ],
          graves: ["east", "talk to boatman", "west", "take ribbon"],
          orchard: ["south", "read verse", "ring leaf root wind"],
          archive: [
            "east",
            "take ink",
            "examine sheet",
            "ink sheet",
            "west",
            "west",
            "read winter roll",
            "east",
            "compare charters",
            "circle first",
          ],
          lockhouse: ["east", "examine returns"],
          hall: ["north", "examine drawer", "south", "talk to neris"],
        };
        const choose = {
          "sell the bell": "sign over the tolls",
          "wait until dawn": "south",
          "read public testimony": "seal testimony",
          "offer the sealed tally": "disclose private names",
        };
        while (!player.completed && trail.length < 110) {
          if (mode === "Detour" && detours[player.loc]) {
            const cmds = detours[player.loc];
            delete detours[player.loc];
            for (const cmd of cmds) submit(cmd);
          }
          const room = player.loc;
          const [clue, ...options] = leads();
          const state = [room, clue, ...options].join("/");
          if (seen.has(state)) throw Error("Hint loop: " + state);
          seen.add(state);
          submit("hint");
          submit("hint");
          const marked = [...document.querySelectorAll("#commands .hinted")].map((b) => b.dataset.command);
          if (
            !options.length ||
            options.some((cmd) =>
              mode === "Classic"
                ? !output.innerText.includes("Type " + cmd.toUpperCase() + " and press Enter")
                : !marked.includes(cmd),
            )
          )
            throw Error("Unusable hint: " + state);
          const cmd =
            mode === "Detour" && options.includes("insist on disclosure")
              ? "insist on disclosure"
              : mode === "Detour" && options.includes(choose[options[0]])
                ? choose[options[0]]
                : options[0];
          trail.push(cmd);
          if (mode === "Classic") submit(cmd.toUpperCase());
          else document.querySelector('#commands button.hinted[data-command="' + cmd + '"]').click();
          if (document.querySelector(".hinted")) throw Error("Stale highlight after " + cmd);
          // Keep the test fast even with several messages per turn.
          if (output.childElementCount > 36) clearScreen();
        }
        if (
          mode === "Detour" &&
          (!player.trustBroken || !player.ferryCrossing || Object.keys(detours).length)
        )
          throw Error("Missed a detour");
        return [trail.length, player.completed, player.hearingDecision];
      }, mode);
      console.log(mode, run);
      assert(run[1]);
      assert.deepEqual(errors, []);
    }
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message.slice(0, 500));
  process.exitCode = 1;
});
