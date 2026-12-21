import test from 'node:test';
import assert from 'node:assert/strict';
import {driverInput,gearbox,steeringAxis} from './driving.js';
import {driveVehicle} from './vehicle-model.js';
test('stick dead zone, progressive steering and digital override',()=>{
  assert.equal(steeringAxis(.1),0);
  assert.ok(steeringAxis(.5)>0&&steeringAxis(.5)<.5);
  assert.equal(steeringAxis(-1),-1);
  assert.equal(driverInput(k=>k==='KeyD',-1,.2,0,false).steer,-1);
  assert.equal(driverInput(()=>false,0,.3,0,false).throttle,.3);
  const stop=driverInput(()=>false,0,.75,.25,true);
  assert.equal(stop.throttle,0);
  assert.equal(stop.braking,.25);
});
test('gear sound avoids flutter around an upshift',()=>{
  const step=gearbox();
  assert.equal(step(17,1,.1).gear,2);
  assert.equal(step(15,0,.5).gear,2);
  assert.equal(step(10,0,.5).gear,1);
});
test('tour handbrake progressively loads rear and restores grip',()=>{
  const grip=[],brakes=[],state={steer:0};
  const car={currentVehicleSpeed:()=>42,setWheelEngineForce(){},setWheelSteering(){},
    setWheelBrake(i,v){brakes[i]=v},setWheelFrictionSlip(i,v){grip[i]=v}};
  const step=handbrake=>driveVehicle(car,state,{handbrake},1/120,true,42,'',true);
  step(true);
  assert.ok(brakes[2]>brakes[0]&&brakes[2]<5);
  for(let i=0;i<12;i++)step(true);
  assert.ok(grip[2]<grip[0]);
  step(false);
  assert.ok(grip[2]<grip[0]);
  for(let i=0;i<25;i++)step(false);
  assert.equal(grip[2],grip[0]);
  assert.equal(brakes[2],0);
});
