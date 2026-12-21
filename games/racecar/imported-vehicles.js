import * as THREE from '../vendor/three/three.module.min.js';
import { mergeGeometries } from '../vendor/three/addons/utils/BufferGeometryUtils.js';
import { VehicleFactory } from './vehicle.js?v=43';
import { CARS } from './garage.js?v=39';
import { FINISHES, isPaintSlot } from './finishes.js?v=39';
import {buildHover} from './hover-models.js?v=39';

// Project in model coordinates so separate paint panels register across seams.
// Top and side artwork occupy separate halves of one atlas.
function liveryMap(style,color){
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d');
 ctx.fillStyle='#'+color.getHexString();ctx.fillRect(0,0,512,512);
 const scheme=[null,['#fff6df','#152535'],['#ff4e30','#ffb536'],['#151a22','#ffcf43']][style.livery];
 if(scheme){
   for(const i of [0,1]){
     ctx.fillStyle=scheme[i];
     ctx.fillRect(97+i*34,0,28,512);
     ctx.fillRect(256,366+i*12,256,10);
   }
 }
 if(style.number){
   for(const [x,y,r] of [[128,266,45],[384,329,32]]){
     ctx.fillStyle='#fffaeb';ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill();
     ctx.fillStyle='#171c28';ctx.font='italic 950 '+Math.round(r*1.12)+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.fillText(style.number,x,y,r*1.65);
   }
 }
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;return map;
}
export class ImportedVehicles extends VehicleFactory {
  constructor() { super(); this.models=new Map(); }
  async load() {
    // Studio strip lights on clear coat and glazing, shared by the entire garage.
    let env=null;
    if(typeof document!=='undefined'){
    const studio=document.createElement('canvas');studio.width=512;studio.height=256;
    const ctx=studio.getContext('2d'),sky=ctx.createLinearGradient(0,0,0,256);
    for(const [t,c] of [[0,'#839bba'],[.46,'#b4d6ed'],[.51,'#1c2534'],[1,'#526372']])sky.addColorStop(t,c);
    ctx.fillStyle=sky;ctx.fillRect(0,0,512,256);ctx.fillStyle='#fff';
    for(let i=0;i<512;i+=128)ctx.fillRect(i,52,88,15);
    env=new THREE.CanvasTexture(studio);env.mapping=THREE.EquirectangularReflectionMapping;env.colorSpace=THREE.SRGBColorSpace;
    }
    // Hub, forged lip and spokes share one geometry and one draw per wheel.
    const rimParts=[new THREE.TorusGeometry(.53,.055,6,32).rotateY(Math.PI/2),
      new THREE.CylinderGeometry(.17,.17,.075,16).rotateZ(Math.PI/2)];
    for(let i=0;i<6;i++)rimParts.push(new THREE.BoxGeometry(.05,.39,.08).translate(0,.34,0).rotateX(i*Math.PI/3));
    this.alloy=mergeGeometries(rimParts);
    rimParts.forEach(g=>g.dispose());
    await Promise.all(CARS.map(async car=>{
      if(car.procedural)return;
      const response=await fetch(new URL(`./assets/${car.source||'quaternius-cars'}/${car.model}.json`,import.meta.url));
      if(!response.ok) throw new Error('Car model unavailable');
      const data=await response.json();
      const paint = new THREE.MeshPhysicalMaterial({
        color:FINISHES[car.id].color,metalness:0.25,roughness:0.27,
        envMap:env,envMapIntensity:.7,clearcoat:1,clearcoatRoughness:0.16,
      });
      const accent = paint.clone(); accent.color.multiplyScalar(0.48);
      this.models.set(car.id,data.parts.map(part=>{
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(part.positions,3));
        geometry.setAttribute('normal',new THREE.Float32BufferAttribute(part.normals,3));
        geometry.computeBoundingBox();
        if(isPaintSlot(part.material)){
          const {position:p,normal:n}=geometry.attributes,uv=[];
          for(let j=0;j<p.count;j++){
            const x=p.getX(j),z=p.getZ(j),y=p.getY(j);
            if(Math.abs(n.getX(j))>.66)uv.push(.75+Math.sign(x)*z*.092,y*.46);
            else uv.push(.25+x*.21,.5-z*.21);
          }
          geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        }
        const color=new THREE.Color().setRGB(...data.materials[part.material].color,THREE.SRGBColorSpace);
        const material=isPaintSlot(part.material)
          ? (part.material==='DarkOrange'?accent:paint)
          : this.mat(color.getHex(),/window/i.test(part.material)?0.45:0.2,/window/i.test(part.material)?0.2:0.42);
        if(/window|glass/i.test(part.material)){material.envMap=env;material.envMapIntensity=.75;}
        return {part:part.part,materialName:part.material,geometry,material};
      }));
    }));
  }
  create(color,type,paint,style={}) {
    if(CARS.find(c=>c.id===type)?.procedural){
      const root=super.create(color,'coupe'),v=root.userData.vehicle;
      v.body.traverse(o=>{if(o.userData.ownedGeometry)o.geometry.dispose();});v.body.clear();
      for(const w of v.wheels){w.pivot.traverse(o=>{if(o.userData.ownedGeometry)o.geometry.dispose();});root.remove(w.pivot);}v.wheels=[];
      buildHover(v,type,paint);
      if((style.number||style.livery)&&typeof document!=='undefined'){
        const badge=new THREE.Mesh(new THREE.CircleGeometry(.31,32),new THREE.MeshBasicMaterial({map:liveryMap(style,new THREE.Color(paint||FINISHES[type].color))}));
        badge.material.map.repeat.set(.34,.34);badge.material.map.offset.set(.08,.31);
        badge.rotation.x=-Math.PI/2;badge.position.set(type==='ufo'?0:.94,type==='ufo'?.66:.717,type==='ufo'?1.15:-.24);
        if(type==='ufo')badge.rotation.x+=.16;
        badge.userData.ownedGeometry=badge.userData.customPaint=badge.userData.atlas=true;v.body.add(badge);
      }return root;
    }
    const parts=this.models.get(type);
    const root=super.create(color,parts?'coupe':type);
    if(!parts) return root;
    const v=root.userData.vehicle;
    for(const group of [v.body,...v.wheels.map(w=>w.spin)]) {
      group.traverse(o=>{if(o.userData.ownedGeometry)o.geometry.dispose();});
      group.clear();
    }
    for(const w of v.wheels) root.remove(w.pivot);
    v.wheels=[];
    // These four shells share the same 4.3 m wheel-to-bumper envelope.
    if(['metro','touring','sport','apex'].includes(type)){
      const trim=new THREE.Group(),dark=this.mat(0x171b20,.3,.42),polished=this.mat(0xd9dce2,.5,.27);
      const part=(mat,x,y,z,w,h,d)=>this.boxAt(trim,[w,h,d],[x,y,z],mat);
      const height={metro:.78,touring:.89,sport:.83,apex:.91}[type];
      const wing=type==='sport'||type==='apex';
      part(dark,0,.23,2.035,1.45,.13,.17);
      for(let i=-2;i<=2;i++)part(dark,i*.16,.19,2.07,.025,.12,.17);
      for(const side of [-1,1]){
        part(dark,side*.96,height+.06,-.46,.23,.05,.08);
        part(dark,side*1.065,height+.1,-.46,.18,.13,.16);
        part(polished,side*1.065,height+.1,-.376,.145,.087,.012);
        part(v.headlights,side*.63,.52,-2.04,.29,.046,.06);
        part(dark,side*.4,height+.06,.29,.39,.42,.21);
        part(dark,side*.4,height+.31,.29,.22,.16,.16);
        part(polished,side*.54,.245,2.14,.21,.094,.076);
        part(dark,side*.54,.245,2.18,.175,.065,.02);
        part(dark,side*.45,height-.09,1.88,.05,wing?.52:.23,.1);
      }
      part(dark,0,height+(wing?.18:.03),1.92,wing?1.68:1.44,.044,.18);
      part(v.brakes,0,height+.008,2.015,.41,.031,.025);
      this.batch(trim);v.body.add(trim);
    }
    const wheelGroups=new Map();
    const atlas=(style.number||style.livery)&&typeof document!=='undefined'?liveryMap(style,new THREE.Color(paint||FINISHES[type].color)):null;
    for(const part of parts) {
      const material=/taillight/i.test(part.materialName)?v.brakes:/headlight/i.test(part.materialName)?v.headlights:part.material;
      let finish=material;
      if((atlas||paint)&&isPaintSlot(part.materialName)) {
        finish=material.clone();finish.color.set(atlas?0xffffff:paint);if(atlas)finish.map=atlas;
        if(part.materialName==='DarkOrange')finish.color.multiplyScalar(0.48);
      }
      const mesh=new THREE.Mesh(part.geometry,finish);
      if(finish!==material){mesh.userData.customPaint=true;mesh.userData.atlas=!!atlas}
      if(part.part==='body') v.body.add(mesh);
      else {
        if(!wheelGroups.has(part.part)) wheelGroups.set(part.part,new THREE.Group());
        wheelGroups.get(part.part).add(mesh);
      }
    }
    for(const [name,group] of wheelGroups) {
      const bounds=new THREE.Box3().setFromObject(group),center=bounds.getCenter(new THREE.Vector3());
      const pivot=new THREE.Group(),spin=new THREE.Group();
      group.position.copy(center).multiplyScalar(-1);
      spin.add(group);pivot.add(spin);pivot.position.copy(center);root.add(pivot);
      const radius=(bounds.max.y-bounds.min.y)/2;
      if(['metro','touring','sport','apex'].includes(type)){
        const arch=new THREE.Mesh(new THREE.TorusGeometry(radius*1.06,.022,6,24,Math.PI),this.mat(0x171b20,.3,.42));
        arch.rotation.y=Math.PI/2;arch.position.copy(center);arch.position.x=Math.sign(center.x)*Math.max(.94,bounds.max.x-center.x+Math.abs(center.x));
        arch.userData.ownedGeometry=true;v.body.add(arch);
      }
      const face=Math.sign(center.x)*((bounds.max.x-bounds.min.x)/2+.004);
      const trim=new THREE.Mesh(this.alloy,this.mat(0xd3dfe7,.46,.26));
      trim.scale.setScalar(radius);trim.position.x=face;spin.add(trim);
      v.wheels.push({pivot,spin,front:name.startsWith('front'),radius:(bounds.max.y-bounds.min.y)/2});
    }
    return root;
  }
  update(root,actor,point,run,reduced) {
    super.update(root,actor,point,run,reduced);
    const v=root.userData.vehicle;
    v.headlights.emissiveIntensity=['night','rain'].includes(run.weather)?4:1;
    if(!v.hover&&!reduced&&actor.id==='player'){
      v.exhaust.visible=!!(run.boosting||run.exitBurst);
      for(const flame of v.exhaust.children)flame.scale.y=1.4+.34*Math.sin(run.time*54);
    }
    if(v.hover){v.body.position.y=.85+(reduced?0:Math.sin(run.time*2.4)*.06);v.body.rotation.z=reduced?0:-(actor.steering||0)*.15;v.exhaust.visible=false;v.hoverGlow.emissiveIntensity=run.boosting?3:1.4;}
    for(const wheel of root.userData.vehicle.wheels)
      if(wheel.radius) wheel.spin.rotation.x=-(actor.z/wheel.radius)%(Math.PI*2);
  }
  release(root) {
    root.userData.vehicle?.hoverMaterials?.forEach(m=>m.dispose());
    const maps=new Set();
    root.traverse(o=>{if(o.userData.atlas)maps.add(o.material.map);if(o.userData.customPaint)o.material.dispose();});
    for(const map of maps)map.dispose();
    super.release(root);
  }
}
