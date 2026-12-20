import assert from 'node:assert/strict';
import test from 'node:test';
import {ground,rise} from './relief.mjs';
import {maximumNeighborDelta,populousTerrainShapePlan} from './terrain-model.mjs';

test('all legal binary slopes share edges and project without folds in every view',()=>{
  for(let mask=0;mask<16;mask++){
    const z=[0,1,2,3].map(i=>(mask>>i)&1);
    for(let r=0;r<4;r++){
      const height=(x,y)=>ground(...z,x,y);
      assert.equal(height(.5,.5),z.reduce((a,b)=>a+b)/4);
      for(let i=0;i<=16;i++){
        const t=i/16;
        assert.equal(height(1,t),ground(z[1],0,0,z[2],0,t));
        for(let j=0;j<16&&i<16;j++){
          const y=j/16;
          for(const water of [0,.35,.75]){
            const project=(u,v)=>(u+v)/2-rise*Math.max(water,height(u,v));
            assert.ok(project(t,y)<project(t+1/16,y+1/16));
          }
        }
      }
      z.push(z.shift());
    }
  }
});

test('alternating raises and excavations preserve grades at map edges and inland',()=>{
  for(const n of [34,54,74]){
    const h=Array.from({length:n+1},()=>Array(n+1).fill(3));
    for(const x of [0,n/2,n])for(const delta of [1,-1,1]){
      for(let step=0;step<7;step++){
        const edits=populousTerrainShapePlan(h,{x,y:x},delta);
        for(const e of edits)h[e.y][e.x]=e.to;
        assert.ok(maximumNeighborDelta(h)<=1);
      }
    }
  }
});
