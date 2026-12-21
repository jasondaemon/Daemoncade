import test from 'node:test';
import assert from 'node:assert/strict';
import {cups, targets, arrival, pursuit, readCup, recordRound, referenceClock} from './championship.js';
import {fullTour} from './tour.js';
test('every full route is used once and rivals alternate the lead',()=>{
  assert.deepEqual(cups.flatMap(c=>c.legs).sort(),fullTour.map(c=>c.id).sort());
  for(const cup of cups){
    const leaders=cup.legs.map((id,round)=>{
      const times=targets(cup,round,fullTour.find(c=>c.id===id));
      return times.indexOf(Math.min(...times));
    });
    assert.equal(new Set(leaders).size,3);
  }
});
test('rolling chase clock agrees with standings and finish',()=>{
  for(let i=0;i<3;i++){
    assert.ok(pursuit(0,82,64,i)>0);
    assert.equal(pursuit(82,82,64,i),64);
    assert.ok(Math.abs(arrival(pursuit(42,82,64,i),82,64,i)-42)<1e-6);
  }
});
test('overlapping bridges use sector and elevation',()=>{
  const clock=referenceClock({hz:1,time:3,frames:[[0,0,1,0],[1,10,1,0],[2,0,8,0],[3,10,8,0]]},[1,2,3]);
  assert.equal(clock({x:5,y:1,z:0},0),.5);
  assert.equal(clock({x:5,y:8,z:0},2),2.5);
  assert.equal(clock({x:5,y:8,z:90},2),null);
});
test('perfect cup persists across races and survives replay',()=>{
  const db=new Map(),store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const c=cups[0];
  for(let r=0;r<3;r++){
    const state=recordRound(c,fullTour,readCup(c,store),r,54,store);
    assert.equal(state.order[0].points,10*(r+1));
    assert.equal(state.order.reduce((n,d)=>n+d.points,0),22*(r+1));
  }
  recordRound(c,fullTour,readCup(c,store),0,115,store);
  assert.deepEqual(readCup(c,store),{times:[115],best:30});
  assert.deepEqual(readCup(c,{getItem:()=>'{'}),{times:[],best:0});
  assert.equal(recordRound(c,fullTour,{times:[],best:0},0,48,{}).saved,false);
});
