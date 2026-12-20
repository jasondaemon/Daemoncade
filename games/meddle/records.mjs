import {clock,difficulties,modes} from "./reign.mjs?v=gold1";

// Individual keys let simultaneous matches finish without replacing each
// other's totals. A restored result always has the same key.
const prefix="meddleReign.";
export function recordResult(store,entry){
  const key=prefix+entry.id;
  if(!entry.id||entry.mode==="sandbox"||store.getItem(key)!==null)return false;
  store.setItem(key,JSON.stringify(entry));
  return true;
}
export function summarize(store){
  const totals={matches:0,wins:0,souls:0,towns:0,peak:0,battle:0,fastest:Infinity,worlds:[0,0,0,0],daily:[],
    difficulty:Object.fromEntries(Object.keys(difficulties).map(id=>[id,[0,0]]))};
  for(let i=0;i<store.length;i++){
    const key=store.key(i);
    if(!key?.startsWith(prefix))continue;
    let e;try{e=JSON.parse(store.getItem(key))}catch{continue}
    if(!e||!Object.hasOwn(difficulties,e.level)||!Object.hasOwn(modes,e.mode)||e.mode==="sandbox"||
      typeof e.win!=="boolean"||![0,1,2,3].includes(e.world)||
      ![e.seconds,e.peak,e.battle,e.towns,e.souls].every(n=>Number.isFinite(n)&&n>=0))continue;
    totals.matches++;totals.wins+=Number(e.win);totals.worlds[e.world]++;
    totals.difficulty[e.level][e.win?0:1]++;
    totals.souls+=e.souls;totals.towns+=e.towns;
    totals.peak=Math.max(totals.peak,e.peak);
    totals.battle=Math.max(totals.battle,e.battle);
    if(e.win)totals.fastest=Math.min(totals.fastest,e.seconds);
    if(e.mode==="daily")totals.daily.push(e);
  }
  totals.daily.sort((a,b)=>b.at-a.at);
  return totals;
}

export function renderRecords(root,store,worlds,medals){
  const t=summarize(store);
  root.replaceChildren();
  function line(label,value,group=root){
    const row=document.createElement("div"),title=document.createElement("span"),number=document.createElement("strong");
    title.textContent=label;number.textContent=value;
    row.append(title,number);group.append(row);
  }
  function heading(title){
    const h=document.createElement("h3");h.textContent=title;root.append(h);
  }
  const grid=document.createElement("section");root.append(grid);
  line("Victories",t.wins+" / "+t.matches,grid);
  line("Fastest win",Number.isFinite(t.fastest)?clock(t.fastest):"—",grid);
  line("Largest population",t.peak,grid);
  line("Largest battle",t.battle,grid);
  line("People raised",t.souls.toLocaleString(),grid);
  line("Homes founded",t.towns.toLocaleString(),grid);
  heading("Campaign · "+worlds.filter((_,i)=>medals[i]).length+" / 4");
  const favorite=Math.max(...t.worlds);
  worlds.forEach(({name},i)=>line(name+(favorite&&t.worlds[i]===favorite?" · most played":""),medals[i]?"★ "+clock(medals[i].time):"—"));
  heading("Wins and losses");
  for(const [name,[wins,losses]] of Object.entries(t.difficulty))line(name[0].toUpperCase()+name.slice(1),wins+" W  ·  "+losses+" L");
  heading("Daily challenge");
  if(!t.daily.length)line("Complete a daily challenge to start your history.","");
  for(const e of t.daily)line((e.day||"Daily")+" · "+worlds[e.world].name,(e.win?"Won":"Lost")+" · "+clock(e.seconds));
}
