import {flightArc} from "./stunt-drive.js?v=9";
import {events,loopShape,loopSteps} from "./tour.js?v=8";
import {requestedTrackId} from "./track-catalog.js?v=0.6.0-tour9";
import {buildStuntLoop} from "./stunt-loop.js?v=0.6.0-tour";

const ALPINE_ROUTE=Object.freeze([
  {x:-2,y:0,z:0,width:24,bank:0},{x:62,y:.5,z:0,width:24,bank:0},{x:96,y:2,z:-24,width:25,bank:-.08},{x:96,y:6,z:-72,width:25,bank:-.16},{x:78,y:9,z:-98,width:24,bank:-.1},{x:28,y:10,z:-108,width:23,bank:0},{x:-82,y:7,z:-103,width:24,bank:0},
  {x:-88,y:11,z:114,width:23,bank:.08},{x:-62,y:14,z:140,width:23,bank:.1},{x:126,y:11,z:140,width:24,bank:-.08},{x:150,y:7,z:114,width:25,bank:-.16},{x:150,y:2,z:8,width:23,bank:0},
]);
const SUMMIT_WIDTHS=[16,14,12,10,14,12,10,11,12,11,14,12,22,26,20,22,24,18,12,14,16];
const SUMMIT_ROUTE=Object.freeze([
  {x:-380,y:0,z:-280,bank:0},{x:-270,y:1,z:-330,bank:.08},{x:-120,y:5,z:-250,bank:.18},{x:40,y:9,z:-340,bank:-.18},{x:220,y:18,z:-300,bank:-.12},{x:360,y:28,z:-180,bank:-.2},{x:410,y:38,z:20,bank:.1},{x:280,y:30,z:240,bank:.18},{x:100,y:18,z:330,bank:.14},{x:-110,y:18,z:340,bank:-.12},{x:-300,y:30,z:260,bank:-.18},{x:-410,y:25,z:100,bank:-.12},{x:-400,y:14,z:-60,bank:.1},{x:-300,y:8,z:-160,bank:.18},{x:-150,y:12,z:-180,bank:.12},{x:0,y:20,z:-120,bank:-.1},{x:140,y:28,z:-20,bank:-.18},{x:220,y:22,z:90,bank:-.1},{x:340,y:14,z:110,bank:.04},{x:450,y:8,z:20,bank:.1},{x:500,y:2,z:-120,bank:0},
].map((point,index)=>Object.freeze({...point,width:SUMMIT_WIDTHS[index]})));
const HARBOR_ROUTE=Object.freeze([
  {x:-560,y:2,z:-260,width:16,bank:0},{x:-470,y:3,z:-310,width:15,bank:.08},{x:-350,y:5,z:-285,width:13,bank:-.12},{x:-270,y:7,z:-185,width:12,bank:-.16},{x:-325,y:8,z:-75,width:11,bank:.18},{x:-220,y:11,z:15,width:13,bank:.1},{x:-55,y:14,z:-5,width:15,bank:-.08},{x:120,y:16,z:5,width:14,bank:0},{x:240,y:14,z:25,width:18,bank:-.04},{x:365,y:20,z:115,width:15,bank:-.16},{x:430,y:28,z:255,width:13,bank:-.2},{x:300,y:31,z:360,width:12,bank:.16},{x:105,y:25,z:330,width:14,bank:.12},{x:-45,y:18,z:225,width:12,bank:-.14},{x:-170,y:20,z:315,width:11,bank:-.18},{x:-345,y:17,z:285,width:13,bank:.12},{x:-510,y:11,z:165,width:15,bank:.16},{x:-455,y:8,z:20,width:12,bank:-.16},{x:-590,y:7,z:-40,width:13,bank:-.08},{x:-700,y:6,z:-150,width:14,bank:.1},{x:-680,y:9,z:-400,width:13,bank:.14},{x:-480,y:12,z:-455,width:14,bank:-.1},{x:-260,y:14,z:-390,width:13,bank:.14},{x:-40,y:13,z:-455,width:12,bank:-.16},{x:180,y:11,z:-330,width:14,bank:.12},{x:330,y:9,z:-390,width:12,bank:-.18},{x:455,y:7,z:-170,width:15,bank:.12},{x:590,y:3,z:-25,width:20,bank:0},
].map(point=>Object.freeze(point)));
const SKYLINE_ROUTE=Object.freeze([
  {x:-820,y:2,z:-320,width:18,bank:0},{x:-700,y:2,z:-320,width:17,bank:.04},{x:-560,y:4,z:-260,width:15,bank:.1},{x:-450,y:8,z:-120,width:14,bank:-.12},
  {x:-300,y:10,z:0,width:16,bank:0},{x:-90,y:12,z:0,width:18,bank:0},{x:80,y:18,z:-120,width:14,bank:-.14},{x:160,y:28,z:-300,width:13,bank:-.2},
  {x:80,y:34,z:-470,width:12,bank:.18},{x:-140,y:36,z:-500,width:13,bank:.08},{x:-340,y:38,z:-420,width:17,bank:0},{x:-520,y:36,z:-300,width:17,bank:-.06},
  {x:-620,y:42,z:-100,width:12,bank:-.18},{x:-560,y:50,z:100,width:11,bank:-.2},{x:-360,y:52,z:220,width:12,bank:.14},{x:-120,y:48,z:250,width:14,bank:.1},
  {x:100,y:45,z:220,width:18,bank:0},{x:300,y:20,z:100,width:52,bank:-.04},{x:420,y:18,z:-80,width:64,bank:-.08},{x:520,y:18,z:-260,width:28,bank:.12},
  {x:650,y:18,z:-320,width:14,bank:.06},{x:760,y:18,z:-250,width:16,bank:0},
].map(point=>Object.freeze(point)));
const TRACK_DEFINITIONS=Object.freeze({
  "alpine-sprint":Object.freeze({route:ALPINE_ROUTE,checkpointPoints:[2,6,9,11],stageRanges:[[0,2],[2,6],[6,9],[9,11]],humps:{5:14},jumpSegment:5}),
  "summit-circuit":Object.freeze({route:SUMMIT_ROUTE,checkpointPoints:[3,6,10,13,16,18,20],stageRanges:[[0,3],[3,6],[6,10],[10,13],[13,16],[16,18],[18,20]],humps:{10:12},jumpSegment:10}),
  "harbor-run":Object.freeze({route:HARBOR_ROUTE,checkpointPoints:[3,6,9,12,15,19,22,25,27],stageRanges:[[0,3],[3,6],[6,9],[9,12],[12,15],[15,19],[19,22],[22,25],[25,27]],humps:{7:10},jumpSegment:7,gapSegment:7}),
  "skyline-gauntlet":Object.freeze({route:SKYLINE_ROUTE,checkpointPoints:[3,6,9,12,15,18,20,21],stageRanges:[[0,3],[3,6],[6,9],[9,12],[12,15],[15,18],[18,20],[20,21]],humps:{4:10,10:10,16:10},jumpSegment:4,jumpSegments:{4:205,10:190,16:125}}),
});
export const ACTIVE_TRACK_ID=requestedTrackId();
const tourEvent=events.find(e=>e.id===ACTIVE_TRACK_ID);
export const ACTIVE_TRACK_DEFINITION=tourEvent?.definition||TRACK_DEFINITIONS[ACTIVE_TRACK_ID]||TRACK_DEFINITIONS["alpine-sprint"];
const summit=ACTIVE_TRACK_ID==="summit-circuit";
const harbor=ACTIVE_TRACK_ID==="harbor-run",skyline=ACTIVE_TRACK_ID==="skyline-gauntlet",largeTrack=summit||harbor||skyline;
export const VENUE=Object.freeze(tourEvent?{centerX:0,centerZ:0,halfX:tourEvent.half,halfZ:tourEvent.depth,stands:[],basinRadius:Math.hypot(tourEvent.half,tourEvent.depth)}:summit?{centerX:45,centerZ:0,halfX:700,halfZ:450,stands:[{x:0,z:-418,rotation:0,length:130},{x:-508,z:30,rotation:Math.PI/2,length:108},{x:700,z:410,rotation:0,length:116}],basinRadius:680}:harbor?{centerX:15,centerZ:20,halfX:760,halfZ:500,stands:[{x:-500,z:-410,rotation:0,length:110},{x:610,z:170,rotation:-Math.PI/2,length:90}],basinRadius:720}:skyline?{centerX:80,centerZ:-120,halfX:1120,halfZ:650,stands:[{x:-730,z:-385,rotation:0,length:120},{x:-680,z:120,rotation:Math.PI/2,length:96},{x:620,z:-390,rotation:0,length:110}],basinRadius:1080}:{centerX:0,centerZ:-20,halfX:220,halfZ:220,stands:[{x:10,z:-188,rotation:0,length:105},{x:-177,z:35,rotation:Math.PI/2,length:78}],basinRadius:245});
export const TRACK_BOXES=Object.freeze([
  // The stadium floor is the only box surface. The authored road and its
  // Rapier collider are generated together by buildRoadMesh below.
  {x:VENUE.centerX,y:-.65,z:VENUE.centerZ,hx:VENUE.halfX,hy:1,hz:VENUE.halfZ,surface:"grass"},
]);
// The grass slab is the final physical support surface. Keep gameplay recovery
// slightly inside its vertical edges so a chassis cannot settle unsupported in
// the void while still appearing to be on the field.
export const PLAY_AREA=Object.freeze({minX:VENUE.centerX-VENUE.halfX+2,maxX:VENUE.centerX+VENUE.halfX-2,minZ:VENUE.centerZ-VENUE.halfZ+2,maxZ:VENUE.centerZ+VENUE.halfZ-2,grace:.35});
export function isInPlayArea({x,z}){return Number.isFinite(x)&&Number.isFinite(z)&&x>=PLAY_AREA.minX&&x<=PLAY_AREA.maxX&&z>=PLAY_AREA.minZ&&z<=PLAY_AREA.maxZ}
export function advanceOutsidePlayTime(previous,position,dt){return isInPlayArea(position)?0:Math.max(0,previous)+(Number.isFinite(dt)&&dt>0?dt:0)}
// Single authoritative centerline for world arrows and the minimap. Points are
// ordered in race direction; all guidance tangents are derived from this list.
export const ROUTE_PATH=ACTIVE_TRACK_DEFINITION.route;
export const START_EXTENSION_SAMPLES=10;
// The timed spawn sits just beyond the authored route origin.  Keep the
// start gantry behind it on the straight apron: placing both at the same
// cross-section made Summit's 40 m beam fill the chase camera and visually
// slice the first bend.
export const START_SPAWN_SAMPLE_INDEX=START_EXTENSION_SAMPLES+2;
export const START_GATE_SAMPLE_INDEX=Math.max(1,START_EXTENSION_SAMPLES-4);
export const ROAD_STEPS_PER_SEGMENT=largeTrack?100:88;
export const routePointSampleIndex=(routePoint,offset=0)=>START_EXTENSION_SAMPLES+routePoint*ROAD_STEPS_PER_SEGMENT+offset+(tourEvent?.definition.loops.filter(i=>i<routePoint).length??0)*(loopSteps-ROAD_STEPS_PER_SEGMENT);
const routeSampleIndex=routePointSampleIndex;
export const JUMP_ZONE=Object.freeze({approach:routeSampleIndex(ACTIVE_TRACK_DEFINITION.jumpSegment,8),takeoff:routeSampleIndex(ACTIVE_TRACK_DEFINITION.jumpSegment,36),landing:routeSampleIndex(ACTIVE_TRACK_DEFINITION.jumpSegment,68)});
// Summit's reservoir jump is an honest missing section of deck.  All visual,
// collision, lane and rail builders consume this same interval; there is no
// invisible bridge.  Alpine remains byte-for-byte continuous.
export const SURFACE_GAPS=Object.freeze(tourEvent?tourEvent.definition.jumps.map(segment=>({
  id:"span-"+segment,start:routeSampleIndex(segment,24),end:routeSampleIndex(segment,39),side:"both"
})):summit?[Object.freeze({id:"reservoir-jump",start:routeSampleIndex(10,27),end:routeSampleIndex(10,38),side:"both"})]:harbor?[Object.freeze({id:"harbor-channel-jump",start:routeSampleIndex(7,30),end:routeSampleIndex(7,45),side:"both"})]:skyline?[4,10,16].map((segment,index)=>Object.freeze({id:`skyline-jump-${index+1}`,start:routeSampleIndex(segment,32),end:routeSampleIndex(segment,index===2?41:45),side:"both"})):[]);
const gapBetween=(index)=>SURFACE_GAPS.some(gap=>index>gap.start&&index<=gap.end);
const gapSample=(index)=>SURFACE_GAPS.some(gap=>index>=gap.start&&index<=gap.end);
const distance3=(a,b)=>Math.hypot(b.x-a.x,(b.y||0)-(a.y||0),b.z-a.z);
function tangentAt(index,key){
  const point=ROUTE_PATH[index],before=ROUTE_PATH[Math.max(0,index-1)],after=ROUTE_PATH[Math.min(ROUTE_PATH.length-1,index+1)];
  if(index===0)return(after[key]||0)-(point[key]||0);if(index===ROUTE_PATH.length-1)return(point[key]||0)-(before[key]||0);
  const length=Math.min(distance3(before,point),distance3(point,after))*.95,dx=after.x-before.x,dy=(after.y||0)-(before.y||0),dz=after.z-before.z,norm=Math.hypot(dx,dy,dz)||1;
  return({x:dx,y:dy,z:dz}[key]/norm)*length;
}
function hermite(a,b,ma,mb,t){const t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*a+(t3-2*t2+t)*ma+(-2*t3+3*t2)*b+(t3-t2)*mb}
const smooth5=t=>t**3*(10+t*(-15+6*t));
// A long run-out avoids launching again from the back of the landing deck.
function tourRamp(t){
  if(t<=.06)return 0;
  if(t<.273)return 120*(t-.06)**2;
  return 120*.213**2*(1-smooth5(Math.max(0,(t-.48)/.52)));
}
function sampleControl(index,t){
  // The crest uses a C2-continuous bump. Zero first and second derivatives at
  // both joins keep the visual ribbon and suspension collider from acquiring
  // the sharp pitch kink produced by the earlier Gaussian profile.
  const a=ROUTE_PATH[index],b=ROUTE_PATH[index+1],humpScale=ACTIVE_TRACK_DEFINITION.humps[index]||0,jumpStrength=ACTIVE_TRACK_DEFINITION.jumpSegments?.[index]??(harbor?190:260),jumpProfile=t<=.08?0:t<=.27?jumpStrength*(t-.08)**2:t<=.38?jumpStrength*.19**2:t<=.62?jumpStrength*.19**2*(1-.18*smooth5((t-.38)/.24)):t<.8?jumpStrength*.19**2*.82*(1-smooth5((t-.62)/.18)):0,hump=tourEvent?.definition.jumps.includes(index)?tourRamp(t):(summit&&index===10)||(harbor&&index===7)||skyline&&index in ACTIVE_TRACK_DEFINITION.jumpSegments?jumpProfile:humpScale*Math.sin(Math.PI*t)**4;
  let bank=a.bank+(b.bank-a.bank)*t,wall=false;
  for(const start of tourEvent?.definition.walls??[]){
    const phase=index+t-start;
    if(phase<.12||phase>1.88)continue;
    wall=true;
    const mix=smooth5(Math.min(1,(phase-.12)/.55,(1.88-phase)/.55));
    bank+=mix*(Math.sign(ROUTE_PATH[start].bank)*(1+tourEvent.tier*.055)-bank);
  }
  return{wall,jump:tourEvent?.definition.jumps.includes(index),x:hermite(a.x,b.x,tangentAt(index,"x"),tangentAt(index+1,"x"),t),y:hermite(a.y,b.y,tangentAt(index,"y"),tangentAt(index+1,"y"),t)+hump+.55,z:hermite(a.z,b.z,tangentAt(index,"z"),tangentAt(index+1,"z"),t),width:a.width+(b.width-a.width)*t,bank}
}
function framedConnector(start){
  // Preserve the proven loop exit and the finish position/tangent, but replace
  // the old 600 m-wide-radius cruise with a continuous three-apex descent. A
  // single analytic ribbon avoids Catmull/Hermite anchor folds while the
  // endpoint envelope makes both joins C1-continuous.
  const finish={x:650,y:3,z:-120},finishForward=normalized({x:-20,y:-1.5,z:-50}),span=distance3(start,finish),startScale=span*.9,finishScale=span*.7,steps=Math.ceil(span*1.5/.5),baseAt=t=>({
    x:hermite(start.x,finish.x,start.tangent.x*startScale,finishForward.x*finishScale,t),
    y:start.y+(finish.y-start.y)*smooth5(t),
    z:hermite(start.z,finish.z,start.tangent.z*startScale,finishForward.z*finishScale,t),
  }),centerAt=t=>{const base=baseAt(t),epsilon=.001,before=baseAt(Math.max(0,t-epsilon)),after=baseAt(Math.min(1,t+epsilon)),forward=normalized({x:after.x-before.x,y:0,z:after.z-before.z}),lateral={x:-forward.z,z:forward.x},envelope=Math.sin(Math.PI*t)**4,offset=48*Math.sin(3*Math.PI*t)*envelope,crest=6.5*Math.sin(Math.PI*t)**2*(.72+.28*Math.cos(2*Math.PI*t));return{x:base.x+lateral.x*offset,y:base.y+crest,z:base.z+lateral.z*offset}},centers=[];
  for(let index=0;index<=steps;index++){const t=index/steps,center=centerAt(t),edgeMix=smooth5(Math.min(1,t/.13)),finishMix=smooth5(Math.max(0,(t-.72)/.28)),width=9.5+(17-9.5)*edgeMix+(40-17)*finishMix,bank=-.13*Math.sin(3*Math.PI*t)*Math.sin(Math.PI*t)**4;centers.push({...center,width,bank,stunt:"connector"})}
  for(let index=0;index<centers.length;index++){const sample=centers[index],before=centers[Math.max(0,index-1)],after=centers[Math.min(centers.length-1,index+1)],forward=normalized({x:after.x-before.x,y:after.y-before.y,z:after.z-before.z}),flatLateral=normalized({x:-forward.z,y:0,z:forward.x}),flatUp=normalized(cross(flatLateral,forward)),cos=Math.cos(sample.bank),sin=Math.sin(sample.bank),lateral={x:flatLateral.x*cos+flatUp.x*sin,y:flatLateral.y*cos+flatUp.y*sin,z:flatLateral.z*cos+flatUp.z*sin},up=normalized(cross(lateral,forward)),half=sample.width/2;sample.tangent=forward;sample.up=up;sample.left={x:sample.x+lateral.x*half,y:sample.y+lateral.y*half,z:sample.z+lateral.z*half};sample.right={x:sample.x-lateral.x*half,y:sample.y-lateral.y*half,z:sample.z-lateral.z*half};sample.heading=Math.atan2(forward.z,forward.x)}return centers
}
export function buildRoadMesh(stepsPerSegment=ROAD_STEPS_PER_SEGMENT){let samples=[],first=sampleControl(0,0),second=sampleControl(0,1/stepsPerSegment),dx=second.x-first.x,dz=second.z-first.z,length=Math.hypot(dx,dz)||1,fx=dx/length,fz=dz/length;for(let step=START_EXTENSION_SAMPLES;step>0;step--)samples.push({...first,x:first.x-fx*step*3,z:first.z-fz*step*3});for(let segment=0;segment<ROUTE_PATH.length-1;segment++)for(let step=0;step<stepsPerSegment;step++)samples.push(sampleControl(segment,step/stepsPerSegment));samples.push(sampleControl(ROUTE_PATH.length-2,1));for(let i=0;i<samples.length;i++){const before=samples[Math.max(0,i-1)],after=samples[Math.min(samples.length-1,i+1)],dx=after.x-before.x,dz=after.z-before.z,length=Math.hypot(dx,dz)||1,rx=-dz/length,rz=dx/length,half=samples[i].width/2,cos=Math.cos(samples[i].bank),sin=Math.sin(samples[i].bank);samples[i].heading=Math.atan2(dz,dx);samples[i].left={x:samples[i].x+rx*half*cos,y:samples[i].y+half*sin,z:samples[i].z+rz*half*cos};samples[i].right={x:samples[i].x-rx*half*cos,y:samples[i].y-half*sin,z:samples[i].z-rz*half*cos}}
  if(summit){const splice=routeSampleIndex(17),entry=samples[splice],before=samples[splice-1],after=samples[splice+1],forward=normalized({x:after.x-before.x,y:after.y-before.y,z:after.z-before.z}),lateral=normalized({x:entry.left.x-entry.right.x,y:entry.left.y-entry.right.y,z:entry.left.z-entry.right.z}),up=normalized(cross(lateral,forward)),loop=buildStuntLoop({height:28,width:9.5,entryWidth:entry.width,exitWidth:9.5,approach:220,exit:80,step:.5,separation:10,origin:entry,forward,up}),connector=framedConnector(loop.samples.at(-1));samples=[...samples.slice(0,splice+1),...loop.samples.slice(1).map(sample=>({...sample,right:{...sample.rightEdge},stunt:"loop"})),...connector.slice(1)];}
  for(const segment of tourEvent?.definition.loops??[]){
    const splice=routeSampleIndex(segment),entry=samples[splice],last=samples[splice+stepsPerSegment];
    const dx=last.x-entry.x,dz=last.z-entry.z;
    const angle=Math.atan2(dz,dx)-(tourEvent.short?0:Math.asin(loopShape.separation/Math.hypot(dx,dz)));
    const forward={x:Math.cos(angle),y:0,z:Math.sin(angle)};
    const loop=buildStuntLoop({...loopShape,entryWidth:entry.width,exitWidth:tourEvent.short?20:last.width,origin:entry,forward});
    samples.splice(splice+1,stepsPerSegment,...loop.samples.slice(1).map(p=>({...p,right:{...p.rightEdge},stunt:"loop"})));
  }
  if(skyline){const splice=routeSampleIndex(20),entry=samples[splice],before=samples[splice-1],after=samples[splice+1],forward=normalized({x:after.x-before.x,y:after.y-before.y,z:after.z-before.z}),lateral=normalized({x:entry.left.x-entry.right.x,y:entry.left.y-entry.right.y,z:entry.left.z-entry.right.z}),up=normalized(cross(lateral,forward)),loop=buildStuntLoop({height:28,width:10,entryWidth:entry.width,exitWidth:14,approach:220,exit:150,step:.5,separation:10,origin:entry,forward,up});samples=[...samples.slice(0,splice+1),...loop.samples.slice(1).map(sample=>({...sample,right:{...sample.rightEdge},stunt:"loop"}))];}
  // Keep the road top, underside, and edge-wall vertices separate. The old
  // shared vertices averaged normals across hard corners, making each curved
  // side quad reveal its diagonal as a sawtooth under chase-view lighting.
  const positions=[],indices=[],thickness=1.1;for(const sample of samples)positions.push(
    sample.left.x,sample.left.y,sample.left.z,sample.right.x,sample.right.y,sample.right.z,
    sample.left.x,sample.left.y-thickness,sample.left.z,sample.right.x,sample.right.y-thickness,sample.right.z,
    sample.left.x,sample.left.y,sample.left.z,sample.left.x,sample.left.y-thickness,sample.left.z,
    sample.right.x,sample.right.y,sample.right.z,sample.right.x,sample.right.y-thickness,sample.right.z,
  );for(let i=0;i<samples.length-1;i++){if(gapBetween(i+1))continue;const a=i*8,b=(i+1)*8;indices.push(
    a,b,a+1,b,b+1,a+1,
    a+2,a+3,b+2,b+2,a+3,b+3,
    a+4,a+5,b+4,b+4,a+5,b+5,
    a+6,b+6,a+7,b+6,b+7,a+7,
  )}return{positions,indices,samples}}
export const ROAD_SAMPLES=Object.freeze(buildRoadMesh().samples.map(Object.freeze));
function buildBranchSamples(){
  if(!summit)return[];
  const entryIndex=routeSampleIndex(13),mergeIndex=routeSampleIndex(16),entry=ROAD_SAMPLES[entryIndex],merge=ROAD_SAMPLES[mergeIndex],steps=180,samples=[],mainDirection=index=>normalized({x:ROAD_SAMPLES[index+1].x-ROAD_SAMPLES[index-1].x,y:ROAD_SAMPLES[index+1].y-ROAD_SAMPLES[index-1].y,z:ROAD_SAMPLES[index+1].z-ROAD_SAMPLES[index-1].z});
  const anchors=[entry,{x:-220,y:11,z:-158},{x:30,y:18.5,z:-58},merge],directions=[mainDirection(entryIndex),normalized({x:250,y:7.5,z:100}),normalized({x:360,y:17.5,z:138}),mainDirection(mergeIndex)],magnitudes=[54,94,92,76],segmentSteps=steps/(anchors.length-1),bankStartSlope=(ROAD_SAMPLES[entryIndex+1].bank-entry.bank)*steps,bankEndSlope=(merge.bank-ROAD_SAMPLES[mergeIndex-1].bank)*steps;
  for(let index=0;index<=steps;index++){
    const overall=index/steps,segment=Math.min(anchors.length-2,Math.floor(index/segmentSteps)),local=(index-segment*segmentSteps)/segmentSteps,a=anchors[segment],b=anchors[segment+1],ma=directions[segment],mb=directions[segment+1],scaleA=magnitudes[segment],scaleB=magnitudes[segment+1],edgeWidth=entry.width+(merge.width-entry.width)*overall,width=edgeWidth-(edgeWidth-18)*Math.sin(Math.PI*overall)**2,bank=hermite(entry.bank,merge.bank,bankStartSlope,bankEndSlope,overall),sample={x:hermite(a.x,b.x,ma.x*scaleA,mb.x*scaleB,local),y:hermite(a.y,b.y,ma.y*scaleA,mb.y*scaleB,local),z:hermite(a.z,b.z,ma.z*scaleA,mb.z*scaleB,local),width,bank,progress:overall};samples.push(sample);
  }
  for(let index=0;index<samples.length;index++){const before=samples[Math.max(0,index-1)],after=samples[Math.min(samples.length-1,index+1)],dx=after.x-before.x,dz=after.z-before.z,length=Math.hypot(dx,dz)||1,rx=-dz/length,rz=dx/length,half=samples[index].width/2,cos=Math.cos(samples[index].bank),sin=Math.sin(samples[index].bank);samples[index].heading=Math.atan2(dz,dx);samples[index].left={x:samples[index].x+rx*half*cos,y:samples[index].y+half*sin,z:samples[index].z+rz*half*cos};samples[index].right={x:samples[index].x-rx*half*cos,y:samples[index].y-half*sin,z:samples[index].z-rz*half*cos}}
  samples[0].left={...entry.left};samples[0].right={...entry.right};samples[0].heading=entry.heading;samples.at(-1).left={...merge.left};samples.at(-1).right={...merge.right};samples.at(-1).heading=merge.heading;return samples;
}
function roadMeshFromSamples(samples){const positions=[],indices=[],thickness=1.1;for(const sample of samples)positions.push(sample.left.x,sample.left.y,sample.left.z,sample.right.x,sample.right.y,sample.right.z,sample.left.x,sample.left.y-thickness,sample.left.z,sample.right.x,sample.right.y-thickness,sample.right.z,sample.left.x,sample.left.y,sample.left.z,sample.left.x,sample.left.y-thickness,sample.left.z,sample.right.x,sample.right.y,sample.right.z,sample.right.x,sample.right.y-thickness,sample.right.z);for(let index=0;index<samples.length-1;index++){const a=index*8,b=(index+1)*8;indices.push(a,b,a+1,b,b+1,a+1,a+2,a+3,b+2,b+2,a+3,b+3,a+4,a+5,b+4,b+4,a+5,b+5,a+6,b+6,a+7,b+6,b+7,a+7)}return{positions,indices,samples}}
const shortcutSamples=buildBranchSamples();
function branchSurfaceSamples(samples){if(!samples.length)return[];const separated=samples.map(sample=>{let distance=Infinity,width=0;for(const main of ROAD_SAMPLES){const candidate=Math.hypot(sample.x-main.x,sample.z-main.z);if(candidate<distance){distance=candidate;width=main.width}}return distance>=(sample.width+width)/2-.5}),start=separated.indexOf(true),end=separated.lastIndexOf(true);return start<0?[]:samples.slice(start,end+1)}
const shortcutSurface=branchSurfaceSamples(shortcutSamples);
function closestMainLeft(point){let best={distance:Infinity,index:0,point:ROAD_SAMPLES[0].left};for(let index=0;index<ROAD_SAMPLES.length;index++){const candidate=ROAD_SAMPLES[index].left,distance=distance3(point,candidate);if(distance<best.distance)best={distance,index,point:candidate}}return best}
const entryJoin=shortcutSurface.length?closestMainLeft(shortcutSurface[0].right):null,exitJoin=shortcutSurface.length?closestMainLeft(shortcutSurface.at(-1).right):null;
if(shortcutSurface.length){shortcutSurface[0]={...shortcutSurface[0],right:{...entryJoin.point}};shortcutSurface[shortcutSurface.length-1]={...shortcutSurface.at(-1),right:{...exitJoin.point}}}
export const BRANCH_ROADS=Object.freeze(shortcutSamples.length?[Object.freeze({id:"inside-line",name:"ATTACK LINE",samples:Object.freeze(shortcutSamples.map(Object.freeze)),surfaceSamples:Object.freeze(shortcutSurface),mesh:roadMeshFromSamples(shortcutSurface)})]:[]);
function junctionRibbon(mainStart,mainEnd,outerStart,outerEnd,crossSection,reverse=false){const positions=[],indices=[],direction=Math.sign(mainEnd-mainStart)||1,count=Math.abs(mainEnd-mainStart),point=vertex=>({x:positions[vertex*3],y:positions[vertex*3+1],z:positions[vertex*3+2]}),pushTriangle=(ia,ib,ic)=>{const a=point(ia),b=point(ib),c=point(ic),ab={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z},ac={x:c.x-a.x,y:c.y-a.y,z:c.z-a.z},normalY=ab.z*ac.x-ab.x*ac.z;if(normalY>=0)indices.push(ia,ib,ic);else indices.push(ia,ic,ib)};for(let step=0;step<=count;step++){const index=mainStart+step*direction,t=count?step/count:1,smooth=t*t*(3-2*t),inner=ROAD_SAMPLES[index].left,outer={x:outerStart.x+(outerEnd.x-outerStart.x)*smooth,y:outerStart.y+(outerEnd.y-outerStart.y)*smooth,z:outerStart.z+(outerEnd.z-outerStart.z)*smooth};positions.push(outer.x,outer.y+.01,outer.z,inner.x,inner.y+.01,inner.z);if(step){const a=(step-1)*2,b=step*2,width=pair=>distance3(point(pair*2),point(pair*2+1)),previousWidth=width(step-1),currentWidth=width(step);if(previousWidth<.001)pushTriangle(a,b,b+1);else if(currentWidth<.001)pushTriangle(a,b,a+1);else{pushTriangle(a,b,a+1);pushTriangle(b,b+1,a+1)}}}const renderPositions=positions.map((value,index)=>index%3===1?value+.05:value);return Object.freeze({positions:Object.freeze(positions),renderPositions:Object.freeze(renderPositions),indices:Object.freeze(indices),apex:reverse?outerEnd:outerStart,crossSection,mainStart,mainEnd})}
export const BRANCH_JUNCTIONS=Object.freeze(shortcutSurface.length?[
  junctionRibbon(routeSampleIndex(13),entryJoin.index,ROAD_SAMPLES[routeSampleIndex(13)].left,shortcutSurface[0].left,shortcutSurface[0]),
  junctionRibbon(exitJoin.index,routeSampleIndex(16),shortcutSurface.at(-1).left,ROAD_SAMPLES[routeSampleIndex(16)].left,shortcutSurface.at(-1),true),
]:[]);
export const ROAD_PATHS=Object.freeze([ROAD_SAMPLES,...BRANCH_ROADS.map(branch=>branch.samples)]);
const ROAD_SURFACES=Object.freeze([ROAD_SAMPLES,...BRANCH_ROADS.map(branch=>branch.surfaceSamples)]);
export const SPLIT_LAYOUT=Object.freeze(shortcutSamples.length?{entrySample:routeSampleIndex(13),mergeSample:routeSampleIndex(16),gapSide:"left",gapRadius:45,branchId:"inside-line"}:null);
const obstacleAt=(samples,sampleIndex,offset,id,branchId=null,profile="column")=>{const sample=samples[sampleIndex],frame=sampleFrame(samples,sampleIndex),isIsland=profile==="island",height=isIsland?.8:5.2,radius=isIsland?.85:.9;return Object.freeze({id,branchId,profile,sampleIndex,x:sample.x+frame.lateral.x*offset,y:sample.y+frame.up.y*height/2,z:sample.z+frame.lateral.z*offset,radius,height,rotation:basisQuaternion(frame.forward,frame.up,frame.lateral)})};
export const INTENTIONAL_OBSTACLES=Object.freeze(shortcutSamples.length?[
  obstacleAt(ROAD_SAMPLES,routeSampleIndex(2,18),-3.1,"paddock-island-1",null,"island"),
  obstacleAt(ROAD_SAMPLES,routeSampleIndex(2,54),3.1,"paddock-island-2",null,"island"),
  ...[78,98,118].map((sampleIndex,index)=>obstacleAt(shortcutSamples,sampleIndex,(index%2?1:-1)*3.8,`inside-column-${index+1}`,"inside-line")),
]:[]);
// Suspension rays and chassis contacts use only the authored driving surface.
// The rendered mesh keeps its underside and edge walls for visual thickness,
// but those vertical triangles are not ground and must not catch a tire ray at
// the shoulder of a banked curve.
export function buildRoadColliderMesh(samples=ROAD_SAMPLES,lateralSegments=samples.some(sample=>sample.phase==="loop")?4:1){const positions=[],indices=[],stride=lateralSegments+1,isMain=samples===ROAD_SAMPLES;for(let i=0;i<samples.length;i++){const sample=samples[i];for(let lateral=0;lateral<=lateralSegments;lateral++){const t=lateral/lateralSegments;positions.push(sample.left.x+(sample.right.x-sample.left.x)*t,sample.left.y+(sample.right.y-sample.left.y)*t,sample.left.z+(sample.right.z-sample.left.z)*t)}if(i&&!(isMain&&gapBetween(i)))for(let lateral=0;lateral<lateralSegments;lateral++){const a=(i-1)*stride+lateral,b=i*stride+lateral;indices.push(a,b,a+1,b,b+1,a+1)}}return{positions,indices,samples}}
function sampleFrame(samples,index){const sample=samples[index],before=samples[Math.max(0,index-1)],after=samples[Math.min(samples.length-1,index+1)],forward=normalized({x:after.x-before.x,y:after.y-before.y,z:after.z-before.z}),lateral=normalized({x:sample.left.x-sample.right.x,y:sample.left.y-sample.right.y,z:sample.left.z-sample.right.z});return{forward,lateral,up:normalized(cross(lateral,forward))}}
export function buildLaneRibbon(samples=ROAD_SAMPLES,halfWidth=.11,lift=.12){const positions=[],indices=[],isMain=samples===ROAD_SAMPLES;for(let i=0;i<samples.length;i++){const sample=samples[i],{lateral,up}=sampleFrame(samples,i);for(const side of[-1,1])positions.push(sample.x+up.x*lift+lateral.x*halfWidth*side,sample.y+up.y*lift+lateral.y*halfWidth*side,sample.z+up.z*lift+lateral.z*halfWidth*side);if(i&&!(isMain&&gapBetween(i))){const a=(i-1)*2,b=i*2;indices.push(a,b,a+1,b,b+1,a+1)}}return{positions,indices}}
export const RAIL_PROFILE=Object.freeze({height:1.05});
// Open bends retain the driveable asphalt. Only the guardrails disappear.
export const OPEN_BENDS = (tourEvent?.definition.exposed ?? []).map(k => ({
  start: routeSampleIndex(k - 1, 65), end: routeSampleIndex(k + 1, 48), side: "both"
}));
export const STUNT_RAIL_GAPS=OPEN_BENDS.length ? [...SURFACE_GAPS, ...OPEN_BENDS] : SURFACE_GAPS;
export function buildRailColliderMesh(samples=ROAD_SAMPLES,height=RAIL_PROFILE.height,gaps=[]){const positions=[],indices=[];for(const side of["left","right"]){const offset=positions.length/3;for(let i=0;i<samples.length;i++){const edge=samples[i][side],{up}=sampleFrame(samples,i);positions.push(edge.x+up.x*.02,edge.y+up.y*.02,edge.z+up.z*.02,edge.x+up.x*height,edge.y+up.y*height,edge.z+up.z*height);if(i&&!gaps.some(gap=>(gap.side===side||gap.side==="both")&&i>=gap.start&&i<=gap.end)){const a=offset+(i-1)*2,b=offset+i*2;if(side==="left")indices.push(a,a+1,b,b,a+1,b+1);else indices.push(a,b,a+1,b,b+1,a+1)}}}return{positions,indices}}
function undersideHeightAt(samples,index,point){let nearest=samples[index],best=Infinity;for(let i=Math.max(0,index-8);i<=Math.min(samples.length-1,index+8);i++){const sample=samples[i],distance=(point.x-sample.x)**2+(point.z-sample.z)**2;if(distance<best){best=distance;nearest=sample}}const dx=nearest.left.x-nearest.right.x,dz=nearest.left.z-nearest.right.z,length2=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((point.x-nearest.right.x)*dx+(point.z-nearest.right.z)*dz)/length2));return nearest.right.y+(nearest.left.y-nearest.right.y)*t-1.1}
export function buildSupportSpecs(samples=ROAD_SAMPLES,terrainTop=.35){const specs=[],start=Math.round(18*ROAD_STEPS_PER_SEGMENT/22),stride=Math.round(24*ROAD_STEPS_PER_SEGMENT/22),capHeight=.55,halfForward=2.5,halfLateral=1.1,clearance=.18;for(let index=start;index<samples.length-start/2;index+=stride){const sample=samples[index];if(sample.y<3.2||sample.stunt==="loop"||sample.wall)continue;
if(tourEvent && samples.some(other=>sample.y-other.y>12 && Math.hypot(sample.x-other.x,sample.z-other.z)<(sample.width+other.width)/2+6))continue;const frame=sampleFrame(samples,index),rotation=basisQuaternion(frame.forward,frame.up,frame.lateral);for(const side of["left","right"]){const edge=sample[side],localCorners=Array.from({length:8},(_,corner)=>({forward:(corner&1?1:-1)*halfForward,up:(corner&2?1:-1)*capHeight/2,lateral:(corner&4?1:-1)*halfLateral}));let capY=edge.y-1.1-clearance-capHeight/2;const cornersAt=y=>localCorners.map(corner=>({x:edge.x+frame.forward.x*corner.forward+frame.up.x*corner.up+frame.lateral.x*corner.lateral,y:y+frame.forward.y*corner.forward+frame.up.y*corner.up+frame.lateral.y*corner.lateral,z:edge.z+frame.forward.z*corner.forward+frame.up.z*corner.up+frame.lateral.z*corner.lateral}));let capCorners=cornersAt(capY),excess=Math.max(...capCorners.map(corner=>corner.y-(undersideHeightAt(samples,index,corner)-clearance)));if(excess>0)capY-=excess;capCorners=cornersAt(capY);const cornerClearances=capCorners.map(corner=>undersideHeightAt(samples,index,corner)-corner.y),roadBottom=Math.min(...capCorners.map(corner=>undersideHeightAt(samples,index,corner))),capTop=Math.max(...capCorners.map(corner=>corner.y)),pierTop=capY-capHeight/2,height=Math.max(.35,pierTop-terrainTop);specs.push({index,side,x:edge.x,z:edge.z,heading:sample.heading,rotation,roadBottom,capTop,capHeight,capY,capCorners,cornerClearances,pierHeight:height,pierY:terrainTop+height/2})}}return specs}
export function nearestRoadSample({x,y,z}){let result=ROAD_SAMPLES[0],best=Infinity;for(const samples of ROAD_SURFACES)for(const sample of samples){const distance=(x-sample.x)**2+(z-sample.z)**2+(Number.isFinite(y)?(y-sample.y)**2:0);if(distance<best){best=distance;result=sample}}return result}
function normalized(vector){const length=Math.hypot(vector.x,vector.y,vector.z)||1;return{x:vector.x/length,y:vector.y/length,z:vector.z/length}}
function cross(a,b){return{x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x}}
function basisQuaternion(forward,up,lateral){
  const m00=forward.x,m01=up.x,m02=lateral.x,m10=forward.y,m11=up.y,m12=lateral.y,m20=forward.z,m21=up.z,m22=lateral.z,trace=m00+m11+m22;let x,y,z,w;
  if(trace>0){const s=Math.sqrt(trace+1)*2;w=.25*s;x=(m21-m12)/s;y=(m02-m20)/s;z=(m10-m01)/s}else if(m00>m11&&m00>m22){const s=Math.sqrt(1+m00-m11-m22)*2;w=(m21-m12)/s;x=.25*s;y=(m01+m10)/s;z=(m02+m20)/s}else if(m11>m22){const s=Math.sqrt(1+m11-m00-m22)*2;w=(m02-m20)/s;x=(m01+m10)/s;y=.25*s;z=(m12+m21)/s}else{const s=Math.sqrt(1+m22-m00-m11)*2;w=(m10-m01)/s;x=(m02+m20)/s;y=(m12+m21)/s;z=.25*s}return{x,y,z,w}
}
export function roadPoseNear(position,lift=1.7){
  const sample=nearestRoadSample(position),samples=ROAD_SURFACES.find(path=>path.includes(sample))||ROAD_SAMPLES,index=samples.indexOf(sample),before=samples[Math.max(0,index-1)],after=samples[Math.min(samples.length-1,index+1)],forward=normalized({x:after.x-before.x,y:after.y-before.y,z:after.z-before.z}),lateral=normalized({x:sample.left.x-sample.right.x,y:sample.left.y-sample.right.y,z:sample.left.z-sample.right.z}),up=normalized(cross(lateral,forward)),orthogonalLateral=normalized(cross(forward,up));
  return{x:sample.x+up.x*lift,y:sample.y+up.y*lift,z:sample.z+up.z*lift,rotation:basisQuaternion(forward,up,orthogonalLateral)}
}
// Each checkpoint may only navigate along its own ordered route stage. This
// prevents a nearby later straight (especially the finish) from becoming a
// tempting but invalid cross-grass shortcut.
// Four meaningful sectors replace the inherited square-track doorway cadence:
// opening sweeper, crest/landing, elevated return, and the finish descent.
export const ROUTE_STAGE_RANGES=Object.freeze(ACTIVE_TRACK_DEFINITION.stageRanges.map(range=>Object.freeze([...range])));
const routeStageSampleIndex=point=>(summit||skyline||tourEvent?.definition.loop)&&point===ROUTE_PATH.length-1?ROAD_SAMPLES.length-1:Math.min(ROAD_SAMPLES.length-1,routeSampleIndex(point));
export function routeStage(checkpoint){const range=ROUTE_STAGE_RANGES[Math.max(0,Math.min(checkpoint,ROUTE_STAGE_RANGES.length-1))],start=CHECKPOINTS[checkpoint-1]?.ring ? CHECKPOINTS[checkpoint-1].sampleIndex : routeStageSampleIndex(range[0]),end=CHECKPOINTS[checkpoint]?.ring ? CHECKPOINTS[checkpoint].sampleIndex : routeStageSampleIndex(range[1]),points=ROAD_SAMPLES.slice(start,end+1).map(({x,y,z,phase},offset)=>({x,y,z,phase,sampleIndex:start+offset})),gate=CHECKPOINTS[Math.max(0,Math.min(checkpoint,CHECKPOINTS.length-1))];return points.concat(gate?{x:gate.x,y:gate.y,z:gate.z,sampleIndex:gate.sampleIndex}:[])}
const stageGeometryCache=new Map();
function stageGeometry(checkpoint){if(stageGeometryCache.has(checkpoint))return stageGeometryCache.get(checkpoint);const points=routeStage(checkpoint),segments=[];let total=0;for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1],dx=b.x-a.x,dy=(b.y||0)-(a.y||0),dz=b.z-a.z,length=Math.hypot(dx,dy,dz);if(length<.001)continue;segments.push({a,b,dx,dy,dz,length,start:total});total+=length}const geometry={segments,total};stageGeometryCache.set(checkpoint,geometry);return geometry}
function pointAt(geometry,along){const wanted=Math.max(0,Math.min(geometry.total,along));for(const segment of geometry.segments)if(wanted<=segment.start+segment.length){const t=(wanted-segment.start)/segment.length;return{x:segment.a.x+segment.dx*t,y:(segment.a.y||0)+segment.dy*t,z:segment.a.z+segment.dz*t}}const last=geometry.segments.at(-1)?.b||{x:0,y:0,z:0};return{x:last.x,y:last.y||0,z:last.z}}
function projectedProgress(geometry,position,minimumProgress=0){const floor=Math.max(0,minimumProgress-5);let best={distance:Infinity,along:Math.max(0,minimumProgress)};for(const segment of geometry.segments){const t=Math.max(0,Math.min(1,((position.x-segment.a.x)*segment.dx+((position.y||0)-(segment.a.y||0))*segment.dy+(position.z-segment.a.z)*segment.dz)/(segment.length*segment.length))),along=segment.start+segment.length*t;if(along<floor)continue;const distance=(position.x-segment.a.x-t*segment.dx)**2+((position.y||0)-(segment.a.y||0)-t*segment.dy)**2+(position.z-segment.a.z-t*segment.dz)**2;if(distance<best.distance)best={distance,along}}return Math.max(minimumProgress,best.along)}
export function routeTarget(checkpoint,position,lookahead=28,minimumProgress=0){
  const geometry=stageGeometry(checkpoint);
  // Progress is monotonic within the checkpoint stage. The small projection
  // floor tolerates corner cutting while hysteresis prevents a passed helper
  // point from ever commanding a U-turn.
  const progress=projectedProgress(geometry,position,minimumProgress),distances=[lookahead*.45,lookahead,lookahead*1.55],breadcrumbs=distances.map(distance=>pointAt(geometry,progress+distance)),target=breadcrumbs[1];return{...target,stage:checkpoint,progress,total:geometry.total,breadcrumbs}
}
function wrappedAngle(value){return Math.atan2(Math.sin(value),Math.cos(value))}
function routeHeadingAt(geometry,along){const before=pointAt(geometry,along-5),after=pointAt(geometry,along+5);return Math.atan2(after.z-before.z,after.x-before.x)}
function featureProgress(geometry,predicate){for(const segment of geometry.segments)if(predicate(segment.a,segment.b))return segment.start;return Infinity}
export function routePreview(checkpoint,position,minimumProgress=0,vehicleHeading=null){
  const geometry=stageGeometry(checkpoint),progress=projectedProgress(geometry,position,minimumProgress),remaining=Math.max(0,geometry.total-progress),next=CHECKPOINTS[Math.max(0,Math.min(checkpoint,CHECKPOINTS.length-1))];
  if(next?.ring && remaining<=185) return {
    kind:"jump", label:next.finish ? "RING FINISH" : "AIM FOR RING",
    distance:Math.round(remaining/5)*5, progress
  };
  if (!geometry.features) {
  const loop=featureProgress(geometry,(a,b)=>a.phase==="loop"||b.phase==="loop"),loopExit=featureProgress(geometry,(a,b)=>a.phase==="loop"&&b.phase!=="loop"),jump=Math.min(...SURFACE_GAPS.map(gap=>featureProgress(geometry,(a,b)=>Number.isInteger(a.sampleIndex)&&Number.isInteger(b.sampleIndex)&&a.sampleIndex<=gap.start&&b.sampleIndex>=gap.start)));
  const ledge=featureProgress(geometry,(a,b)=>OPEN_BENDS.some(zone=>a.sampleIndex===zone.start));
    geometry.features={loop,loopExit,jump,ledge};
  }
  const {loop,loopExit,jump,ledge}=geometry.features;
  const hazards=[{kind:"ledge",label:"NO RAILS",along:ledge,limit:180,minimum:0},{kind:"jump",label:"JUMP AHEAD",along:jump,limit:150,minimum:8},{kind:"loop",label:"LOOP AHEAD",along:loop,limit:180,minimum:0}].map(feature=>({...feature,distance:feature.along-progress})).filter(feature=>feature.distance>=feature.minimum&&feature.distance<=feature.limit).sort((a,b)=>a.distance-b.distance);
  if(hazards.length){const feature=hazards[0];return{kind:feature.kind,label:feature.label,distance:Math.round(feature.distance/5)*5,progress}}
  if(next?.finish&&remaining<=110)return{kind:"finish",label:"FINISH AHEAD",distance:Math.round(remaining/5)*5,progress};
  const insideLoop=Number.isFinite(loop)&&progress>=loop&&progress<=(Number.isFinite(loopExit)?loopExit:geometry.total);if(insideLoop)return null;
  if(Number.isFinite(vehicleHeading)&&Math.abs(wrappedAngle(vehicleHeading-routeHeadingAt(geometry,progress)))>1.15)return null;
  // Quantizing only the bend-analysis origin prevents tiny projection changes
  // from alternating labels at adjacent compound-curve samples.
  const turnProgress=Math.floor(progress/10)*10;
  for(let ahead=15;ahead<=Math.min(135,remaining-8);ahead+=5){const at=turnProgress+ahead,delta=wrappedAngle(routeHeadingAt(geometry,at+28)-routeHeadingAt(geometry,at-8)),magnitude=Math.abs(delta);if(magnitude<.28)continue;const direction=delta<0?"LEFT":"RIGHT",severity=magnitude>=.9?"HAIRPIN":magnitude>=.5?"SHARP":"BEND";return{kind:"turn",label:severity==="BEND"?`${direction} BEND`:`${severity} ${direction}`,direction:direction.toLowerCase(),severity:severity.toLowerCase(),distance:Math.round(Math.max(0,at-progress)/5)*5,progress}}
  return null;
}
export function routeGuides(spacing=32){const guides=[];let carry=spacing*.5;for(let i=1;i<ROAD_SAMPLES.length;i++){const a=ROAD_SAMPLES[i-1],b=ROAD_SAMPLES[i],dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=Math.hypot(dx,dy,dz);while(carry<=length){const t=carry/length;guides.push({x:a.x+dx*t,y:a.y+dy*t,z:a.z+dz*t,heading:Math.atan2(dz,dx),segment:i-1});carry+=spacing}carry-=length}return guides}
function checkpointAt(routePoint,finish=false){
  const sampleIndex=finish?ROAD_SAMPLES.length-1:Math.min(ROAD_SAMPLES.length-1,routeSampleIndex(routePoint)),sample=ROAD_SAMPLES[sampleIndex],{forward,lateral,up}=sampleFrame(ROAD_SAMPLES,sampleIndex);
  return Object.freeze({x:sample.x,y:sample.y,z:sample.z,width:sample.width,sampleIndex,forward,lateral,up,rotation:basisQuaternion(forward,up,lateral),finish});
}
// The physical braking deck always extends beyond the last jump.
export const RUNOFF_ANCHOR = checkpointAt(ROUTE_PATH.length-1, true);
export const CHECKPOINTS=Object.freeze(ACTIVE_TRACK_DEFINITION.checkpointPoints.map((point,index)=>{
  const finish = index === ACTIVE_TRACK_DEFINITION.checkpointPoints.length-1;
  const ring = tourEvent?.definition.rings.find(r => r.gate === index);
  if (!ring) return checkpointAt(point,finish);
  const gap = SURFACE_GAPS[tourEvent.definition.jumps.indexOf(ring.leg)];
  const first = gap.start-23, deck = ROAD_SAMPLES.slice(first, gap.end+45);
  const arc = flightArc(deck, gap.start-7-first, gap.end+16-first);
  const i = Math.round((gap.start+gap.end)/2)-first;
  const path = deck.map((p,j)=>({...p,y:arc[j]}));
  const {forward,lateral,up}=sampleFrame(path,i);
  const p=path[i];
  return Object.freeze({x:p.x,y:p.y+.79,z:p.z,width:ring.radius*2,ring,finish,
    forward,lateral,up,rotation:basisQuaternion(forward,up,lateral),sampleIndex:first+i,
    landing:ROAD_SAMPLES[routeSampleIndex(ring.leg+1)]});
}));
export const RECOVERY_SPOTS=Object.freeze([roadPoseNear(ROUTE_PATH[0]),...CHECKPOINTS.slice(0,-1).map(checkpoint=>roadPoseNear(checkpoint.landing ?? checkpoint))].map(Object.freeze));
export function recoverySpotForCheckpoint(checkpoint){return RECOVERY_SPOTS[Math.min(Math.max(0,checkpoint),RECOVERY_SPOTS.length-1)]}
export function recoveryForward(rotation){return{x:1-2*(rotation.y*rotation.y+rotation.z*rotation.z),z:2*(rotation.x*rotation.z-rotation.w*rotation.y)}}
// A tyre can only be supported within .58 of a road width. Include the
// entire neighbourhood so stacked decks and gap indices resolve as before.
const roadCells = new Map(), cellSize = Math.ceil(ROAD_SURFACES.reduce((max,path) =>
  path.reduce((m,p)=>Math.max(m,p.width*.58),max),1));
for (const path of ROAD_SURFACES) path.forEach((p,i)=>{
  const key = Math.floor(p.x/cellSize)*10000 + Math.floor(p.z/cellSize);
  if (!roadCells.has(key)) roadCells.set(key,[]);
  roadCells.get(key).push({p, gap:path===ROAD_SAMPLES && gapSample(i)});
});
export function isOnRoad({x,y,z}){
  const key = Math.floor(x/cellSize)*10000 + Math.floor(z/cellSize);
  let nearest, best=Infinity;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
    const bucket=roadCells.get(key+dx*10000+dz);
    if (!bucket) continue;
    for(const entry of bucket){
      const p=entry.p, d=(p.x-x)**2+(p.z-z)**2+(Number.isFinite(y)?(p.y-y)**2:0);
      if(d<best){nearest=entry;best=d}
    }
  }
  return !!nearest && !nearest.gap && best<=(nearest.p.width*.58)**2;
}
export function isUnderRoad({x,y,z},clearance=2.6){if(!Number.isFinite(y))return false;const sample=nearestRoadSample({x,y,z});return Math.hypot(x-sample.x,z-sample.z)<=sample.width*.62&&y<sample.y-clearance}
export function advanceUnderRoadTime(previous,position,dt){return isUnderRoad(position)?Math.max(0,previous)+(Number.isFinite(dt)&&dt>0?dt:0):0}
// Score the swept axle centre at the plane. This also works at replay rates.
export function ringCrossing(zone, before, after) {
  const dot = (p,v) => (p.x-zone.x)*v.x+(p.y-zone.y)*v.y+(p.z-zone.z)*v.z;
  const end = dot(after,zone.forward), start = before ? dot(before,zone.forward) : end;
  if (before ? !(start < 0 && end >= 0) : Math.abs(end)>6) return null;
  const t = before ? -start/(end-start) : 1;
  const at = axis => (1-t)*dot(before ?? after,axis)+t*dot(after,axis);
  const distance = Math.hypot(at(zone.lateral),at(zone.up));
  if (distance > zone.width*2) return null;
  return distance <= zone.ring.radius ? "pass" : "miss";
}
export function checkpointAdvance(current,position,before){const zone=CHECKPOINTS[current];if(!zone)return current;
if(zone.ring)return current+Number(ringCrossing(zone,before,position)==="pass");
const dx=position.x-zone.x,dy=(position.y??zone.y+1.5)-(zone.y+1.5),dz=position.z-zone.z,longitudinal=dx*zone.forward.x+dy*zone.forward.y+dz*zone.forward.z,lateral=dx*zone.lateral.x+dy*zone.lateral.y+dz*zone.lateral.z,vertical=dx*zone.up.x+dy*zone.up.y+dz*zone.up.z;return Math.abs(longitudinal)<=6&&Math.abs(lateral)<=zone.width/2+1&&Math.abs(vertical)<=5.5?current+1:current}
