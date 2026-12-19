// Keep a settlement-sized shelf inside the hillside at each starting point.
export function realmStarts(size,ids,random){
  const angle=random()*Math.PI/2-Math.PI/4;
  const start=random()*Math.PI*2;
  const phase=ids.length===4?Math.PI/4+angle*.18+Math.floor(random()*4)*Math.PI/2:start;
  return Object.fromEntries(ids.map((id,i)=>{
    const a=phase+i*2*Math.PI/ids.length;
    const r=size*(ids.length===4?.455:.346);
    return [id,{x:Math.round(size/2+r*Math.cos(a)),y:Math.round(size/2+r*Math.sin(a))}];
  }));
}

export function rollingHills(size,starts,random,relief){
  const a=random()*Math.PI*2,b=random()*Math.PI*2,c=random()*Math.PI*2;
  const cos=Math.cos(a),sin=Math.sin(a);
  const homes=Object.values(starts);
  const grid=Array.from({length:size+1},(_,y)=>Array.from({length:size+1},(_,x)=>{
    const u=x*cos+y*sin,v=y*cos-x*sin;
    const ridge=Math.sin(u*.254+b+.7*Math.sin(v*.21+c));
    const fold=Math.cos(v*.285+c+.5*Math.sin(u*.29+b));
    let height=3.42+(1.72*ridge+1.36*fold+.56*Math.cos((x-y)*.19+c))*(.77+.4*relief);
    for(const home of homes){
      const d=Math.hypot(x-home.x,y-home.y);
      if(d>=9)continue;
      const t=Math.max(0,(d-2.9)/6.1);
      // A high shoulder on one side and a descending valley on the other.
      const slope=(x-home.x)*.34-(y-home.y)*.23;
      const shoulder=4+Math.min(1,t*4)*slope;
      height=shoulder+(height-shoulder)*t*t*(3-2*t);
    }
    const radius=Math.min(...homes.map(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))));
    const range=Math.max(0,radius-2);
    return Math.min(7,4+range,Math.max(0,4-range,Math.round(height)));
  }));
  // A one-joint summit or sink is never a useful terrace.
  return grid.map((row,y)=>row.map((h,x)=>{
    if(!x||!y||x===size||y===size)return h;
    const sides=[row[x-1],row[x+1],grid[y-1][x],grid[y+1][x]];
    return Math.min(Math.max(...sides),Math.max(Math.min(...sides),h));
  }));
}

// A single grid per terrain revision. Reuse the search workspace and visit
// stamps across walkers. Each caller owns its route and may consume it.
export function navigatorFor(heights,water,obstacles,bogs){
  const n=heights.length-1,count=n*n;
  const z=new Float32Array(count),blocked=new Uint8Array(count),marsh=new Uint8Array(count);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x;
    z[i]=(heights[y][x]+heights[y][x+1]+heights[y+1][x]+heights[y+1][x+1])/4;
    if(z[i]<=water)blocked[i]=1;
  }
  const cell=(x,y)=>Math.max(0,Math.min(n-1,Math.floor(y)))*n+Math.max(0,Math.min(n-1,Math.floor(x)));
  for(const p of obstacles)blocked[cell(p.x,p.y)]=1;
  for(const key of bogs)marsh[cell(...key.split(',').map(Number))]=1;
  const cost=new Float64Array(count),parent=new Int32Array(count),seen=new Uint32Array(count);
  const heap=new Int32Array(count+1),pos=new Int32Array(count),score=new Float64Array(count);
  let pass=0,length=0;
  function put(i,index){heap[i]=index;pos[index]=i}
  function queue(index){
    let i=pos[index]||++length;
    while(i>1&&score[heap[i>>1]]>score[index]){put(i,heap[i>>1]);i>>=1}
    put(i,index);
  }
  function take(){
    const first=heap[1],last=heap[length--];
    pos[first]=-1;
    if(length){
      let i=1;
      while(i*2<=length){
        let j=i*2;
        if(j<length&&score[heap[j+1]]<score[heap[j]])j++;
        if(score[last]<=score[heap[j]])break;
        put(i,heap[j]);i=j;
      }
      put(i,last);
    }
    return first;
  }
  const cache=new Map();
  // Survey with the same movement rules as A*. A moving reservation or a
  // new house changes the goal set, so survey results must never be cached.
  function search(sx,sy,gx,gy,limit=1.6,quality=null){
    const survey=quality!==null;
    const from=cell(sx,sy),goal=cell(gx,gy);
    if(!survey&&(from===goal||blocked[goal]))return [];
    const key=from+':'+goal+':'+limit;
    if(!survey&&cache.has(key))return cache.get(key).slice();
    const targetX=goal%n,targetY=Math.floor(goal/n);
    pass++;length=0;
    cost[from]=score[from]=pos[from]=0;seen[from]=pass;queue(from);
    const path=[];
    let best=-1,bestCost=Infinity,visited=0,scouting=false;
    while(length){
      const current=take(),cx=current%n,cy=Math.floor(current/n);
      if(survey){
        // A full 5x5 terrace is worth a detour of up to 2.75 tiles.
        if(cost[current]-2.75>=bestCost)break;
        // Cross crowded towns in stages instead of walking back to the
        // starting point when the search budget runs out.
        if(++visited>1100){
          if(best<0){best=current;scouting=true}
          break;
        }
        const support=marsh[current]||blocked[current]?0:quality(cx,cy);
        const value=cost[current]-.11*support;
        if(support>0&&value<bestCost){best=current;bestCost=value}
      }else if(current===goal){best=current;break}
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const x=cx+dx,y=cy+dy,i=y*n+x;
        if(x<0||y<0||x>=n||y>=n||blocked[i]||(seen[i]===pass&&pos[i]===-1))continue;
        if(dx&&dy&&(blocked[current+dx]||blocked[current+dy*n]))continue;
        const slope=Math.abs(z[i]-z[current]);
        if(slope>limit)continue;
        const next=cost[current]+(dx&&dy?1.42:1)+slope*.45+marsh[i]*5;
        if(seen[i]===pass&&cost[i]<=next)continue;
        if(seen[i]!==pass)pos[i]=0;
        seen[i]=pass;parent[i]=current;cost[i]=next;
        const ax=Math.abs(x-targetX),ay=Math.abs(y-targetY);
        score[i]=survey?next:next+Math.max(ax,ay)+.42*Math.min(ax,ay);
        queue(i);
      }
    }
    if(best>=0){
      for(let p=best;p!==from;p=parent[p])path.push({x:p%n+.5,y:Math.floor(p/n)+.5});
      path.reverse();
    }
    if(survey)return best<0?null:{x:best%n+.5,y:Math.floor(best/n)+.5,path,scouting};
    if(cache.size>=384)cache.delete(cache.keys().next().value);
    cache.set(key,path);
    return path.slice();
  };
  search.survey=(x,y,quality)=>search(x,y,x,y,1.6,quality);
  return search;
}
