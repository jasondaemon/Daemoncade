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
  assert.deepEqual(readCup(c,store),{times:[115],best:30,won:true});
  assert.deepEqual(readCup(c,{getItem:()=>'{'}),{times:[],best:0});
  assert.equal(recordRound(c,fullTour,{times:[],best:0},0,48,{}).saved,false);
});

import {prizes,titles,wonCup,standings} from './championship.js';
import {carById,resolveSelection} from './car-catalog.js';
import {createGarageState,selectGarageItem,saveGarage,readGarage} from './garage-progression.js';
test('only different cup titles progress the garage, including legacy results',()=>{
  const db=new Map(),store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const win=c=>{
    let last;
    for(let r=0;r<3;r++)last=recordRound(c,fullTour,readCup(c,store),r,54,store);
    return last.newTitle;
  };
  for(let count=0;count<=7;count++){
    assert.equal(titles(fullTour,store).length,count);
    const access={cupsWon:count};
    for(const p of prizes){
      const car=carById(p.id);
      const result=selectGarageItem(createGarageState(),{carId:p.id,cosmeticId:car.cosmetics[0].id},access);
      assert.equal(result.selected,count>=p.wins);
      assert.ok(saveGarage(store,result.state));
      assert.equal(resolveSelection(readGarage(store),access).car.id,count>=p.wins?p.id:"formula-apex");
    }
    if(count<7){
      assert.ok(win(cups[count]));
      assert.equal(win(cups[count]),false);
      recordRound(cups[count],fullTour,readCup(cups[count],store),0,120,store);
    }
  }
  assert.ok(wonCup(cups[0],fullTour,{times:[120],best:20}));
  assert.equal(wonCup(cups[0],fullTour,{times:[120],best:18}),false);
});
test('legacy tied scores award a title only when elapsed time wins the tiebreak',()=>{
  const c=cups[0];
  const goals=c.legs.map((id,i)=>targets(c,i,fullTour.find(t=>t.id===id)).sort((a,b)=>a-b));
  const results=new Set();
  for(const a of [0,1,2,3])for(const b of [0,1,2,3])for(const d of [0,1,2,3]){
    const times=[a,b,d].map((place,i)=>place?goals[i][place-1]+.1:54);
    const order=standings(c,fullTour,times);
    const points=order.find(r=>!r.id).points;
    if(points>=20)assert.equal(order[0].id,0);
    if(points!==18)continue;
    for(const extra of [0,180]){
      const attempt=times.map((t,i)=>t+([a,b,d][i]===3?extra:0));
      const win=standings(c,fullTour,attempt)[0].id===0;
      assert.equal(wonCup(c,fullTour,{times:attempt,best:18}),win);
      results.add(win);
    }
  }
  assert.equal(results.size,2);
});
