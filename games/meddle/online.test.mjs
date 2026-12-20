import test from "node:test";
import assert from "node:assert/strict";
import {legal,pack,unpack,validate} from "./online.mjs";

test("only bounded room actions can reach a host",()=>{
  for(const a of [[0,1,2,-1],[1],[2,0],[3,34,34,0],[4,0,0,0],[5,2,3,0],[13,0,0,0]])
    assert.equal(legal(a,34,2),true);
  for(const a of [null,{},["3",1,1,1],[0,2,0,0],[0,1,3,0],[0,1,0,2],[1,1],[2,-1],
    [3,35,1,0],[4,0,-1,0],[5,34,1,0],[6,0,0,9],[14,0,0,0],[11,0,0,NaN]])
    assert.equal(legal(a,34,2),false);
});

function world(){
  return {v:1,round:1,seed:1,time:1000,water:1,paused:false,end:-2,land:"1".repeat(35*35),bogs:[],
    majority:-1,seconds:0,sites:Array(3).fill([-1,-1,0,0]),
    teams:Array(2).fill([125,0,-1,-1,12,12,0,0,0,0]),
    props:[],effects:[],homes:[[1,2,0,1,5,1,30,0,2,0]],units:[[3,2,1,10,8,1,1,0,0,1,1,0]]};
}
test("render frames round trip with no active simulation objects",async()=>{
  const s=world(),data=await pack(s);
  assert.deepEqual(await unpack(data,34,2),s);
  assert.throws(()=>validate(s,54,2));
  assert.throws(()=>validate(s,34,3));
});
test("malformed or excessive state is rejected before rendering",async()=>{
  for(const bad of [{round:0},{round:"1"},{round:1.5},{land:""}, {end:8},{bogs:[-1]},{homes:[[0,0,0,9,0,1,0,0,0,0]]},
    {units:[[3,2,"player",10,8,1,1,0,0,1,1,0]]},{props:Array(1200).fill([0,0,0,1,0,0])}])
    assert.throws(()=>validate({...world(),...bad},34,2));
  await assert.rejects(unpack(await pack("x".repeat(300000)),34,2),/Oversized/);
});
