import { challenges, series } from "./tour.js?v=1";
import { courses } from "./grid.js?v=1";
const params = new URLSearchParams(location.search),
  action = params.get("room"),
  $ = (id) => document.getElementById(id);
if (action === "host" || action === "join") {
  $("game").hidden = true;
  const { connect } = await import("./rooms.js?v=2");
  connect(action);
} else if (params.has("track")) {
  await import($("runtime").dataset.entry);
} else {
  $("game").hidden = true;
  $("tour").hidden = false;
  const records = courses.map((c) => {
    try {
      return +localStorage.getItem(c.storage.pb) || 0;
    } catch {
      return 0;
    }
  });
  const finished = records.filter(Boolean).length;
  $("stats").textContent = finished + " / 25 FINISHED    ·    " + finished * 4 + "%";
  const group = (i) => (i < 15 ? Math.floor(i / 5) : i < 20 ? 3 : 4);
  function row(c, i, label) {
    const a = document.createElement("a"),
      best = records[i];
    a.href = "?track=" + c.id;
    const medal = c.medals.find((m) => best && best <= m.time);
    a.innerHTML = "<small></small><strong></strong><span></span><b></b>";
    a.children[0].textContent = label;
    a.children[1].textContent = c.name;
    a.children[2].textContent = c.description;
    a.children[3].textContent = best
      ? (medal?.name || "PB") + "  " + best.toFixed(3) + "s"
      : "GOLD   " + c.medals[1].time + "s   ›";
    return a;
  }
  for (const [i, title] of [...series, "Calendar"].entries()) {
    const b = document.createElement("button");
    b.textContent = title;
    b.onclick = () => {
      for (const tab of $("tabs").children) tab.setAttribute("aria-pressed", tab === b);
      $("list").replaceChildren();
      if (i === 5)
        challenges().forEach((c, j) =>
          $("list").append(row(c, courses.indexOf(c), j ? "WEEKLY" : "DAILY")),
        );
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
