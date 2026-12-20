import test from "node:test";
import assert from "node:assert/strict";
import {realmStarts,rollingHills,navigatorFor} from "./realms.mjs";
import {multiFactionOutcome,seededRandom} from "./rules.mjs";
import {maximumNeighborDelta,normalizePopulousTerrain} from "./terrain-model.mjs";

const ids=["player","rival","rival2","rival3"];
test("large starts leave a wide buffer between every pair of opponents",()=>{
  for(const size of [74,170])for(const count of [3,4])for(let seed=1;seed<=200;seed++){
    const homes=Object.values(realmStarts(size,ids.slice(0,count),seededRandom(seed)));
    assert.equal(homes.length,count);
    for(const a of homes){
      assert.ok(Math.min(a.x,a.y,size-a.x,size-a.y)>=size*.12);
      for(const b of homes)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>size*.57);
    }
  }
});

test("rolling openings provide dry building lots and several terraces",()=>{
  for(const n of [34,74,170])for(let seed=10;seed<30;seed++){
    const random=seededRandom(seed*19081),homes=realmStarts(n,ids.slice(0,n===34?2:4),random);
    const map=rollingHills(n,homes,random,.65);
    const h=normalizePopulousTerrain(map.map(row=>row.map(z=>7-z))).map(row=>row.map(z=>7-z));
    assert.ok(maximumNeighborDelta(h)<=1);
    assert.ok(new Set(h.flat()).size>=5);
    for(const {x,y} of Object.values(homes)){
      const local=h.slice(y-5,y+6).flatMap(row=>row.slice(x-5,x+6));
      assert.ok(new Set(local).size>=3);
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)assert.equal(h[y+j][x+i],4);
    }
  }
});

test("routes respect blocked corners, water, hazards and elevation, and remain independent",()=>{
  const h=Array.from({length:13},()=>Array(13).fill(3));
  const obstacles=[{x:1,y:0},{x:0,y:1}];
  assert.deepEqual(navigatorFor(h,1,obstacles,[])(0,0,3,3),[]);
  const wet=h.map(row=>row.map((z,x)=>x===5||x===6?0:z));
  assert.deepEqual(navigatorFor(wet,1,[],[])(0,0,10,10),[]);
  const cliff=h.map(row=>row.map((z,x)=>x>=5?7:z));
  const climb=navigatorFor(cliff,1,[],[]);
  assert.deepEqual(climb(0,0,10,10),[]);
  assert.ok(climb(0,0,10,10,3).length);
  const plan=navigatorFor(h,1,[],new Set(["5,5"]));
  const a=plan(0,0,10,10),b=plan(0,0,10,10);
  assert.ok(a.length>10);
  assert.ok(!a.some(p=>p.x===5.5&&p.y===5.5));
  a.shift();assert.equal(a.length+1,b.length);
  assert.deepEqual(plan(0,0,10,10),b);
});

test("all active peoples count toward the final outcome",()=>{
  assert.equal(multiFactionOutcome({player:1,rival:0,rival2:0,rival3:1},30),null);
  assert.equal(multiFactionOutcome({player:1,rival:0,rival2:0,rival3:0},30),true);
  assert.equal(multiFactionOutcome({player:0,rival:0,rival2:1,rival3:1},30),false);
});

test("settlers keep looking beyond nearby blocked sites and respect live reservations",()=>{
  const h=Array.from({length:22},()=>Array(22).fill(3));
  const wall=Array.from({length:21},(_,y)=>({x:3.5,y:y+.5}));
  const plan=navigatorFor(h,1,wall,new Set(["1,4"]));
  const free=new Set(["4,1","5,1","1,4","1,11","1,15"]);
  const terrain=(x,y)=>free.has(x+","+y)?12:0;
  const first=plan.survey(1.5,1.5,terrain);
  assert.deepEqual(first.path.at(-1),{x:1.5,y:11.5});
  free.delete("1,11");
  assert.equal(plan.survey(1.5,1.5,terrain).y,15.5);
  free.delete("1,15");
  assert.equal(plan.survey(1.5,1.5,terrain),null);
  free.add("1,1");
  assert.deepEqual(plan.survey(1.5,1.5,terrain),{x:1.5,y:1.5,path:[],scouting:false});
});

test("a walker crosses a crowded district in stages without claiming the waypoint",()=>{
  const h=Array.from({length:82},()=>Array(82).fill(3));
  const plan=navigatorFor(h,1,[],[]);
  const quality=(x,y)=>Math.hypot(x-40,y-40)>24?5:0;
  const scout=plan.survey(40.5,40.5,quality);
  assert.equal(scout.scouting,true);
  assert.ok(scout.path.length);
  const plot=plan.survey(scout.x,scout.y,quality);
  assert.equal(plot.scouting,false);
  assert.equal(quality(Math.floor(plot.x),Math.floor(plot.y)),5);
});
