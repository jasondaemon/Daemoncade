// Each driver takes a different turn as the favourite. All three trace a
// validated physics run, so they stay on the same decks through inversions.
export const rivals = ["Lynx", "Nova", "Bolt"];
export const paints = [0xff527a, 0x57ffd3, 0xffcc49];
export const prizes=rivals.map((name,id)=>({
  name,id:"rival-"+name.toLowerCase(),style:id,color:paints[id],
  number:[17,35,82][id],wins:[1,3,7][id],
  category:["SPORT COUPE","RALLY HATCH","PROTOTYPE"][id]
}));
export const cups = [
  ["First Flight", 1, 2, 3],
  ["Breakwater", 4, 6, 5],
  ["Glass Circuit", 7, 8, 9],
  ["Foundry", 10, 12, 11],
  ["High Voltage", 13, 14, 15],
  ["Polar Shift", 16, 17, 18],
  ["Afterburn", 19, 20, 21],
].map(([name,...legs],id)=>({name,id,legs:legs.map(i=>"tour-"+i)}));
const points = [10,6,4,2];
export function targets(cup, round, course) {
  const favourite = 1.25 - cup.id*.036;
  return rivals.map((_,i)=> Math.round(course.medals[0].time *
    (favourite + [0,.125,.32][(i+round)%3])*1000)/1000);
}
export function standings(cup, courses, times) {
  const rows = ["You",...rivals].map((name,id)=>({name,id,points:0,total:0}));
  times.forEach((time,round)=>{
    const track = courses.find(c=>c.id===cup.legs[round]);
    const race = [time,...targets(cup,round,track)];
    race.map((_,i)=>i).sort((a,b)=>race[a]-race[b]).forEach((i,place)=>{
      const row=rows[i];
      row.points+=points[place];
      row.total+=race[i];
      row.place=place+1;
      row.time=race[i];
    });
  });
  return rows.sort((a,b)=>b.points-a.points||a.total-b.total);
}
export const cupUrl = (cup, round) => "?track="+cup.legs[round]+"&cup="+cup.id;
const key = cup => "apex-run:cup:v1:"+cup.id;
export function readCup(cup,storage) {
  const empty={times:[],best:0};
  try {
    const v=JSON.parse((storage??localStorage).getItem(key(cup)));
    if(!Array.isArray(v?.times)||v.times.length>3||!v.times.every(t=>Number.isFinite(t)&&t>1&&t<3600)
       ||!Number.isInteger(v.best)||v.best<0||v.best>30)return empty;
    return v;
  } catch { return empty; }
}
// Older saves retained the last attempt and highest score. With rotating
// favourites 20+ points guarantees first. An 18-point tie needs actual times.
export function wonCup(cup,courses,record){
  if(record.won===true||record.best>=20)return true;
  return record.times.length===3 && standings(cup,courses,record.times)[0].id===0;
}
export function titles(courses,storage){
  return cups.filter(c=>wonCup(c,courses,readCup(c,storage)));
}
export function recordRound(cup,courses,prior,round,time,storage) {
  // Replaying a leg replaces it and clears the later legs in this attempt.
  const times=[...prior.times.slice(0,round),time];
  const order=standings(cup,courses,times);
  const previous=readCup(cup,storage);
  const best=Math.max(prior.best,previous.best,times.length===3?order.find(r=>!r.id).points:0);
  const defending=wonCup(cup,courses,previous)||wonCup(cup,courses,prior);
  const champion=times.length===3 && order[0].id===0;
  const won=defending||champion;
  let saved=true;
  try { (storage??localStorage).setItem(key(cup),JSON.stringify({times,best,won})); }
  catch {saved=false}
  return {times,best,order,saved,won,newTitle:saved&&champion&&!defending};
}

// Find progress on the reference trajectory within the current sector only.
// A bridge above or a later crossing can occupy the same XZ coordinates.
export function referenceClock(replay, splits) {
  const {frames,hz}=replay;
  return (p,sector)=>{
    const from=Math.floor((splits[sector-1]||0)*hz);
    const end=Math.min(frames.length-1,Math.ceil((splits[sector]||replay.time)*hz));
    let nearest=Infinity, tick=from;
    for(let i=from;i<end;i++){
      const a=frames[i],b=frames[i+1],dx=b[1]-a[1],dy=b[2]-a[2],dz=b[3]-a[3];
      const x=p.x-a[1],y=p.y-a[2],z=p.z-a[3];
      const t=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/(dx*dx+dy*dy+dz*dz||1)));
      const d=(x-t*dx)**2+(y-t*dy)**2+(z-t*dz)**2;
      if(d<nearest){nearest=d;tick=a[0]+(b[0]-a[0])*t}
    }
    return nearest<625 ? tick/hz : null;
  };
}

// A rolling start places the field just beyond the gantry. Retiming each
// run keeps both the projected split and the finish time exact.
export function pursuit(time, target, paceTime, index) {
  const lead = 1.5 + index*.76;
  return lead + (paceTime-lead)*time/target;
}
export function arrival(progress, target, paceTime, index) {
  const lead = 1.5 + index*.76;
  return target*(progress-lead)/(paceTime-lead);
}
