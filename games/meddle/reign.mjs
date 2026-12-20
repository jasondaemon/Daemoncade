export const difficulties = {
  relaxed: {patrol:3, grace:42, raid:.55, interval:8, send:75, formation:6},
  standard: {patrol:6, grace:18, raid:.95, interval:5, send:47, formation:4},
  ruthless: {patrol:12, grace:10, raid:1.08, interval:4, send:32, formation:3}
};
export const campaign = [
  [34,1,"Expand the valley. Level the land around your homes."],
  [54,1,"Bridge the shallows before the tide cuts your route."],
  [74,2,"Rebuild after the eruption and face two rivals."],
  [74,3,"Hold the high ground against rising tides and three rivals."]
];
export const modes = {campaign:"Campaign",skirmish:"Skirmish",sandbox:"Sandbox",daily:"Daily Challenge"};
export function daily(date=new Date()){
  const day=date.toISOString().slice(0,10);
  const seed=Math.imul(Number(day.replaceAll("-","")),2654435761)>>>0;
  return {day,seed,world:seed%4,rule:["mortal","dominion","classic"][seed%3]};
}

export function objectives(size,variant){
  const middle=Math.floor(size/2)+.5, offset=Math.round(size*.21);
  const sites=variant==="classic"?[0]:variant==="dominion"?[0,-1,1]:[];
  return {earned:false,majority:null,seconds:0,sites:sites.map((d,i)=>({
    x:middle+d*offset,y:middle,name:["Crown","West","East"][i],owner:null,claim:null,time:0,contested:false
  }))};
}

// One army within the ring advances the claim. A contested shrine is neutral
// for scoring. Captured Dominion sites stay occupied until another claim.
export function contest(state,armies,step){
  const classic=state.sites.length===1,counts={};
  for(const [i,s] of state.sites.entries()){
    const army=armies[i];
    s.contested=army.size>1;
    const claim=army.size===1?[...army][0]:null;
    if(!claim||s.claim!==claim)s.time=0;
    s.claim=claim;
    if(claim)s.time=Math.min(classic?15:5,s.time+step);
    if(classic)s.owner=null;
    if(s.time>=(classic?15:5))s.owner=claim;
    if(classic&&s.owner==="player")state.earned=true;
    if(s.owner&&!s.contested&&(!claim||claim===s.owner))counts[s.owner]=(counts[s.owner]||0)+1;
  }
  const leader=Object.keys(counts).find(id=>counts[id]>=2)||null;
  if(!leader||leader!==state.majority)state.seconds=0;
  state.majority=leader;
  if(leader)state.seconds+=step;
  return state.seconds>=45?leader:null;
}

export function supportField(cx,cy,n,water,at){
  const level=at(cx,cy),inside=[],missing=[],seen=new Set(),queue=[[cx,cy]];
  while(queue.length){
    const [x,y]=queue.pop(),key=y*n+x;
    if(x<0||y<0||x>=n||y>=n||Math.abs(cx-x)>2||Math.abs(cy-y)>2||seen.has(key))continue;
    seen.add(key);
    if(level<=water+.05||at(x,y)!==level||at(x+1,y)!==level||at(x,y+1)!==level||at(x+1,y+1)!==level){
      missing.push([x,y]);continue;
    }
    inside.push([x,y]);
    queue.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
  }
  return {inside,missing};
}

export function freshStats(){
  return {souls:9,battle:0,peak:0,largest:"player",size:0,founded:0,lost:0,destroyed:0,champions:0,defeated:0,terrain:0,powers:0};
}
export function clock(seconds){
  return Math.floor(seconds/60)+"m "+Math.floor(seconds%60)+"s";
}
