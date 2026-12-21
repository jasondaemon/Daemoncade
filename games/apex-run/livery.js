// One mipmapped sheet per paint scheme. The upper half wraps around the
// doors, the lower half runs from the rear deck to the nose.
export function raceSheet(T,paint,accent,number,team,style){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  const ink='#101925',white='#f9f9ee';
  const rect=(color,...args)=>{ctx.fillStyle=color;ctx.fillRect(...args)};
  const label=(word,x,y,size,color,max)=>{
    ctx.fillStyle=color;ctx.textAlign='center';ctx.font='italic 1000 '+size+'px system-ui';
    ctx.fillText(word,x,y,max);
  };
  const code=String(number).padStart(2,'0');
  rect(paint,0,0,512,512);
  // Carbon sill and contrasting kick-up behind the front arch.
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,512,256);ctx.clip();
  ctx.translate(0,style===1?12:0);
  ctx.transform(1,style===2?.17:-.17,-.46,1,0,style===2?-30:50);
  rect(ink,-20,114,740,155);
  rect(accent,-20,101,740,10);
  for(let i=0;i<4;i++)rect(i%2?white:accent,124+i*32,40,20,135);
  for(let x=0;x<680;x+=8)rect('#ffffff1a',x,185,4,62);
  ctx.restore();
  rect(ink,197,86,114,94);
  rect(white,201,90,106,86);
  label(code,252,158,76,ink,99);
  label(team,251,201,21,white,114);
  const center=[256,320,208][style];
  rect(ink,0,center+128-35,512,70);
  rect(white,0,center+128-32,512,6);
  rect(accent,0,center+128+18,512,14);
  if(style===0)rect(paint,0,center+128-6,512,12);
  for(let i=0;i<8;i++)rect('#ffffff38',14+i*9,center+128-23,4,37);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Use chassis coordinates so stripes stay aligned across independently
// authored panels, without replacing wheel, trim or glazing materials.
export function dressBody(T,visual,palette,number,profile){
  const root=visual.root;
  root.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(root,true),size=bounds.getSize(new T.Vector3());
  const style=['compact','trail','tourer'].includes(profile)?1:['pickup','cybertruck'].includes(profile)?2:0;
  const sheet=raceSheet(T,palette.primary,palette.secondary,number,'APEX',style);
  const point=new T.Vector3(),normal=new T.Vector3(),matrix=new T.Matrix3();
  let hub;
  for(const {roll} of visual.wheels){
    const bounds=new T.Box3().setFromObject(roll,true);
    const diameter=bounds.max.y-bounds.min.y;
    roll.traverse(m=>{
      if(!m.isMesh||!/Race(Hub|Tire)$/.test(m.name)||!diameter)return;
      hub??=hubSheet(T,palette.secondary,style);
      const g=m.geometry,p=g.attributes.position;
      const uv=new T.BufferAttribute(new Float32Array(p.count*2),2);
      const scale=visual.model.scale.y/diameter;
      for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getZ(i)*scale,.5+p.getY(i)*scale);
      g.setAttribute("uv",uv);
      m.material.map=hub;m.material.color.set(0xffffff);m.material.metalness=.18;
      m.material.needsUpdate=true;
    });
  }
  root.traverse(m=>{
    if(!m.isMesh)return;
    const mat=m.material,name=mat.name||'';
    // These GLBs assume an HDR showroom. Keep the alloys and metallic
    // paint legible in the directional lights used on track.
    if(/^(Wheel|Rim|Disc|Paint|Body|Material)/.test(name)){
      mat.metalness=Math.min(mat.metalness,.36);
      mat.roughness=Math.max(.28,Math.min(.63,mat.roughness));
    }
    if(!(name.startsWith('Paint 1')||/^Body(?:_|$)/.test(name)||name.includes('BaseColor')||
      (profile==='cybertruck'&&name==='Material')))return;
    const g=m.geometry,{position,normal:n}=g.attributes;
    if(!n)return;
    matrix.getNormalMatrix(m.matrixWorld);
    const coords=new Float32Array(position.count*4);
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld).sub(bounds.min).divide(size);
      normal.fromBufferAttribute(n,i).applyNormalMatrix(matrix);
      const gt=name.startsWith("Paint 1");
      coords.set([point.x,gt?(point.y-.56)*1.7+.45:point.y,point.z,Math.abs(normal.z)],i*4);
    }
    g.setAttribute('panel',new T.BufferAttribute(coords,4));
    // Preserve original AO and UVs. Blend projections only across bevels.
    mat.onBeforeCompile=shader=>{
      shader.uniforms.sheet={value:sheet};
      shader.vertexShader='attribute vec4 panel; varying vec4 vPanel;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\n vPanel=panel;');
      shader.fragmentShader='uniform sampler2D sheet; varying vec4 vPanel;\n'+shader.fragmentShader.replace(
        '#include <map_fragment>',`
          vec2 door=vec2(vPanel.z>.5?vPanel.x:1.-vPanel.x, .5+.5*clamp((vPanel.y-.09)*1.36,.02,.98));
          vec2 deck=vec2(vPanel.x,.5*(1.-clamp(vPanel.z,.02,.98)));
          diffuseColor.rgb=mix(texture2D(sheet,deck).rgb,texture2D(sheet,door).rgb,smoothstep(.42,.82,vPanel.w));
        `);
    };
    mat.needsUpdate=true;
  });
  const dispose=visual.dispose;
  visual.dispose=()=>{sheet.dispose();hub?.dispose();dispose()};
}

// Radial hub texture stays on the authored rolling mesh. No additional
// wheel draws or overlays competing with the original depth buffer.
function hubSheet(T,accent,style){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.translate(128,128);
  const disc=(r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill()};
  disc(190,'#11171f');disc(91,'#b8c6cf');disc(86,'#222a37');disc(70,'#414d58');
  for(let i=0;i<24;i++){
    ctx.rotate(Math.PI/12);
    ctx.fillStyle='#0a1019';ctx.fillRect(-2,59,4,4);
  }
  const n=[5,8,6][style];
  for(let i=0;i<n;i++){
    ctx.rotate(Math.PI*2/n);ctx.fillStyle='#d6e5eb';ctx.fillRect(-9,10,18,77);
    ctx.fillStyle='#647683';ctx.fillRect(-7,25,6,60);
  }
  disc(25,'#203040');disc(16,accent);disc(9,'#18232b');
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return map;
}
