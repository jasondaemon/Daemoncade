// Wire data is a render projection, never a game save. No remote strings are
// inserted into the DOM, and no remote object is merged into simulation state.
export const orders=["settle","gather","roam","fightsettle"];
export const spells=["renew","ward","rift","champion","quake","bog","volcano","flood"];
export function legal(cmd,n,count){
  if(!Array.isArray(cmd)||!cmd.every(Number.isSafeInteger))return false;
  const [kind,x,y,r]=cmd;
  if(kind===0)return cmd.length===4&&orders[x]&&y>=-1&&y<3&&r>=-1&&r<count&&(x===1||y===-1)||false;
  if(kind===1)return cmd.length===1;
  if(kind===2)return cmd.length===2&&x>=0&&x<3;
  const joint=kind===3||kind===4;
  return cmd.length===4&&(joint||kind===5||!!spells[kind-6])&&x>=0&&y>=0&&
    x<n+Number(joint)&&y<n+Number(joint)&&r>=0&&r<=3;
}
export async function pack(state){
  const stream=new Blob([JSON.stringify(state)]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function unpack(bytes,n,count){
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const chunks=[];let length=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if((length+=value.length)>256*1024){await reader.cancel();throw Error("Oversized state")}
    chunks.push(value);
  }
  const s=JSON.parse(await new Blob(chunks).text());
  validate(s,n,count);
  return s;
}
function check(ok){if(!ok)throw Error("Invalid world update")}
export function validate(s,n,count){
  const int=(x,max,min=0)=>Number.isInteger(x)&&x>=min&&x<=max;
  const pos=x=>Number.isFinite(x)&&x>=0&&x<n;
  const faction=x=>int(x,count-1,-1);
  function rows(a,max,len,valid){
    check(Array.isArray(a)&&a.length<=max&&a.every(r=>Array.isArray(r)&&r.length===len&&
      r.every(v=>Number.isFinite(v)&&Math.abs(v)<=1e8)&&valid(...r)));
  }
  check(s?.v===1&&int(s.round,1000000,1)&&int(s.seed,4294967295)&&int(s.time,86400000)&&int(s.water,7)&&
        int(s.end,count-1,-2)&&typeof s.paused==="boolean"&&faction(s.majority)&&int(s.seconds,46000));
  check(typeof s.land==="string"&&s.land.length===(n+1)**2&&!/[^0-7]/.test(s.land));
  check(Array.isArray(s.bogs)&&s.bogs.length<=n*n&&s.bogs.every(i=>int(i,n*n-1)));
  rows(s.effects,48,6,(x,y,k,a,l,d)=>x>=0&&x<=n&&y>=0&&y<=n&&int(k,10)&&a>=0&&a<=l&&l>0&&l<=5&&int(d,1));
  rows(s.props,n*n,6,(x,y,k,v)=>pos(x)&&pos(y)&&int(k,1)&&int(v,32));
  rows(s.homes,n*n,10,(x,y,i,l,c,p)=>pos(x)&&pos(y)&&int(i,count-1)&&int(l,4,1)&&int(c,14,1)&&int(p,14));
  rows(s.units,2048,12,(x,y,i,id,hp,m,r)=>pos(x)&&pos(y)&&int(i,count-1)&&int(id,1e8)&&int(m,4,1)&&int(r,3,1));
  rows(s.teams,count,10,(mana,o,m,p,x,y,wx,wy)=>int(mana,999)&&int(o,3)&&int(m,2,-1)&&faction(p)&&pos(x)&&pos(y)&&pos(wx)&&pos(wy));
  rows(s.sites,3,4,(owner,claim)=>faction(owner)&&faction(claim));
  check(s.teams.length===count&&s.sites.length===3);
}
