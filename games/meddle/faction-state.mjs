export const FRONTIER_FACTIONS=Object.freeze([
  Object.freeze({id:"player",name:"Your people",kind:"human",color:"#59ddd2"}),
  Object.freeze({id:"rival",name:"Veyra",kind:"ai",color:"#ed716b"}),
  Object.freeze({id:"rival2",name:"Orun",kind:"ai",color:"#d9a85b"})
]);

export function createFactionState(definitions=FRONTIER_FACTIONS,initialMana=130){return Object.fromEntries(definitions.map(def=>[def.id,{id:def.id,mana:initialMana,resources:{food:150,wood:95,stone:55},priorities:{food:35,wood:30,stone:20,build:15},intent:"surveying",nextAct:5}]))}
export function activeFactionIds(state){return Object.keys(state)}
export function addFactionIncome(state,id,{mana=0,food=0,wood=0,stone=0}={}){const current=state[id];if(!current)return false;current.mana=Math.min(999,Math.max(0,current.mana+mana));for(const [key,value] of Object.entries({food,wood,stone}))current.resources[key]=Math.max(0,current.resources[key]+value);return true}
export function spendFactionResources(state,id,cost={}){const current=state[id];if(!current)return{ok:false,missing:"faction"};for(const key of ["mana","food","wood","stone"]){const have=key==="mana"?current.mana:current.resources[key],need=Number(cost[key])||0;if(have<need)return{ok:false,missing:key,amount:need-have};}for(const key of ["mana","food","wood","stone"]){const need=Number(cost[key])||0;if(key==="mana")current.mana-=need;else current.resources[key]-=need;}return{ok:true};}
export function chooseHostileFaction(state,self,populations,recentHostility={}){return activeFactionIds(state).filter(id=>id!==self&&(populations[id]||0)>0).sort((a,b)=>(recentHostility[b]||0)-(recentHostility[a]||0)||(populations[a]||0)-(populations[b]||0)||a.localeCompare(b))[0]||null}
export function factionOutcome(populations,playerId="player",graceElapsed=true){if(!graceElapsed)return null;if((populations[playerId]||0)<=0)return false;return Object.entries(populations).every(([id,count])=>id===playerId||count<=0)?true:null}
export function chooseReckoningLoss(populations,roll,guard=null){const living=Object.entries(populations).filter(([,count])=>count>0);if(living.length<2)return null;const total=living.reduce((sum,[,count])=>sum+count,0),weights=living.map(([id,count])=>[id,(total-count)*(guard===id ? .72 : 1)]),weightTotal=weights.reduce((sum,[,weight])=>sum+weight,0),ticket=Math.min(.999999999,Math.max(0,roll))*weightTotal;let cursor=0;for(const [id,weight] of weights){cursor+=weight;if(ticket<cursor)return id;}return weights.at(-1)[0];}
export function validFactionState(state,definitions=FRONTIER_FACTIONS){if(!state||typeof state!=="object")return false;return definitions.every(def=>{const item=state[def.id];return item&&item.id===def.id&&Number.isFinite(item.mana)&&item.mana>=0&&["food","wood","stone"].every(key=>Number.isFinite(item.resources?.[key])&&item.resources[key]>=0);});}

// Set the pace once at muster so the last few fighters don't slow to a crawl.
// In lopsided battles the smaller armies usually fall well before the largest.
export function reckoningClock(populations, saved, legacyMarch = 4) {
  const sizes = Object.values(populations);
  const total = sizes.reduce((sum,n)=>sum+n,0);
  const opposition = total - Math.max(0,...sizes);
  const expectedLosses = Math.min(total, opposition * 2);
  const rate = Math.max(1/.22, expectedLosses / 12);
  return {
    march: Number.isFinite(saved?.march) ? Math.min(4,Math.max(0,saved.march)) : Math.min(4,Math.max(0,legacyMarch)),
    rate: Number.isFinite(saved?.rate) && saved.rate>=1/.22 && saved.rate<=10000 ? saved.rate : rate,
    fraction: saved?.fraction>=0 && saved.fraction<1 && Number.isFinite(saved.fraction) ? saved.fraction : 0
  };
}

export function advanceReckoning(clock, seconds) {
  const marching = Math.min(clock.march,seconds);
  clock.march -= marching;
  const losses = clock.fraction + (seconds-marching)*clock.rate;
  const whole = Math.floor(losses);
  clock.fraction = losses-whole;
  return whole;
}

// Each new duel draws independently of the map generator. Old saves always
// used Veyra. Multiplayer rosters retain their established order.
export const RIVAL_PLANS = Object.freeze({
  rival:  {style:"Raider",  summary:"Sends raiders and champions early.", raid:.12, champion:90, bog:.22, quake:.8},
  rival2: {style:"Builder", summary:"Expands before committing to raids.", raid:-.12, champion:158, bog:.18, quake:.65},
  rival3: {style:"Trickster", summary:"Disrupts settlements with bogs and quakes.", raid:0, champion:139, bog:.48, quake:1.6}
});
const rivals=Object.keys(RIVAL_PLANS);

export function drawDuelOpponent(random=Math.random){
  return rivals[Math.floor(random()*rivals.length)];
}

export function rosterIds(count,duelOpponent="rival"){
  return count===1?["player",duelOpponent]:["player",...rivals.slice(0,count)];
}

export function savedRoster(snapshot){
  const count=snapshot.rivals??1;
  if(count===0&&snapshot.mode==="sandbox"&&snapshot.matchVariant==="sandbox")return ["player"];
  if(![1,2,3].includes(count))return null;
  if(snapshot.duelOpponent!==undefined&&(count!==1||!rivals.includes(snapshot.duelOpponent)))return null;
  return rosterIds(count,snapshot.duelOpponent);
}
