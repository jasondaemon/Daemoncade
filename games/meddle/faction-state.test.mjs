import assert from "node:assert/strict";import{addFactionIncome,chooseHostileFaction,chooseReckoningLoss,createFactionState,factionOutcome,FRONTIER_FACTIONS,spendFactionResources,validFactionState}from"./faction-state.mjs";
const state=createFactionState();assert.equal(validFactionState(state),true);assert.deepEqual(Object.keys(state),["player","rival","rival2"]);addFactionIncome(state,"rival2",{mana:25,wood:4});assert.equal(state.rival2.mana,155);assert.equal(spendFactionResources(state,"rival2",{mana:20,wood:50,stone:20}).ok,true);assert.equal(spendFactionResources(state,"rival2",{stone:999}).missing,"stone");assert.equal(chooseHostileFaction(state,"rival2",{player:8,rival:10,rival2:7},{player:2,rival:9}),"rival");assert.equal(factionOutcome({player:4,rival:0,rival2:0}),true);assert.equal(factionOutcome({player:4,rival:0,rival2:1}),null);assert.equal(factionOutcome({player:0,rival:1,rival2:0}),false);for(const roll of [0,.2,.5,.8,.999])assert.ok(["player","rival","rival2"].includes(chooseReckoningLoss({player:10,rival:10,rival2:10},roll)));const fourth=[...FRONTIER_FACTIONS,{id:"rival3",name:"Fourth",kind:"ai",color:"#9aa"}];assert.equal(validFactionState(createFactionState(fourth),fourth),true);console.log("Meddle faction state: three-faction economy, targeting, outcome, Reckoning, and fourth-faction extension OK");

import test from "node:test";
import {drawDuelOpponent,rosterIds,savedRoster,RIVAL_PLANS} from "./faction-state.mjs";

test("each rival receives an equal third of duel draws",()=>{
  const ids=["rival","rival2","rival3"];
  for(let i=0;i<300;i++)assert.equal(drawDuelOpponent(()=>i/300),ids[Math.floor(i/100)]);
});
test("duel saves restore the drawn opponent and legacy saves keep Veyra",()=>{
  for(const duelOpponent of Object.keys(RIVAL_PLANS))
    assert.deepEqual(savedRoster({rivals:1,duelOpponent}),["player",duelOpponent]);
  assert.deepEqual(savedRoster({}),["player","rival"]);
  assert.equal(savedRoster({duelOpponent:"player"}),null);
  assert.equal(savedRoster({rivals:2,duelOpponent:"rival3"}),null);
  for(const count of [2,3])assert.deepEqual(rosterIds(count,"rival3"),["player","rival","rival2","rival3"].slice(0,count+1));
});
test("raid, expansion and disruption preferences differ",()=>{
  const {rival:a,rival2:b,rival3:c}=RIVAL_PLANS;
  assert.ok(a.raid>c.raid && c.raid>b.raid && a.champion<b.champion);
  assert.ok(c.bog>Math.max(a.bog,b.bog) && c.quake>Math.max(a.quake,b.quake));
});
