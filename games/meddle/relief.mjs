// Four facets share the same centre used for route costs and flood tests.
// A half-tile diagonal reaches the centre with at most 3/4 level rise.
export const rise = .31;
export function ground(a,b,c,d,u,v){
  const h=(a+b+c+d)/4, x=u-.5,y=v-.5;
  if(Math.abs(x)>Math.abs(y))
    return x>0?h+x*(b+c-2*h)+y*(c-b):h-x*(a+d-2*h)+y*(d-a);
  return y>0?h+y*(c+d-2*h)+x*(c-d):h-y*(a+b-2*h)+x*(b-a);
}

function above(points,level){
  const out=[];
  let last=points.at(-1);
  for(const p of points){
    if((p.h>=level)!==(last.h>=level)){
      const t=(level-last.h)/(p.h-last.h);
      out.push({x:last.x+t*(p.x-last.x),y:last.y+t*(p.y-last.y),h:level});
    }
    if(p.h>=level)out.push(p);
    last=p;
  }
  return out;
}

export function paintPlot(ctx,iso,x,y,z,water,winter,bog,seed,tw){
  const low=Math.min(...z), high=Math.max(...z), avg=z.reduce((a,b)=>a+b)/4;
  const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([x,y],i)=>({x,y,h:z[i]}));
  const center={x:x+.5,y:y+.5,h:avg};
  const project=p=>iso(p.x,p.y,Math.max(water,p.h));
  function color(points,ink){
    if(points.length<3)return;
    ctx.beginPath();
    for(const p of points){const q=project(p);ctx.lineTo(q.x,q.y)}
    ctx.closePath();ctx.strokeStyle=ctx.fillStyle=ink;ctx.lineWidth=1.15;ctx.lineJoin='round';ctx.stroke();ctx.fill();
  }
  const noise=Math.sin(x*.85+y*.43+seed)+Math.cos(y*.77-x*.26);
  const grass=bog?'#594456':winter?'hsl(203 38% '+(87+noise*2)+'%)':'hsl('+(117-avg*5+noise*2)+' 38% '+(34+noise*1.2+avg*3.5)+'%)';
  const sea='hsl(192 57% '+(31+noise*1.4+avg*2)+'%)';
  if(high<=water||high===low)color(corners,high<=water?sea:grass);
  else for(let i=0;i<4;i++){
    const face=[center,corners[i],corners[(i+1)%4]];
    const light=noise+(z[0]+z[3]-z[1]-z[2])*4+(z[0]+z[1]-z[2]-z[3])*2;
    const stone=high>=6||winter;
    const bank='hsl('+(winter?'211 16% ':stone?'30 18% ':low<=water?'34 38% ':'86 34% ')+(31+avg*1.35+light)+'%)';
    if(low<water){
      color(face,sea);
      color(above(face,water+.018),'#96dcd2');
      color(above(face,water+.075),'#e3c790');
    }
    const edge=low<water?Math.min(high,water+.2):low;
    color(above(face,edge),bank);
    color(above(face,Math.max(edge,high-.67)),winter?'#acbfd0':'hsl(83 35% '+(39+avg*1.7+light*.5)+'%)');
    color(above(face,Math.max(edge,high-.5)),grass);
  }
  let state=(Math.imul(x+31,73856093)^Math.imul(y+17,19349663)^seed)>>>0;
  const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<22;i++){
    const u=rnd(),v=rnd(),h=ground(...z,u,v),q=iso(x+u,y+v,Math.max(h,water));
    const wet=h<=water;
    ctx.fillStyle=wet?'#adfaff55':rnd()<.5?'#173e3926':'#fff8ba42';
    ctx.fillRect(q.x,q.y,tw*(wet?.07:.025)*rnd(),tw*.011);
    if(!wet&&h===high&&i<3)ctx.fillRect(q.x,q.y-tw*.02,tw*.009,tw*.023);
  }
}
