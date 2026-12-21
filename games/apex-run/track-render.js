// Use shared vertex buffers. Each triangle belongs to one draw bucket and
// its real bounds are used in both the shadow pass and the main view.
export function tileRoad(T, mesh) {
  const g=mesh.geometry, index=g.index, pos=g.attributes.position;
  if (!index || index.count<12000) return;
  const bins=new Map(), point=new T.Vector3();
  for(let i=0;i<index.count;i+=3){
    point.fromBufferAttribute(pos,index.array[i]);
    const key=Math.floor(point.x/300)*10000+Math.floor(point.z/300);
    if(!bins.has(key))bins.set(key,{indices:[],box:new T.Box3()});
    const bin=bins.get(key);
    for(let j=i;j<i+3;j++){
      const id=index.array[j];
      bin.indices.push(id);
      bin.box.expandByPoint(point.fromBufferAttribute(pos,id));
    }
  }
  if(bins.size<2)return;
  for(const {indices,box} of bins.values()){
    const part=new T.BufferGeometry();
    for(const [name,attr] of Object.entries(g.attributes))part.setAttribute(name,attr);
    part.setIndex(indices);
    part.boundingBox=box;
    part.boundingSphere=box.getBoundingSphere(new T.Sphere());
    const tile=new T.Mesh(part,mesh.material);
    tile.receiveShadow=mesh.receiveShadow;
    tile.castShadow=mesh.castShadow;
    mesh.parent.add(tile);
  }
  // Retain the original for camera collision and physics.
  mesh.removeFromParent();
}

// Two tapering exhaust ribbons follow the actual world-space trajectory,
// including banked walls and inversions. One dynamic buffer, no particles.
export function boostWake(T,scene){
  const n=16, positions=new Float32Array(n*4*3), colors=[], indices=[];
  for(let i=0;i<n;i++)for(let j=0;j<4;j++){
    const weight=(1-i/(n-1))**2;
    colors.push(weight*.2,weight,weight*.94);
    const a=i*4+j;
    if(i && j%2===0)indices.push(a-4,a-3,a,a,a-3,a+1);
  }
  const geo=new T.BufferGeometry(), attr=new T.BufferAttribute(positions,3);
  attr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position",attr);geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false}));
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);
  const prev=new T.Vector3(),v=new T.Vector3();
  let length=0;
  return (p,q,enabled,dt)=>{
    if(!enabled || prev.distanceToSquared(p)>49){length=0;mesh.visible=false}
    if(!enabled)return;
    if(length && prev.distanceToSquared(p)<.12)return;
    const stride=Math.min(n-1,Math.max(1,Math.round(dt*60)));
    positions.copyWithin(stride*12,0);
    for(let j=0;j<4;j++){
      v.set(-1.9,.1,(j<2?-1:1)*.66+(j%2?.11:-.11)).applyQuaternion(q).add(p);
      for(let i=0;i<stride;i++)v.toArray(positions,i*12+j*3);
    }
    prev.copy(p);
    length=Math.min(n,length+stride);
    geo.setDrawRange(0,(length-1)*12);attr.needsUpdate=true;
    mesh.visible=length>1;
  };
}
