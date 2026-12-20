const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const base = process.argv[2] || "http://127.0.0.1:18155/";
const main = ["read ledger", "talk to fen", "south", "talk to leth", "north", "name orra"];
function route(key) {
  const full = key === "last",
    side = key === "keeper" || full,
    seal = key !== "local";
  return [
    ...main,
    ...(full
      ? [
          "sign over the tolls",
          "south",
          "west",
          "read chalk",
          "take rope",
          "tie stern",
          "ring twice",
          "north",
        ]
      : key === "keeper"
        ? ["sign over the tolls", "wait until dawn", "east"]
        : ["sell the bell", "east"]),
    "north",
    "examine milepost",
    "talk to fen",
    ...(side
      ? ["west", "examine basket", "north", "take coal", "examine span", "south", "light the beacon", "east"]
      : []),
    key === "shared" ? "open the road" : "record the mileposts",
    "east",
    "read address",
    "north",
    "examine stamp",
    "south",
    "address letter to rill",
    ...(key === "council"
      ? ["name the street"]
      : [
          "north",
          "deliver bread letter",
          "east",
          "read slate",
          "deliver prescription",
          "west",
          "south",
          "south",
          "examine swallow",
          "take ribbon",
          ...(key === "local"
            ? [
                "east",
                "talk to boatman",
                "west",
                "north",
                "west",
                "south",
                "west",
                "south",
                "deliver ferry letter",
                "north",
                "east",
                "north",
                "east",
                "south",
              ]
            : []),
          ...(full ? ["east", "talk to boatman", "ring ferry bell", "west"] : []),
          "north",
          "north",
          "call kit",
          "south",
        ]),
    "east",
    "examine tags",
    "talk to iven",
    ...(side
      ? [
          "east",
          "read note",
          "west",
          "repeat the promise",
          "south",
          "read verse",
          "ring root leaf wind",
          "north",
          "show receipt to iven",
        ]
      : []),
    "count turned tags",
    seal ? "seal testimony" : "read public testimony",
    "north",
    "talk to harl",
    ...(side ? ["give receipt to harl"] : []),
    "west",
    "read winter roll",
    "east",
    "east",
    "examine sheet",
    "take ink",
    "ink sheet",
    "west",
    "compare charters",
    "circle first",
    "circle next",
    key === "council" ? "accept safe conduct" : "challenge harl",
    "north",
    "talk to neris",
    "west",
    "examine mirror",
    "write ada",
    "open my letter",
    "east",
    "show letter to neris",
    ...(full ? ["east", "examine returns", "stamp my letter", "west"] : []),
    key === "nameless" ? "sign my name" : key === "council" ? "use safe conduct" : "keep my name",
    "north",
    "examine charter",
    "talk to neris",
    ...(full ? ["north", "examine drawer", "south"] : []),
    key === "shared" ? "call the cart driver" : "present the milepost record",
    seal ? "offer the sealed tally" : "offer public testimony",
    {
      shared: "offer my pass",
      local: "request local settlements",
      keeper: "take the orchard key",
      last: "deliver the returns",
      council: "return the plate",
      nameless: "release the names",
    }[key],
    "east",
    "deliver the letters",
  ];
}
module.exports = { route };
if (require.main === module)
  (async () => {
    const b = await chromium.launch({ channel: "chrome" });
    try {
      const p = await b.newPage({ viewport: { width: 1340, height: 830 } });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(12000);
      // Resuming a short scene on a tall desktop should leave the prompt beside the art.
      await p.goto(base + "games/the-names-we-own/");
      await p.getByText("Guided adventure", { exact: true }).click();
      await p.evaluate(() => {
        submit("south");
        submit("west");
        submit("take rope");
        submit("tie stern");
      });
      await p.reload();
      for (const [width, height] of [
        [1218, 1316],
        [1920, 1080],
        [2560, 1600],
        [1366, 768],
      ]) {
        await p.setViewportSize({ width, height });
        const gap = await p.evaluate(() => {
          const prompt = document.querySelector("#input").getBoundingClientRect();
          return prompt.top - output.lastElementChild.getBoundingClientRect().bottom;
        });
        assert(gap >= 0 && gap <= 24, `Gap above prompt at ${width}×${height} was ${gap}px`);
      }
      assert(
        await p.evaluate(() => {
          for (let i = 0; i < 5; i++) submit("look");
          return (
            player.loc === "boathouse" && output.scrollTop > 0 && output.scrollHeight > output.clientHeight
          );
        }),
        "Long transcripts should retain scrollback",
      );
      const hint = async (...steps) =>
        p.evaluate((commands) => {
          for (const cmd of commands) submit(cmd);
          submit("hint");
          submit("hint");
          return output.lastElementChild.innerText;
        }, steps);
      assert.match(await hint("examine chalk"), /East · Riverbank/i);
      assert.match(await hint("east"), /Talk to Leth/i);
      assert.match(await hint("talk to leth"), /North · tollhouse/i);
      assert.match(
        await hint(
          "north",
          "examine ledger",
          "talk to fen",
          "name orra",
          "sign over the tolls",
          "south",
          "west",
        ),
        /Call the night ferry/,
      );
      assert.match(await hint("ring twice"), /North · Bellwick bridge/i);
      await p.setViewportSize({ width: 1340, height: 830 });
      for (const key of ["last", "keeper", "shared", "local", "nameless", "council"]) {
        await p.goto(base + "games/the-names-we-own/");
        await p.evaluate(() => localStorage.removeItem("daemoncade:the-names-we-own:checkpoint:v1"));
        await p.reload();
        const classic = ["local", "keeper", "nameless"].includes(key);
        await p.getByText(classic ? "Classic adventure" : "Guided adventure", { exact: true }).click();
        const result = await p.evaluate(
          ({ cmds, classic }) => {
            const issue = [];
            let checks = 0;
            // Explore every currently open path without changing any quest flags.
            // From each reachable room, the recommended exits must lead to a
            // playable action without crossing a locked door or looping.
            function checkBacktracking() {
              const here = player.loc;
              const directions = ["north", "east", "south", "west"];
              const rooms = new Set([here]);
              const next = new Map();
              try {
                for (const room of rooms) {
                  player.loc = room;
                  for (const dir of directions) {
                    const exit = w[room][dir];
                    if (exit?.name && !exit.isLocked()) rooms.add(exit.name);
                  }
                  const [, ...options] = leads();
                  if (!options.length) throw Error("No hint at " + room);
                  for (const cmd of options) {
                    const choice = campaignChoices.find((c) => c.room === room && c.command === cmd);
                    const button = [...commandButtons].find(
                      (b) => b.dataset.room === room && b.dataset.command === cmd,
                    );
                    if (directions.includes(cmd)) {
                      const exit = w[room][cmd];
                      if (!exit?.name || exit.isLocked()) throw Error("Locked path: " + room + " " + cmd);
                      if (cmd === options[0]) next.set(room, exit.name);
                    } else if (
                      choice
                        ? !choice.ready()
                        : !button || (button.dataset.reveal && !commandConditions[button.dataset.reveal]())
                    ) {
                      throw Error("Unavailable: " + room + " " + cmd);
                    }
                  }
                  checks++;
                }
                for (const start of rooms) {
                  const visited = new Set();
                  let room = start;
                  while (next.has(room)) {
                    if (visited.has(room)) throw Error("Hint loop from " + start + " via " + room);
                    visited.add(room);
                    room = next.get(room);
                  }
                }
              } finally {
                player.loc = here;
              }
            }
            for (const cmd of cmds) {
              checkBacktracking();
              const start = player.loc;
              const visible = [
                ...document.querySelectorAll("#commands button:not([hidden]):not([disabled])"),
              ].map((b) => b.dataset.command);
              const hints = leads().slice(1);
              if (!hints.length) issue.push(["no hint", start]);
              for (const hint of hints) {
                if (!visible.includes(hint) || normalizeCourier(hint.toUpperCase()) !== hint)
                  issue.push(["invalid hint", hint, start, visible]);
              }
              const normalized = normalizeCourier(cmd);
              const b = [...document.querySelectorAll("#commands button")].find(
                (b) => b.dataset.command === normalized && !b.disabled && !b.hidden,
              );
              if (!b) issue.push([cmd, start, visible]);
              if (b && !classic) b.click();
              else submit(cmd);
              if (cmd.length <= 5 && start === player.loc) break;
            }
            return {
              issue,
              checks,
              place: player.loc,
              end: player.hearingDecision,
              done: player.completed,
              words: output.innerText.split(/\s+/).length,
              tail: output.innerText.slice(-230),
            };
          },
          { cmds: route(key), classic },
        );
        console.log(key, classic ? "classic" : "guided", result.checks, "room checks");
        assert.deepEqual(result.issue, []);
        assert(result.done && result.end === key, result.tail);
        assert.deepEqual(errors, []);
        await p.reload();
        await p.waitForSelector("#textbox");
        assert.equal(await p.evaluate(() => player.completed), true);
      }
      assert.equal(await p.evaluate(() => knownEndings().length), 6);
    } finally {
      await b.close();
    }
  })().catch((e) => {
    console.error(e.message.slice(0, 340));
    process.exitCode = 1;
  });
