import {mergeGeometries} from '../vendor/three/addons/utils/BufferGeometryUtils.js';
import {raceSheet} from './livery.js?v=1';

// Longitudinal stations [x, half beam, belt height, roof height, roof beam].
// The three shells share only the hard points for the wheels.
const shells=[
  [[-2.28,.85,.01,.04,.69],[-2,1.02,.09,.14,.78],[-1.34,1.09,.1,.2,.81],
   [-.61,1,.08,.62,.66],[.2,.99,.08,.65,.65],[1.1,1.04,.06,.13,.82],[1.56,1.07,.03,.09,.84],[2.28,.86,-.18,-.12,.69]],
  [[-2,.91,.08,.16,.81],[-1.64,1.03,.14,.88,.75],[-.4,1,.14,.94,.75],
   [.38,1,.13,.91,.74],[1.2,1,.09,.18,.83],[1.58,1.02,.08,.14,.83],[2.08,.89,-.04,.02,.72]],
  [[-2.3,1,-.04,.02,.66],[-1.43,1.12,.06,.1,.79],[-.86,1.02,.01,.43,.46],
   [-.23,.98,-.02,.54,.49],[.23,.99,-.03,.51,.48],[1.03,1.04,-.08,.02,.75],[1.5,1.1,0,.06,.78],[2.35,.95,-.24,-.18,.72]]
];
const ink=0x142031, graphite=0x313e4d, glass=0x284f69, alloy=0xb5cad5;
function batch(T){
  const parts=[];
  function add(g,c,x=0,y=0,z=0){
    g.translate(x,y,z);
    const geo=g.index?g.toNonIndexed():g, color=new T.Color(c);
    const {position,uv}=geo.attributes, rgb=new Float32Array(position.count*3);
    for(let i=0;i<position.count;i++){
      color.toArray(rgb,3*i);
      if(c!==null)uv.setXY(i,.99,.98);
    }
    geo.setAttribute('color',new T.BufferAttribute(rgb,3));
    parts.push(geo);
  }
  function box(x,y,z,l,h,w,c,angle=0){
    add(new T.BoxGeometry(l,h,w).rotateZ(angle),c,x,y,z);
  }
  function quad(a,b,c,d,color,tex){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    const [u,v,w,t]=tex||[0,0,0,0];
    g.setAttribute('uv',new T.Float32BufferAttribute([u,v,w,v,w,t,u,v,w,t,u,t],2));
    g.computeVertexNormals();
    add(g,color);
  }
  return {add,box,quad,finish:()=>mergeGeometries(parts)};
}

function shellGeometry(T,style,paint,trim){
  const {box,quad,finish,add}=batch(T);
  const sections=shells[style], tail=sections[0][0], nose=sections.at(-1)[0];
  const u=x=>(x-tail)/(nose-tail);
  const ring=([x,w,y,h,r])=>[
    [x,-.53,-w*.93],[x,y-.07,-w],[x,y,-w*.85],[x,h,-r],
    [x,h,r],[x,y,w*.85],[x,y-.07,w],[x,-.53,w*.93]
  ];
  for(let i=1;i<sections.length;i++){
    const a=ring(sections[i-1]),b=ring(sections[i]);
    const s=u(a[0][0]),t=u(b[0][0]);
    for(let j=0;j<8;j++){
      const k=(j+1)%8;
      const pane=j>=2&&j<=4&&Math.max(a[3][1],b[3][1])>.3;
      const roof=a[3][1]>.3&&b[3][1]>.3;
      let c=paint;
      if(j===7)c=ink;
      else if(j===0||j===6||j===3)c=null;
      if(pane&&!(roof&&j===3&&style!==2))c=j===3?glass:0x193447;
      const uv=j===3?[s,.485,t,.015]:j===0?[1-s,.52,1-t,.9]:[s,.9,t,.52];
      if(pane&&c!==null){
        // Inset individual panes into a continuous painted frame. The sky
        // reflection follows the upper edge of each pane.
        const mix=(p,q,t)=>p.map((v,n)=>v+(q[n]-v)*t);
        const sample=(x,y)=>mix(mix(a[j],b[j],x),mix(a[k],b[k],x),y);
        const band=(s,t,v,w,color)=>quad(sample(s,v),sample(t,v),sample(t,w),sample(s,w),color);
        const rim=j===3?.022:.055;
        const left=i===1||a[3][1]<.3||j!==3?rim:0;
        const right=b[3][1]<.3||j!==3?1-rim:1;
        if(left)band(0,left,0,1,paint);
        if(right<1)band(right,1,0,1,paint);
        band(left,right,0,.065,ink);
        band(left,right,.935,1,ink);
        if(j===3)band(left,right,.065,.935,c);
        else{
          const edge=j===2?.8:.2;
          band(left,right,.065,edge,j===2?c:0x53748b);
          band(left,right,edge,.935,j===2?0x53748b:c);
        }
      }else quad(a[j],b[j],b[k],a[k],c,uv);
    }
  }
  for(const [x,w,y] of [sections[0],sections.at(-1)]){
    const outside=x<0?-1:1;
    box(x-outside*.045,(y-.55)/2,0,.1,y+.55,w*1.82,paint);
    box(x+outside*.013,y-.18,0,.048,.225,w*1.84,ink);
    box(x,-.535,0,.22,.085,w*2.04,ink);
    for(const side of [-1,1]){
      for(let i=0;i<(style===1?3:2);i++){
        const z=side*(w*.82-i*.172);
        box(x+outside*.045,y-.17,z,.033,style===1?.16:.098,.14,x<0?0xff193b:0xf2ffff);
        box(x+outside*.065,y-.145,z,.013,.026,.13,x<0?0xffb49b:0x94eaff);
      }
    }
  }
  for(const side of [-1,1]){
    for(const axle of [-1.38,1.39]){
      // Flared arches and a dark liner around the rotating tyre.
      for(const [radius,depth,c] of [[.474,.051,ink],[.518,.025,paint]]){
        const arch=new T.TorusGeometry(radius,depth,5,15,Math.PI*1.07);
        arch.rotateZ(-.035*Math.PI);
        add(arch,c,axle,-.4,side*1.078);
      }
    }
    box(0,-.5,side*.985,2.11,.09,.1,trim);
    box(.65,.12,side*1.04,.18,.08,.2,ink);
    box(.64,.155,side*1.12,.23,.096,.18,paint);
    box(tail+.03,-.412,side*.66,.18,.118,.246,alloy);
    box(tail-.07,-.412,side*.66,.04,.083,.206,ink);
    for(let j=0;j<3;j++)box(tail,-.55,side*(.15+.15*j),.38,.175,.03,graphite);
  }
  // Slatted heat extractor and tail badge.
  const back=sections[0][2]-.18;
  for(let j=-1;j<=1;j++)box(tail-.019,back+j*.047,0,.026,.017,.62,graphite);
  box(tail-.045,back,0,.042,.072,.13,trim);
  for(let i=0;i<4;i++)box(nose+.046,sections.at(-1)[2]-.24+i*.037,0,.025,.014,.67,graphite);
  // Separate wing pylons and a printed rear blade.
  const x=tail+.12,h=[.51,1,.63][style];
  for(const side of [-1,1]){
    box(x+.08,h/2,side*.53,.08,h,.06,ink,-.18);
    box(x,h,side*1.027,.42,.275,.045,trim);
  }
  box(x,h,0,.32,.175,2.04,ink);
  quad([x-.162,h-.086,-1],[x-.162,h-.086,1],[x-.162,h+.086,1],[x-.162,h+.086,-1],null,[.01,.916,.79,.997]);
  return finish();
}

function wheelGeometry(T){
  const {add,box,finish}=batch(T);
  function disc(r,d,z,color){add(new T.CylinderGeometry(r,r,d,24).rotateX(Math.PI/2),color,0,0,z)}
  disc(.425,.34,0,0x10141a);disc(.321,.355,0,alloy);disc(.29,.37,0,ink);
  for(let i=0;i<4;i++)box(0,0,.191,.598,.045,.025,alloy,i*Math.PI/4);
  disc(.092,.425,0,graphite);disc(.047,.435,0,0xffaf28);
  return finish();
}

export function fieldCar(T,{id,color,team,number,ghost=false}){
  const style=id%3,paint=new T.Color(color),accent=[0xffd551,0xffffff,0x31daf3][style];
  const map=raceSheet(T,'#'+paint.getHexString(),'#'+new T.Color(accent).getHexString(),number,team,style);
  const ctx=map.image.getContext('2d');
  ctx.fillStyle='#101722';ctx.fillRect(0,0,410,45);
  ctx.fillStyle='#ffffff';ctx.fillRect(490,0,22,22);
  ctx.font='italic 1000 42px system-ui';ctx.textAlign='center';
  ctx.fillText(team+'   '+String(number).padStart(2,'0'),205,37,355);
  map.needsUpdate=true;
  const material=new T.MeshStandardMaterial({vertexColors:true,map,side:T.DoubleSide,
    roughness:.46,metalness:.14,transparent:ghost,depthWrite:!ghost,opacity:ghost?.55:1});
  material.forceSinglePass=true;
  const root=new T.Group(),wheels=[],tire=wheelGeometry(T);
  root.name=team+' '+number;
  root.add(new T.Mesh(shellGeometry(T,style,paint,accent),material));
  for(const x of [-1.38,1.39])for(const side of [-1,1]){
    const wheel=new T.Mesh(tire,material);
    wheel.position.set(x,-.4,side*.96);
    wheel.rotation.y=side<0?Math.PI:0;
    wheels.push(wheel);root.add(wheel);
  }
  const previous=new T.Vector3();
  let active=false,angle=0;
  // Dissolve cars before they intersect the player or chase camera.
  // Keep the opaque depth buffer so the back of the shell never bleeds through.
  const coverage={value:1};
  if(!ghost)material.onBeforeCompile=shader=>{
    shader.uniforms.coverage=coverage;
    shader.fragmentShader='uniform float coverage;\n'+shader.fragmentShader.replace(
      '#include <clipping_planes_fragment>',`
        #include <clipping_planes_fragment>
        if(coverage<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))>coverage)discard;
      `);
  };
  function update(distance){
    if(active)angle=(angle-Math.min(previous.distanceTo(root.position),8)/.425)%(2*Math.PI);
    previous.copy(root.position);
    active=root.visible;
    coverage.value=Math.min(1,Math.max(0,(distance-3.4)/3));
    wheels.forEach((wheel,i)=>{
      wheel.rotation.z=i%2?angle:-angle;
    });
  }
  return {root,update};
}

// A playable rival uses the same shell and livery as its pace car. Steering,
// roll and suspension come from the player's existing vehicle controller.
export function prizeCar(T,prize){
  const {root}=fieldCar(T,{id:prize.style,color:prize.color,team:prize.name.toUpperCase(),number:prize.number});
  const wheels=[root.children[4],root.children[3],root.children[2],root.children[1]];
  for(const part of root.children)part.castShadow=part.receiveShadow=true;
  return {
    root,
    setChassisPose(position,rotation){root.position.copy(position);root.quaternion.copy(rotation)},
    setWheelState(index,{steering=0,rotation=0,hubY=-.4,radius=.425}){
      const wheel=wheels[index],side=index%2?-1:1;
      wheel.position.y=hubY;
      wheel.scale.set(radius/.425,radius/.425,1);
      wheel.rotation.set(0,steering+(side<0?Math.PI:0),side*rotation,"YXZ");
    },
    dispose(){
      root.children[0].geometry.dispose();
      wheels[0].geometry.dispose();
      const mat=root.children[0].material;
      mat.map.dispose();mat.dispose();
    }
  };
}
