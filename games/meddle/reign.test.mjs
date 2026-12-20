import test from "node:test";
import assert from "node:assert/strict";
import {campaign,contest,daily,objectives,supportField} from "./reign.mjs";
import {savedRoster} from "./faction-state.mjs";
import {matchVariantRule,settlementStageForSupport} from "./rules.mjs";

const mine=new Set(["player"]),theirs=new Set(["rival"]),empty=new Set(),both=new Set([...mine,...theirs]);
test("the Crown requires an uninterrupted player presence and survives a save",()=>{
  const crown=objectives(34,"classic");
  contest(crown,[theirs],20);
  assert.equal(crown.earned,false);
  contest(crown,[mine],14);
  contest(crown,[both],1);
  contest(crown,[mine],14);
  assert.equal(crown.earned,false);
  const loaded=JSON.parse(JSON.stringify(crown));
  contest(loaded,[mine],1);
  contest(loaded,[empty],20);
  assert.equal(loaded.earned,true);
});
test("Dominion requires two sites and denies points under challenge",()=>{
  const state=objectives(74,"dominion");
  for(let i=0;i<48;i++)assert.equal(contest(state,[mine,mine,theirs],1),null);
  assert.equal(contest(state,[both,empty,theirs],1),null);
  assert.equal(state.seconds,0);
  for(let i=0;i<44;i++)assert.equal(contest(state,[empty,empty,theirs],1),null);
  assert.equal(contest(state,[empty,empty,theirs],1),"player");
});
test("a CPU can win Dominion with separated armies",()=>{
  const state=objectives(170,"dominion");
  for(let i=0;i<51;i++)contest(state,[theirs,mine,theirs],1);
  assert.equal(state.majority,"rival");
  assert.equal(contest(state,[empty,mine,empty],1),"rival");
});
test("training shelf has a single upgrade joint and floods at the water line",()=>{
  const field=(h,water)=>supportField(3,3,8,water,(x,y)=>x===6&&y===6?h:4);
  assert.equal(settlementStageForSupport(field(5,1).inside.length).cap,11);
  assert.equal(settlementStageForSupport(field(4,1).inside.length).cap,14);
  assert.equal(field(4,4).inside.length,0);
});
test("shared challenge uses the same UTC day in different locales",()=>{
  const a=daily(new Date("2026-01-02T02:00Z"));
  assert.deepEqual(a,daily(new Date("2026-01-01T21:00-05:00")));
  assert.notEqual(a.seed,daily(new Date("2026-01-03T02:00Z")).seed);
});
test("only sandbox saves can omit all opponents",()=>{
  assert.deepEqual(savedRoster({mode:"sandbox",matchVariant:"sandbox",rivals:0}),["player"]);
  assert.equal(savedRoster({rivals:0}),null);
  assert.equal(campaign.length,4);
  for(const id of ["mortal","dominion","sandbox"])assert.equal(matchVariantRule(id).reckoning,false);
});
