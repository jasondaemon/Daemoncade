// One instanced batch per geometry per district. Coordinates follow the physical road bank.
export function dress(T,scene,samples,event,id,car,quality){
 const color={boost:0x56ffa9,grip:0xffca36,dirt:0xc17641,ice:0x7cd6ff,cut:0xff3765};
 const skyline=id==="skyline-gauntlet"||event?.tier===3,coast=id==="harbor-run",accent=skyline?0xff3984:coast?0xff8131:0xffbc32;
 const cube=new T.BoxGeometry(),rock=new T.ConeGeometry(1,1,7),mat=new T.MeshStandardMaterial({roughness:.74,flatShading:true}),lit=new T.MeshBasicMaterial({toneMapped:false});
 const dummy=new T.Object3D(),batches=new Map(),districts=[];
 function part(geo,x,y,z,w,h,d,c,glow=false,r=null){
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
  dummy.rotation.set(0,0,0);if(r)dummy.quaternion.copy(r);
  dummy.updateMatrix();
  const key=glow?lit:geo;
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push([dummy.matrix.clone(),c])
 }
 function flush(){
  for(const [key,arr] of batches){
   const mesh=new T.InstancedMesh(key===lit?cube:key,key===lit?lit:mat,arr.length);
   arr.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,new T.Color(c))});
   mesh.receiveShadow=true;mesh.computeBoundingSphere();scene.add(mesh);districts.push(mesh)
  }batches.clear()
 }
 const vec=a=>new T.Vector3(a.x,a.y,a.z);
 let remaining=0,dist=0,next=220;
 const zone=event?event.definition.route[2].x:0;
 for(let i=1;i<samples.length-1;i++){
  const a=samples[i],p=vec(a),f=vec(samples[i+1]).sub(p),len=f.length();f.normalize();
  remaining-=len;dist+=len;if(remaining>0||len>6)continue;
  remaining=3.2;
  const side=vec(a.left).sub(vec(a.right)).normalize(),up=side.clone().cross(f).normalize();
  if(up.y<0){side.negate();up.negate()}
  const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f,up,side));
  const strip=(s,h,w,d,c,glow)=>{const v=p.clone().addScaledVector(side,s).addScaledVector(up,h);part(cube,v.x,v.y,v.z,d,.065,w,c,glow,rot)};
  for(const sign of [-1,1]){
   strip(sign*(a.width/2-.8),.075,1,3.55,Math.floor(dist/6.4)%2?0xf5f4df:accent,false);
   if(Math.floor(dist)%24<3)strip(sign*(a.width/2-.15),.74,.12,2,accent,true);
  }
  if(event&&Math.abs(p.x-zone)<18)strip(0,.08,a.width-2,2,color[event.effect],true);
  if(dist>next){flush();next+=220}
 }
 flush();
 const n=quality==="low"?30:74;
 for(let i=0;i<n;i++){
  const a=i*2.4,u=(1+Math.sin(i*731))/2,x=event?(u-.5)*event.half*2:Math.cos(a)*(coast?890:skyline?1270:id==="summit-circuit"?870:280);
  const z=event?(i%2?1:-1)*(145+40*Math.cos(i*2)):Math.sin(a)*(coast?650:skyline?785:id==="summit-circuit"?600:275);
  if(skyline){
    const height=40+145*u;
    part(cube,x,height/2,z,24,height,24,0x18304f);
    part(cube,x,height,z,24.5,1.8,24.5,i%2?accent:0x39f8fe,true);
    for(let k=6;k<height;k+=7)part(cube,x,k,z,24.2,.8,24.2,0x6684cc,true)
  }else if(coast){
    part(cube,x,10,z,45,20,25,0x304460);part(cube,x,22,z,44,4,23,accent)
  }else{
    const h=90+100*u,r=55+27*u;
    part(rock,x,h*.28,z,r,h,r,[0x536787,0x4a6186,0x547175][i%3]);
    part(rock,x,h*.66,z,r*.25,h*.25,r*.25,0xe4f2fa)
  }
 }
 flush();
 const sun=new T.HemisphereLight(skyline?0x939bff:0xfff6e1,0x60769c,skyline?.7:1.04);scene.add(sun);
 if(skyline){
  scene.traverse(m=>{const u=m.material?.uniforms;if(u?.top&&u?.horizon&&u?.ground){u.top.value.set(0x090b25);u.horizon.value.set(0x513769);u.ground.value.set(0x192035)}});
  scene.fog=new T.FogExp2(0x394671,.00145);scene.background=new T.Color(0x172044)}
 const light=new T.Mesh(new T.BoxGeometry(.11,.14,.46),new T.MeshBasicMaterial({color:0xff2332,toneMapped:false}));
 light.position.set(-1.87,.12,0);car.add(light);
 let last=0;
 return {surface:p=>event&&Math.abs(p.x-zone)<18&&Math.abs(p.z-event.definition.route[2].z)<19?event.effect:"",
 step(p,braking){
  light.visible=braking;
  if(performance.now()-last<230)return;last=performance.now();
  for(const m of districts){const s=m.boundingSphere;m.visible=s.center.distanceTo(p)-s.radius<(quality==="low"?170:390)}
 }}
}

// Keep the original instance transforms immutable. One low-poly stand-in batch
// replaces the distant cliff and rock sets across all four route quadrants.
export function sceneryRange(T,scene,quality) {
 const clusters=[],barriers=[];
 if(quality==="high")scene.traverse(m=>{
   if(m.isMesh&&m.name.startsWith("concrete_road_barrier")){
    m.updateWorldMatrix(true,false);barriers.push([m,m.getWorldPosition(new T.Vector3())])
   }
 });
 scene.traverse(m=>{
  if(!m.userData.landscapeAssetShadowRole)return;
  const transforms=[];
  m.geometry.computeBoundingBox();
  const box=m.geometry.boundingBox;
  for(let i=0;i<m.count;i++){
   const matrix=new T.Matrix4();m.getMatrixAt(i,matrix);
   const center=box.getCenter(new T.Vector3()).applyMatrix4(matrix);
   const proxyMatrix=new T.Matrix4().compose(center,new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(matrix)),box.getSize(new T.Vector3()).multiplyScalar(.55*matrix.getMaxScaleOnAxis()));
   transforms.push({matrix,center,proxyMatrix})
  }
  m.computeBoundingSphere();
  clusters.push({m,transforms})
 });
 const proxy=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({color:0x696b61,flatShading:true}),clusters.reduce((n,c)=>n+c.transforms.length,0));
 proxy.frustumCulled=false;scene.add(proxy);
 let prior=new T.Vector3(1e5,0,0);
 return pos=>{
  if(prior.distanceToSquared(pos)<64)return;
  prior.copy(pos);let distant=0;
  for(const [mesh,p] of barriers)mesh.visible=pos.distanceTo(p)<85;
  for(const {m,transforms} of clusters){
   let close=0;
   for(const {matrix,center,proxyMatrix} of transforms){
    const d=pos.distanceTo(center);
    if(d<(quality==="high"?95:60))m.setMatrixAt(close++,matrix);
    else if(d<400)proxy.setMatrixAt(distant++,proxyMatrix)
   }
   m.count=close;m.visible=!!close;m.instanceMatrix.needsUpdate=true
  }
  proxy.count=distant;proxy.visible=!!distant;proxy.instanceMatrix.needsUpdate=true
 }
}
