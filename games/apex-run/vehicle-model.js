// Rapier's vehicle axes are local +X forward, +Y up and +Z axle. The forces
// below target a ~900 kg arcade car: stronger launch torque tapers into the
// original cruise response, while braking stays in the established arcade tune.
export const VEHICLE={suspensionRest:.48,gravity:-16,maxSpeed:38,reverseMaxSpeed:10,reverseEngageSpeed:.75,engine:1200,launchEngine:1550,launchFadeSpeed:25,reverseScale:-.75,serviceBrake:35,handbrakeFront:250,handbrakeRear:1900,roadGrip:2.35,driftGrip:1.05,offroadGrip:1.55,steerLow:.48,steerHigh:.065,steerRise:1.2,steerRelease:5.6,steerCounter:4.2};
// Suspension rays should see the road group, never the physical guardrail.
// The chassis retains its default all-groups mask, so rails still block it.
export const SUSPENSION_QUERY_GROUPS=(1<<16)|1;
export const RAIL_COLLISION_GROUPS=(2<<16)|1;
// Suppress internal triangle normals so a glancing hit slides along the
// rail instead of catching the nose on a seam between adjacent panels.
export function railCollider(RAPIER, mesh) {
  return RAPIER.ColliderDesc.trimesh(
    new Float32Array(mesh.positions),
    new Uint32Array(mesh.indices),
    RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
  ).setFriction(.08)
    .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Min)
    .setRestitution(.08)
    .setCollisionGroups(RAIL_COLLISION_GROUPS);
}
export const WHEEL_OFFSETS=[{x:1.55,y:.08,z:1.02},{x:1.55,y:.08,z:-1.02},{x:-1.45,y:.08,z:1.02},{x:-1.45,y:.08,z:-1.02}];
export function clampVehicle(v,min,max){return Math.max(min,Math.min(max,v))}
// Grass already reduces tire grip and engine force. Keep the remaining terrain
// resistance deliberately small and bounded. This must be an impulse scaled by
// dt: Rapier's addForce is persistent, so adding it every physics tick silently
// accumulated an ever-growing force that eventually overcame full throttle.
export function applySurfaceDrag(chassis,surfaceBlend,dt){const v=chassis.linvel(),speed=Math.hypot(v.x,v.z),magnitude=Math.min(280,(1-clampVehicle(surfaceBlend,0,1))*24*Math.max(0,speed-6));if(magnitude>0)chassis.applyImpulse({x:-v.x/speed*magnitude*dt,y:0,z:-v.z/speed*magnitude*dt},true);return magnitude}
// A wheel ray is the preferred support signal. When a chassis is belly-down
// after a rail strike, accept only a real upward road/terrain manifold as the
// fallback. Upright orientation and low vertical velocity alone are not proof
// of support: both are also true at the apex of a slow jump.
export function hasSupportingContact(world,chassisCollider,supportColliders){for(const collider of supportColliders){let supported=false;world.contactPair(chassisCollider,collider,(manifold,flipped)=>{const normal=manifold.normal(),towardSupportY=flipped?-normal.y:normal.y;if(towardSupportY<-.45&&manifold.numSolverContacts()>0)supported=true});if(supported)return true}return false}
// Rapier's ray-cast tires only create lateral steering force while rolling.
// At parking speed a wall contact can therefore hold the chassis when the
// suspension unloads. Apply a small local-axis
// tire scrub and yaw impulse while throttle+steer are deliberate. This is
// ordinary physical force (never a pose change) and does not depend on track
// coordinates, rail proximity, or recovery state.
export function applyLowSpeedSteering(chassis,vehicle,input,dt,chassisSupported=false){const velocity=chassis.linvel(),speed=Math.hypot(velocity.x,velocity.z),direction=input.steer??((input.left?1:0)-(input.right?1:0)),contacts=[0,1,2,3].filter(i=>vehicle.wheelIsInContact(i)).length,q=chassis.rotation(),up={x:2*(q.x*q.y-q.w*q.z),y:1-2*(q.x*q.x+q.z*q.z),z:2*(q.y*q.z+q.w*q.x)};if(speed>6||!input.forward||!direction||up.y<=.7||(contacts<2&&!chassisSupported))return 0;const lateral={x:2*(q.x*q.z+q.w*q.y),y:2*(q.y*q.z-q.w*q.x),z:1-2*(q.x*q.x+q.y*q.y)},scrub=-direction*9000*dt,yaw=direction*14000*dt;chassis.applyImpulse({x:lateral.x*scrub,y:lateral.y*scrub,z:lateral.z*scrub},true);chassis.applyTorqueImpulse({x:up.x*yaw,y:up.y*yaw,z:up.z*yaw},true);return Math.abs(scrub)}
export function createVehicle(RAPIER,world,start={x:-2,y:2.2,z:0}){
  const chassis=world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(start.x,start.y,start.z).setCanSleep(false).setCcdEnabled(true).setLinearDamping(.08).setAngularDamping(.55));
  // Keep the same outer envelope as the old box, but round its sharp corners.
  // A square nose could lock against the continuous rail wall with no tangent
  // for the contact solver to deflect along, even while all four tires remained
  // on asphalt. The 22 cm radius gives glancing contacts a separating normal.
  const chassisCollider=world.createCollider(RAPIER.ColliderDesc.roundCuboid(2.08,.02,.8,.22).setTranslation(0,-.08,0).setMass(1080).setFriction(.62),chassis);
  const vehicle=world.createVehicleController(chassis);
  for(const p of WHEEL_OFFSETS){vehicle.addWheel(p,{x:0,y:-1,z:0},{x:0,y:0,z:1},.42,VEHICLE.suspensionRest);const i=vehicle.numWheels()-1;vehicle.setWheelSuspensionStiffness(i,72);vehicle.setWheelSuspensionCompression(i,5.2);vehicle.setWheelSuspensionRelaxation(i,6.4);vehicle.setWheelMaxSuspensionTravel(i,.38);vehicle.setWheelMaxSuspensionForce(i,18000);vehicle.setWheelSideFrictionStiffness(i,1.35);vehicle.setWheelFrictionSlip(i,VEHICLE.roadGrip)}
  return{chassis,chassisCollider,vehicle,wheelOffsets:WHEEL_OFFSETS};
}
export function driveVehicle(vehicle,state,input,dt,onRoad=true,motionSpeed=null,effect="",arcade=false){
  const cap=arcade?(effect==="boost"?88:71):VEHICLE.maxSpeed;
  const signedSpeed=vehicle.currentVehicleSpeed?.()||0,speed=Math.abs(signedSpeed),actualSpeed=Number.isFinite(motionSpeed)?Math.max(0,motionSpeed):speed,target=input.steer??((input.left?1:0)-(input.right?1:0)),opposing=target&&state.steer&&Math.sign(target)!==Math.sign(state.steer),rate=target?(opposing?VEHICLE.steerCounter:VEHICLE.steerRise):VEHICLE.steerRelease;state.steer+=clampVehicle(target-state.steer,-dt*rate*(arcade?1.6:1),dt*rate*(arcade?1.6:1));
  // When boost expires, wheel braking can unload the rear axle and spin
  // the car during even a slight turn. Bleed excess horizontal speed at
  // the center of mass, preserving the direction of travel and vertical arc.
  if(arcade && actualSpeed>cap){
    const body=vehicle.chassis(),v=body.linvel(),horizontal=Math.hypot(v.x,v.z);
    if(horizontal>cap){
      const scale=1-Math.min(horizontal-cap,10*dt)/horizontal;
      body.setLinvel({x:v.x*scale,y:v.y,z:v.z*scale},true);
    }
  }
  const roadFraction=Array.isArray(onRoad)?onRoad.filter(Boolean).length/onRoad.length:(onRoad?1:0);if(!Number.isFinite(state.surfaceBlend))state.surfaceBlend=roadFraction;state.surfaceBlend+=clampVehicle(roadFraction-state.surfaceBlend,-dt*3.2,dt*5.5);
  if(!input.reverse){state.reversePressed=false;state.reverseIntent=false}else if(!state.reversePressed){state.reversePressed=true;state.reverseIntent=actualSpeed<=VEHICLE.reverseEngageSpeed}const reversing=input.reverse&&state.reverseIntent,speedRatio=clampVehicle(speed/VEHICLE.maxSpeed,0,1),curve=speedRatio*speedRatio,steerLimit=VEHICLE.steerLow+(VEHICLE.steerHigh-VEHICLE.steerLow)*curve,throttle=input.forward?(input.throttle??1):reversing&&speed<VEHICLE.reverseMaxSpeed?VEHICLE.reverseScale*(input.braking??1):0,surfacePower=.8+.2*state.surfaceBlend,launchBlend=1-clampVehicle(actualSpeed/VEHICLE.launchFadeSpeed,0,1),forwardEngine=VEHICLE.engine+(VEHICLE.launchEngine-VEHICLE.engine)*launchBlend,engine=throttle*(speed>cap&&throttle>0?0:throttle>0?forwardEngine:VEHICLE.engine)*surfacePower,service=input.reverse&&!reversing&&actualSpeed>.25?VEHICLE.serviceBrake*(input.braking??1):0,surfaceGrip=VEHICLE.offroadGrip+(VEHICLE.roadGrip-VEHICLE.offroadGrip)*state.surfaceBlend;
  // Feather the rear axle into a slide and progressively restore contact.
  // A tap should trim a corner without instantly locking all four wheels.
  const requested=input.handbrake?1:0;
  const previous=state.drift||0;
  state.drift=arcade?previous+clampVehicle(requested-previous,-dt*5,dt*10):requested;
  for(let i=0;i<4;i++){
    const wheelRoad=Array.isArray(onRoad)?(onRoad[i]?1:0):state.surfaceBlend;
    const grip=VEHICLE.offroadGrip+(surfaceGrip-VEHICLE.offroadGrip)*(.35+.65*wheelRoad);
    const wheelGrip=i<2?grip:grip+(VEHICLE.driftGrip-grip)*state.drift;
    const lock=arcade?(i<2?8:46):(i<2?VEHICLE.handbrakeFront:VEHICLE.handbrakeRear);
    vehicle.setWheelEngineForce(i,engine*(arcade?(effect==="cut"?0:effect==="boost"?3:1.78):1));
    vehicle.setWheelBrake(i,service+(!arcade&&speed>cap?450:0)+lock*state.drift);
    vehicle.setWheelSteering(i,i<2?state.steer*steerLimit:0);
    vehicle.setWheelFrictionSlip(i,wheelGrip*(effect==="ice"?.32:effect==="dirt"?.66:effect==="grip"?1.5:1));
  }
  return{speed,steer:state.steer,steerLimit,engine,surfaceBlend:state.surfaceBlend};
}
// Grounded tires generate a strong self-aligning moment only after steering is
// released. This damps residual yaw without imposing a global-up orientation,
// fighting an intentional turn, or altering the car while airborne.
export function stabilizeChassis(chassis,vehicle,dt){const contacts=[0,1,2,3].filter(i=>vehicle.wheelIsInContact(i));if(contacts.length<2)return 0;const q=chassis.rotation(),w=chassis.angvel(),forward={x:1-2*(q.y*q.y+q.z*q.z),y:2*(q.x*q.y+q.w*q.z),z:2*(q.x*q.z-q.w*q.y)},yaw={x:2*(q.x*q.y-q.w*q.z),y:1-2*(q.x*q.x+q.z*q.z),z:2*(q.y*q.z+q.w*q.x)},rollRate=w.x*forward.x+w.y*forward.y+w.z*forward.z,yawRate=w.x*yaw.x+w.y*yaw.y+w.z*yaw.z,steering=Math.abs(vehicle.wheelSteering(0)||0),aligning=steering<.025?1500:35,tx=-forward.x*rollRate*180-yaw.x*yawRate*aligning,ty=-forward.y*rollRate*180-yaw.y*yawRate*aligning,tz=-forward.z*rollRate*180-yaw.z*yawRate*aligning;chassis.applyTorqueImpulse({x:tx*dt,y:ty*dt,z:tz*dt},true);return Math.hypot(tx,ty,tz)}
