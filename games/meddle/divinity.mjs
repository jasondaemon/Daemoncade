// The preview and the cast use the same world-space cells, even at the coast.
export const miracles=Object.freeze({
  renew:{name:"Renew",cost:95,area:"Clear bogs and disaster rubble",color:"#8df6a2"},
  ward:{name:"Ward",cost:165,area:"Half combat damage for 30s",color:"#9fdfff"},
  rift:{name:"Rift",cost:240,area:"Lower a 7-tile line · rotate to turn",color:"#ffa36f"}
});
export function field(name,t,n,rotation=0){
  const cells=[];
  if(!t||!Number.isInteger(t.x)||!Number.isInteger(t.y)||t.x<0||t.y<0||t.x>=n||t.y>=n)return cells;
  for(let dy=-3;dy<=3;dy++)for(let dx=-3;dx<=3;dx++){
    const x=t.x+dx,y=t.y+dy;
    if(x<0||y<0||x>=n||y>=n)continue;
    if(name==="rift"?(rotation%2?dx:dy)===0:dx*dx+dy*dy<=10)cells.push({x,y});
  }
  return cells;
}

export function cleansing(cells,bogs,landmarks){
  const area=new Set(cells.map(c=>c.x+","+c.y));
  const rubble=landmarks.filter(o=>o.type==="rock"&&o.scar===true&&area.has(Math.floor(o.x)+","+Math.floor(o.y)));
  return {rubble,mud:[...area].filter(key=>bogs.has(key))};
}

// A finite drop travels out through the eight adjacent joints, preserving
// the terrain's one-level slope constraint without modifying the input.
export function fissure(grid,cells){
  const width=grid.length,edits=new Map(),queue=[];
  function lower(x,y,z){
    if(z<0||x<0||y<0||x>=width||y>=width)return;
    const key=x+y*width;
    if((edits.get(key)?.to??grid[y][x])<=z)return;
    const edit={x,y,from:grid[y][x],to:z};
    edits.set(key,edit);queue.push(edit);
  }
  for(const c of cells)for(const i of [c.x,c.x+1])for(const j of [c.y,c.y+1])
    lower(i,j,Math.max(0,grid[j][i]-2));
  for(const {x,y,to} of queue)for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++)lower(i,j,to+1);
  return [...edits.values()];
}

export function warded(unit,wards,now){
  const w=wards?.[unit.faction];
  return w?.until>now&&(Math.floor(unit.x)-w.x)**2+(Math.floor(unit.y)-w.y)**2<=10;
}
