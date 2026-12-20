import {channel,codePattern,enabled} from "./channel.mjs";
const $=s=>document.querySelector(s);
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
function button(text,action){
  const b=node("button",text);b.type="button";b.onclick=action;return b;
}
const number=p=>"Player "+(p.slot+1);

export function openLobby(action,game){
  const dialog=$("#room-dialog"),title=$("#room-title"),body=$("#room-body"),note=$("#room-note");
  const exit=()=>location.replace("../../");
  let self,players=[],started=false,ended=false,disconnected=false;
  const requests=new Map();
  const net=channel({game:game.slug,gameVersion:game.version,control,frame:b=>{if(started&&!ended&&self.role==="guest")game.frame(b)},status,closed});
  const leave=()=>{net.leave();exit()};
  $("#room-exit").onclick=leave;
  dialog.oncancel=e=>e.preventDefault();
  dialog.showModal();
  function status(text){
    note.textContent=text;
    disconnected=true;
    if(started)game.wait(text);
  }
  function closed(reason){
    if(ended)return;
    ended=true;game.stop();
    title.textContent=started?"Match ended":"Room unavailable";
    note.textContent=({rejected:"The host declined your request.",removed:"The host removed you.",expired:"Your room or reconnect window expired.",host_left:"The host left the room.",host_closed:"The host closed the room.",capacity:"The match exceeded the relay limit.",started:"The match has already started."})[reason]||"Check the code and development network, then try again.";
    body.replaceChildren(...(started?[]:[button("Try again",()=>location.reload())]));
    $("#room-exit").onclick=exit;
    if(!dialog.open)dialog.showModal();
  }
  function render(){
    if(!self||started||ended)return;
    const host=self.role==="host",me=players.find(p=>p.playerId===self.playerId);
    title.textContent=host?"Your private room":"Ready your people";
    const invite=button(self.room.slice(0,4)+" "+self.room.slice(4),async()=>{
      try{await navigator.clipboard.writeText(self.room);note.textContent="Code copied"}catch{note.textContent="Share the eight characters above."}
    });
    invite.id="room-invite";invite.title="Copy room code";
    body.replaceChildren(invite);
    for(const p of players){
      const row=node("div",number(p)+(p===me?" · You":"")+(p.slot===0?" · Host":""));
      row.append(node("span",!p.connected?"Reconnecting":p.ready?"Ready":"Waiting"));
      if(host&&p!==me)row.append(button("Remove",()=>net.send("room.kick",{playerId:p.playerId})));
      body.append(row);
    }
    for(const id of requests.keys()){
      const row=node("div","Guest "+id.slice(1)+" requests entry");
      for(const [label,type] of [["Allow","room.accept"],["Decline","room.reject"]])
        row.append(button(label,()=>{requests.delete(id);net.send(type,{playerId:id});render()}));
      body.append(row);
    }
    const ready=host?button("Start match",()=>net.send("room.start")):
      button(me?.ready?"Cancel ready":"Ready",()=>net.send("room.ready",{ready:!me?.ready}));
    ready.disabled=disconnected||!me||host&&(players.length<2||players.some(p=>!p.ready||!p.connected));
    ready.id="room-ready";body.append(ready);
  }
  function control(m){
    if(ended)return;
    switch(m.type){
      case "room.created":case "room.joined":case "session.resumed":
        self=m;disconnected=false;
        note.textContent=self.role==="host"?"Tap the code to copy it. Approve only guests you expect.":"Ready up when you want to play.";
        break;
      case "room.request":{
        const token={};requests.set(m.requestId,token);
        setTimeout(()=>{if(requests.get(m.requestId)===token){requests.delete(m.requestId);render()}},29000);
        break;
      }
      case "room.updated":
        players=m.players.slice().sort((a,b)=>a.slot-b.slot);
        if(started){
          const away=players.find(p=>!p.connected);
          game.roster(players,away?number(away)+" disconnected · waiting up to 60s":"");
        }
        break;
      case "room.started":
        if(started)return;
        started=true;dialog.close();
        game.start(self,players,net,leave,(result,detail)=>{
          ended=true;title.textContent=result;note.textContent=detail;body.replaceChildren();
          $("#room-exit").onclick=leave;
          if(!dialog.open)dialog.showModal();
        });
        break;
      case "game.input":if(started&&self.role==="host")game.input(m.slot,m.payload);break;
      case "game.sync":if(started)game.sync();break;
      case "error":note.textContent="Action unavailable. Check the roster and try again.";break;
    }
    render();
  }
  if(!enabled||!window.CompressionStream||!window.DecompressionStream){
    closed("unavailable");note.textContent="Rooms require the LAN arcade and a current browser.";return;
  }
  if(action==="host"){
    title.textContent="Opening a room…";net.connect();return;
  }
  title.textContent="Join a room";
  note.textContent="Enter the eight characters shared by the host.";
  const form=node("form",""),fields=node("section",""),inputs=[];
  fields.id="room-digits";
  function fill(text,start){
    const chars=text.toUpperCase().replace(/[ -]/g,"");
    if(!/^[A-HJ-NP-Z2-9]+$/.test(chars)||chars.length+start>8)return;
    [...chars].forEach((c,i)=>inputs[start+i].value=c);
    inputs[Math.min(7,start+chars.length)].focus();
  }
  for(let i=0;i<8;i++){
    const input=document.createElement("input");inputs.push(input);fields.append(input);
    input.maxLength=1;input.required=true;input.autocomplete="off";input.spellcheck=false;
    input.setAttribute("aria-label","Character "+(i+1));input.onfocus=()=>input.select();
    input.onpaste=e=>{e.preventDefault();const s=e.clipboardData.getData("text").trim();fill(s,s.length>=8?0:i)};
    input.oninput=()=>{const s=input.value;input.value="";fill(s,i)};
    input.onkeydown=e=>{if(e.key==="Backspace"&&!input.value&&i)inputs[i-1].focus()};
  }
  const join=node("button","Request entry");join.id="room-ready";
  form.append(fields,join);body.append(form);inputs[0].focus();
  form.onsubmit=e=>{
    e.preventDefault();const code=inputs.map(n=>n.value).join("");
    if(!codePattern.test(code))return;
    form.remove();title.textContent="Waiting for approval";note.textContent="The host has 30 seconds to accept.";net.connect(code);
  };
}
