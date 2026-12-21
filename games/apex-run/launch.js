import {cups, readCup, cupUrl, titles, prizes} from "./championship.js?v=2";
import { challenges, series, sprint } from "./tour.js?v=8";
import { courses } from "./grid.js?v=9";
const params = new URLSearchParams(location.search),
  action = params.get("room"),
  $ = (id) => document.getElementById(id);
if (action === "host" || action === "join") {
  $("game").hidden = true;
  const { connect } = await import("./rooms.js?v=9");
  connect(action);
} else if (params.has("track")) {
  await import($("runtime").dataset.entry);
} else {
  $("game").hidden = true;
  $("tour").hidden = false;
  const cupMode=params.has("cups")&&!sprint;
  $("lengths").children[cupMode?2:Number(sprint)].setAttribute("aria-current", "page");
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
    if (c.definition) {
      const route=c.definition.route;
      const xs=route.map(p=>p.x), zs=route.map(p=>p.z);
      const x=Math.min(...xs), z=Math.min(...zs);
      const w=Math.max(...xs)-x, h=Math.max(...zs)-z;
      const scale=Math.min(92/(w||1),52/(h||1));
      const points=route.map(p=>[(51+(p.x-x-w/2)*scale).toFixed(1),(31+(p.z-z-h/2)*scale).toFixed(1)]);
      const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
      svg.setAttribute("viewBox","0 0 102 62");
      svg.setAttribute("aria-hidden","true");
      const draw=(tag,attrs)=>{
        const el=document.createElementNS(svg.namespaceURI,tag);
        for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);
        svg.append(el);
      };
      draw("polyline",{points:points.join(" "),stroke:"#77ebff","stroke-width":2.5,"stroke-linejoin":"round",fill:"none"});
      for(const [i,fill] of [[0,"white"],[points.length-1,"#ffd452"]]){
        draw("circle",{cx:points[i][0],cy:points[i][1],r:4,fill,stroke:"#071827"});
      }
      a.classList.add("has-route");
      a.append(svg);
    }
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
  if(cupMode){
    $("tabs").hidden=true;
    $("lane-key").textContent="Race three non-contact pace rivals over three courses. Clean finishes earn 10, 6, 4 or 2 points. Total time breaks ties.";
    const won=titles(courses);let wins=0;
    for (const cup of cups){
      const {times,best}=readCup(cup);
      const round=times.length%3;
      if(best===30)wins++;
      const a=document.createElement("a");
      a.href=cupUrl(cup,round);
      a.innerHTML="<small></small><strong></strong><span></span><b></b>";
      a.children[0].textContent="CUP 0"+(cup.id+1)+"  /  "+(won.includes(cup)?"CHAMPION · ":"")+(best?"BEST "+best+" PTS":"3 RACES");
      a.children[1].textContent=cup.name;
      a.children[2].textContent=cup.legs.map(id=>courses.find(c=>c.id===id).name).join("  ›  ");
      a.children[3].textContent=round?"RESUME "+(round+1)+"/3  ›":best?"REPLAY  ›":"RACE  ›";
      $("list").append(a);
    }
    const next=prizes.find(p=>p.wins>won.length);
    $("stats").textContent=won.length+" / 7 CUPS WON · "+wins+" PERFECT";
    const reward=document.createElement("a");
    reward.href="garage.html?prize="+(next||prizes.at(-1)).id;
    reward.textContent=next?"Next car · "+next.name+" at "+next.wins+" cup win"+(next.wins===1?"":"s")+" ›":"All rival cars unlocked ›";
    $("stats").after(reward);
  } else $("tabs").children[group(Math.max(0, records.indexOf(0)))].click();
}
