import assert from "node:assert/strict";
import test from "node:test";
import {advanceReckoning,reckoningClock,chooseReckoningLoss} from "./faction-state.mjs";

const sample=(population,draws=12000)=>{const result=Object.fromEntries(Object.keys(population).map(id=>[id,0]));for(let index=0;index<draws;index++)result[chooseReckoningLoss(population,(index+.5)/draws)]++;return result;};
const equal=sample({player:10,rival:10,rival2:10});for(const count of Object.values(equal))assert.ok(Math.abs(count-4000)<=2,JSON.stringify(equal));
const weighted=sample({player:20,rival:10,rival2:10});assert.ok(weighted.player<weighted.rival&&weighted.player<weighted.rival2,JSON.stringify(weighted));
const two=sample({player:10,rival:10,rival2:0});assert.equal(two.player,6000);assert.equal(two.rival,6000);assert.equal(two.rival2,0);
console.log("Meddle Reckoning lottery: all living hosts receive correct inverse-strength casualty weight");


test("large battles scale to opposing strength and keep their pace through a save",()=>{
  const clock=reckoningClock({player:2986,rival:135});
  assert.equal(advanceReckoning(clock,3.75),0);
  const march=reckoningClock({player:2986,rival:135},JSON.parse(JSON.stringify(clock)));
  assert.equal(advanceReckoning(march,.5),5);
  const resumed=reckoningClock({player:2986,rival:130},JSON.parse(JSON.stringify(march)));
  assert.equal(advanceReckoning(resumed,5.75),130);
  const small=reckoningClock({player:5,rival:4},null,0);
  assert.equal(advanceReckoning(small,.2),0);
  assert.equal(advanceReckoning(small,.03),1);
});

test("6,000 fighters resolve within 17 game seconds at any speed, even on slow frames",()=>{
  for(const sizes of [{player:3000,rival:3000},{player:1500,rival:1400,rival2:1800,rival3:1300}]){
    for(const speed of [1,2,4]){
      const clock=reckoningClock(sizes);
      let total=0,frames=0;
      while(total<6000&&frames<400){
        total+=advanceReckoning(clock,.05*speed);
        frames++;
      }
      assert.ok(frames*.05<=17/speed);
      assert.ok(frames*.05>=15/speed);
    }
  }
});
