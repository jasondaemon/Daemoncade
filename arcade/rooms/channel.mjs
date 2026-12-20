import {Client} from "./colyseus.js";
import {isRoomOrigin} from "./environment.mjs?v=multiplayer-1";

import {codePattern} from "./invite.mjs";
export const enabled=isRoomOrigin(location.origin);

const magic=0x44435231;

// One independently decodable state per update. No partial snapshots or
// growing send queue. A missed frame is superseded by the next one.
export function channel({game,gameVersion,maxPlayers,control,frame,status,closed,remember=()=>{},forget=()=>{}}) {
  const options={v:1,game,gameVersion};
  let socket,identity,seq=0,attempt=0,deadline=0,timer,done=false;
  const send=(type,fields={})=>{
    if(!done&&socket?.connection.isOpen)socket.send("control",{v:1,type,...fields});
  };
  function finish(reason){
    if(done)return;
    done=true;clearTimeout(timer);identity=null;forget();
    socket?.leave();socket=null;
    closed(reason);
  }
  function retry(){
    if(done)return;
    socket=null;
    if(!identity)return finish("unavailable");
    if(!deadline)deadline=Date.now()+58000;
    if(Date.now()>=deadline)return finish("expired");
    status("Connection lost · reconnecting…");
    timer=setTimeout(()=>connect(identity.room,true),Math.min(8500,1200*2**attempt++));
  }
  async function connect(code,resume=false){
    if(!enabled||done||code&&!codePattern.test(code))return finish("unavailable");
    try{
      const client=new Client(location.origin+"/ws");
      const room=code?await client.joinById(code,resume?{...options,resume:true}:options):
        await client.create("private",{...options,maxPlayers});
      if(done){room.leave();return}
      socket=room;seq=0;
      room.reconnection.enabled=false;
      room.onLeave(()=>{if(socket===room)retry()});
      room.onError(()=>{if(socket===room)room.leave()});
      room.onMessage("control",m=>{
        if(done||socket!==room||m.v!==1)return;
        if(m.type==="room.closed")return finish(m.reason);
        if(m.type==="room.pending"){
          if(resume)send("session.resume",{resumeToken:identity.resumeToken});
          else send("room.join");
          return;
        }
        if(m.type==="error"&&resume&&deadline){room.leave();return}
        if(["room.created","room.joined","session.resumed"].includes(m.type)){
          identity={room:m.room,resumeToken:m.resumeToken};
          remember(m);
          deadline=attempt=0;
          const {resumeToken,...safe}=m;
          control(safe);return;
        }
        control(m);
      });
      room.onMessage("binary",b=>{
        if(socket!==room||done||!(b instanceof Uint8Array)||b.length<25||b.length>32792)return;
        const d=new DataView(b.buffer,b.byteOffset,b.byteLength);
        if(d.getUint32(0)===magic&&d.getUint32(4)===0x0100ff00&&!d.getUint32(8)
           &&d.getUint32(16)===b.length-24&&!d.getUint32(20))frame(b.slice(24));
      });
    }catch{retry()}
  }
  return {
    connect,send,
    resume(saved){identity={room:saved.room,resumeToken:saved.resumeToken};deadline=Math.min(saved.expiresAt,Date.now()+58000);connect(saved.room,true)},
    suspend(){done=true;clearTimeout(timer);socket?.leave();socket=null},
    state(payload){send("game.state",{seq:++seq,payload})},
    snapshot(target,payload){send("game.snapshot",{seq:++seq,target,payload})},
    input(payload){send("game.input",{seq:++seq,payload})},
    publish(bytes){
      if(!socket?.connection.isOpen||socket.connection.transport.ws.bufferedAmount>65536)return;
      if(!bytes.length||bytes.length>32768)return finish("capacity");
      const b=new Uint8Array(24+bytes.length),d=new DataView(b.buffer);
      d.setUint32(0,magic);d.setUint32(4,0x0100ff00);
      d.setUint32(12,++seq);d.setUint32(16,bytes.length);
      b.set(bytes,24);socket.sendBytes("binary",b);
    },
    leave(){send("room.leave");finish("left")}
  };
}
