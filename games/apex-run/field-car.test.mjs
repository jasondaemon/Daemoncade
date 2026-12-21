import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../vendor/three/three.module.min.js';
import {fieldCar} from './field-car.js';
import {drivers} from './cockpit.js';
import {paints,rivals} from './championship.js';

// Canvas calls are verified separately in Chrome. Supply a drawing surface
// here to check the actual geometry, transforms and remote-seat lifecycle.
globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{
  get:(ctx,key)=>ctx[key]||(()=>{})
})})};

test('three textured silhouettes with four rolling wheels fit the race budget',()=>{
  const heights=new Set();
  for(const id of [0,1,2]){
    const car=fieldCar(T,{id,color:paints[id],number:id+1,team:rivals[id]});
    const {root}=car,body=root.children[0];
    assert.equal(root.children.length,5);
    assert.equal(new Set(root.children.map(m=>m.material)).size,1);
    assert.equal(body.material.map.colorSpace,T.SRGBColorSpace);
    assert.ok(body.material.vertexColors);
    assert.ok(body.geometry.attributes.position.count<12000);
    const bounds=new T.Box3().setFromObject(root,true);
    heights.add(bounds.max.y);
    assert.ok(bounds.min.y>-.86&&bounds.max.z<1.3);
    car.update(12);
    root.position.x++;
    car.update(11);
    assert.notEqual(root.children[1].rotation.z,0);
  }
  assert.equal(heights.size,3);
});

test('multiplayer keeps the local seat clear and hides absent and overlapping rivals',()=>{
  const scene=new T.Scene(),origin=new T.Vector3(),cars=drivers(T,scene,1);
  const poses=[0,1,2].map(i=>[10+i,0,0,0,0,0,1]);
  cars.receive(poses,paints);cars.step(1,origin);
  assert.deepEqual(scene.children.map(c=>c.name),['APEX 1','APEX 3']);
  assert.ok(scene.children.every(c=>c.visible));
  cars.receive([null,null,[1,0,0,0,0,0,1]],paints);
  cars.step(1,origin);
  assert.ok(scene.children.every(c=>!c.visible));
  cars.receive(poses,paints);cars.step(1,origin);
  assert.equal(scene.children.length,2);
  assert.ok(scene.children.every(c=>c.visible));
});
