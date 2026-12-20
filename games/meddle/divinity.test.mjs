import assert from "node:assert/strict";
import test from "node:test";
import {field,cleansing,fissure,warded} from "./divinity.mjs";
import {normalizePopulousTerrain} from "./terrain-model.mjs";
import {summarize,recordResult} from "./records.mjs";

test("Rift follows the view, clips at the coast and preserves valid slopes",()=>{
  const grid=Array.from({length:17},(_,y)=>Array.from({length:17},(_,x)=>Math.min(7,Math.floor((x+y)/3))));
  const original=structuredClone(grid);
  for(let rotation=0;rotation<4;rotation++)for(const t of [{x:8,y:8},{x:0,y:0},{x:15,y:15}]){
    const cells=field("rift",t,16,rotation);
    assert.equal(cells.length,t.x===8?7:4);
    assert.equal(new Set(cells.map(c=>rotation%2?c.x:c.y)).size,1);
    const edits=fissure(grid,cells);
    assert.deepEqual(grid,original);
    const after=structuredClone(grid);
    for(const {x,y,to,from} of edits){
      assert.equal(after[y][x],from);
      assert.ok(to<from&&to>=0);
      after[y][x]=to;
    }
    assert.deepEqual(normalizePopulousTerrain(after),after);
    for(const c of cells)assert.equal(after[c.y][c.x],Math.max(0,grid[c.y][c.x]-2));
  }
});
test("Renew affects only bogs and confirmed rock scars inside the field",()=>{
  const rock={type:"rock",x:3.2,y:3.5,scar:true};
  const all=[rock,{...rock,x:9},{...rock,scar:false},{...rock,type:"tree"},{...rock,scar:"true"}];
  const bogs=new Set(["3,3","1,2","8,8"]);
  assert.deepEqual(cleansing(field("renew",{x:3,y:3},12),bogs,all),{mud:["1,2","3,3"],rubble:[rock]});
  assert.equal(bogs.size,3);assert.equal(all.length,5);
});
test("Ward boundaries, allegiance and expiry agree with the preview after reload",()=>{
  const center={x:4,y:7},wards=JSON.parse(JSON.stringify({player:{...center,until:50}}));
  const cells=field("ward",center,14);
  for(let x=0;x<14;x++)for(let y=0;y<14;y++){
    const unit={x:x+.8,y:y+.1,faction:"player"};
    assert.equal(warded(unit,wards,49.9),cells.some(c=>c.x===x&&c.y===y));
    assert.equal(warded(unit,wards,50),false);
    assert.equal(warded({...unit,faction:"rival3"},wards,20),false);
  }
});
test("records are idempotent, separate rematches and exclude sandbox",()=>{
  const data=new Map([["meddleReign.corrupt","?"]]);
  const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),key:i=>[...data.keys()][i],get length(){return data.size}};
  const e={id:"a",level:"standard",mode:"daily",seconds:83,towns:8,souls:44,peak:32,battle:60,win:true,world:2,at:4};
  assert.ok(recordResult(store,e));
  assert.equal(recordResult(store,e),false);
  assert.equal(recordResult(store,{...e,id:"b",mode:"sandbox"}),false);
  assert.ok(recordResult(store,{...e,id:"c",seconds:45,win:false,mode:"campaign"}));
  const t=summarize(store);
  assert.deepEqual(t.difficulty.standard,[1,1]);
  assert.deepEqual([t.fastest,t.matches,t.souls,t.towns,t.daily.length,t.peak,t.battle],[83,2,88,16,1,32,60]);
});

import {chooseReckoningLoss} from "./faction-state.mjs";
test("Crown protection shifts casualty odds without adding souls or granting immunity",()=>{
  const totals={player:10,rival:10};
  assert.equal(chooseReckoningLoss(totals,.45),"player");
  assert.equal(chooseReckoningLoss(totals,.45,"player"),"rival");
  assert.equal(chooseReckoningLoss(totals,.1,"player"),"player");
  assert.equal(chooseReckoningLoss(totals,.55,"rival"),"player");
  assert.deepEqual(totals,{player:10,rival:10});
});
