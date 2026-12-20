const glyphs =
  "0e11111f111111 1e11111e11111e 0f10101010100f 1e11111111111e 1f10101e10101f 1f10101e101010 0f10101711110e 1111111f111111 1f04040404041f 0702020212120c 11121418141211 1010101010101f 111b1515111111 11191513111111 0e11111111110e 1e11111e101010 0e11111115120d 1e11111e141211 0f10100e01011e 1f040404040404 1111111111110e 11111111110a04 11111115151b11 11110a040a1111 11110a04040404 1f01020408101f".split(
    " ",
  );
function marquee(el, game) {
  const title = game.title.toUpperCase();
  el.width = title.length * 6 - 1;
  el.height = 9;
  el.style.width = el.width * 6 + "px";
  const c = el.getContext("2d");
  [...title].forEach((letter, i) => {
    const glyph = glyphs[letter.charCodeAt(0) - 65];
    if (!glyph) return;
    for (let y = 0; y < 7; y++)
      for (let x = 0; x < 5; x++)
        if (parseInt(glyph.slice(y * 2, y * 2 + 2), 16) & (16 >> x)) {
          c.fillStyle = "#6e3b85";
          c.fillRect(i * 6 + x, y, 1, 3);
          c.fillStyle = y < 2 ? "#fff" : game.accent;
          c.fillRect(i * 6 + x, y, 1, 1);
        }
  });
}
export const $ = (id) => document.getElementById(id);
export function view(g) {
  document.documentElement.style.setProperty("--accent", g.accent);
  document.body.className = g.kind;
  document.querySelector("main").innerHTML = `
 <header><h1><canvas id="title"></canvas></h1></header>
 <div id="meter"><div><span id="left"></span><b id="one"></b></div><strong id="status"></strong><div><span id="right"></span><b id="two"></b></div></div>
 <section id="field">
 <canvas id="screen" tabindex="0" data-play="world" aria-describedby="hint"></canvas>
 <div id="banner" role="status" hidden><strong id="message"></strong><small id="detail"></small></div>
 </section>
 <footer>
 <p id="hint"></p>
 <div id="pad"></div>
 <nav><button id="options">Setup</button><button id="play">▶ Start</button><button id="sound">Audio</button></nav>
 </footer>
 <dialog id="settings" aria-labelledby="heading"><h2 id="heading">How to play</h2><p id="help"></p><div id="choices"></div><label>Chiptune music<input id="music" type="checkbox"></label><button id="reset">End run</button><button id="close">Done</button></dialog>
 <dialog id="room-dialog" aria-labelledby="room-title"><small>DAEMONCADE</small><h2 id="room-title">Private match</h2><p id="room-rules"></p><div id="room-body"></div><p id="room-note" role="status"></p><button id="room-exit">Return to arcade</button></dialog>`;
  $("title").parentElement.ariaLabel = g.title;
  marquee($("title"), g);
  $("screen").ariaLabel = g.title + " playfield";
  $("help").textContent = g.help + " Press P to pause.";
  $("room-rules").textContent = g.roomRules
    ? g.roomRules
    : g.kind === "paddle"
      ? "First to five wins. Host plays left or bottom."
      : "Shared hulls, separate scores. The host is teal. The guest has white side fins. Highest score wins.";
}
export function fit(g) {
  const field = $("field"),
    el = $("screen"),
    rotate = g.kind === "paddle" && field.clientHeight > field.clientWidth;
  const w = rotate ? g.H : g.W,
    h = rotate ? g.W : g.H;
  const scale = Math.min((field.clientWidth - 6) / w, (field.clientHeight - 6) / h, 2.6);
  el.width = w * 2;
  el.height = h * 2;
  el.style.width = w * scale + "px";
  el.style.height = h * scale + "px";
  const c = el.getContext("2d");
  if (rotate) c.setTransform(0, -2, 2, 0, 0, 2 * h);
  else c.scale(2, 2);
  c.imageSmoothingEnabled = false;
  return rotate;
}
