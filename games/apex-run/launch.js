import { challenges, series, sprint } from "./tour.js?v=8";
import { courses } from "./grid.js?v=8";
const params = new URLSearchParams(location.search),
  action = params.get("room"),
  $ = (id) => document.getElementById(id);
if (action === "host" || action === "join") {
  $("game").hidden = true;
  const { connect } = await import("./rooms.js?v=8");
  connect(action);
} else if (params.has("track")) {
  await import($("runtime").dataset.entry);
} else {
  $("game").hidden = true;
  $("tour").hidden = false;
  $("lengths").children[Number(sprint)].setAttribute("aria-current", "page");
  $("lane-key").hidden = sprint;
  const records = courses.map((c) => {
    try {
      return +localStorage.getItem(c.storage.pb) || 0;
    } catch {
      return 0;
    }
  });
  const finished = records.filter(Boolean).length;
  $("stats").textContent = finished + " / 25 FINISHED    ·    " + finished * 4 + "%";
  const group = (i) => (i < 15 ? Math.floor(i / 5) : i < 20 ? 3 : i === 20 ? 4 : 5);
  function row(c, i, label) {
    const a = document.createElement("a"),
      best = records[i];
    a.href = "?track=" + c.id + (sprint ? "&sprint=1" : "");
    const medal = c.medals.find((m) => best && best <= m.time);
    a.innerHTML = "<small></small><strong></strong><span></span><b></b>";
    a.children[0].textContent = label;
    if (c.definition) {
      const { jumps, loops, walls, exposed } = c.definition;
      a.children[0].textContent += " · " + c.distance + " KM";
      const tags = [
        [jumps, "jump"],
        [loops, "loop"],
        [walls, "wall ride"],
        [exposed, "open bend"],
      ]
        .filter(([items]) => items.length)
        .map(([items, name]) => items.length + " " + name + (items.length === 1 ? "" : "s"));
      if (c.definition.rings.length) {
        const finish = c.definition.rings.some(r => r.gate === c.checkpointCount - 1);
        const n = c.definition.rings.length - Number(finish);
        if (n) tags.push(n + (n === 1 ? " air ring" : " air rings"));
        if (finish) tags.push("ring finish");
      }
      if (tags.length) a.children[0].textContent += " · " + tags.join(" / ");
    }
    a.children[1].textContent = c.name;
    a.children[2].textContent = c.description;
    a.children[3].textContent = best
      ? (medal?.name || "PB") + "  " + best.toFixed(3) + "s"
      : "GOLD   " + c.medals[1].time + "s   ›";
    return a;
  }
  for (const [i, title] of [...series, "Classic", "Calendar"].entries()) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => {
      for (const tab of $("tabs").children) tab.setAttribute("aria-pressed", tab === b);
      $("list").replaceChildren();
      if (i === 6)
        challenges().forEach((c, j) => $("list").append(row(c, courses.indexOf(c), j ? "WEEKLY" : "DAILY")));
      else
        courses.forEach((c, j) => {
          if (group(j) === i)
            $("list").append(
              row(
                c,
                j,
                title.toUpperCase() + " / " + String($("list").childElementCount + 1).padStart(2, "0"),
              ),
            );
        });
    };
    $("tabs").append(b);
  }
  $("tabs").children[group(Math.max(0, records.indexOf(0)))].click();
}
