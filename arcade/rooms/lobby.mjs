import {readName,saveName,recordRound} from "../profile.mjs";
import {codePattern,consumeInvite,inviteURL,shareInvite} from "./invite.mjs";
import {channel,enabled} from "./channel.mjs?v=resume-1";
import {readSessions,saveSession,removeSession} from "./sessions.mjs?v=r54";
import {nickname,label,acceptPartyInput,canRestart,partyState,readParty} from "./party.mjs";
const $=s=>document.querySelector(s);
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
function button(text,action){
  const b=node("button",text);b.type="button";b.onclick=action;return b;
}

export function openLobby(action,game){
  let storage;try{storage=sessionStorage}catch{}
  const navigation=performance.getEntriesByType("navigation")[0]?.type;
  const resuming=location.hash==="#resume"||["reload","back_forward"].includes(navigation)&&readSessions(storage).some(r=>r.game===game.slug&&r.role===(action==="host"?"host":"guest"));
  const saved=resuming?readSessions(storage).find(r=>r.game===game.slug&&r.gameVersion===game.version):null;
  if(resuming)history.replaceState(null,"",location.pathname+location.search);
  let credentials,restorePending=false,restoring=false;
  const invited=enabled&&action==="join"&&consumeInvite(location,history);
  const dialog=$("#room-dialog"),title=$("#room-title"),body=$("#room-body"),note=$("#room-note");
  const exit=()=>location.replace(game.arcadePath??"../../");
  let recordedRound=saved?.recordedRound??0;
  let self,started=false,ended=false,disconnected=false,optedIn=false,pendingUpdate;
  const party={names:new Map(),votes:new Set(),round:1,players:[],finished:false};
  const host=()=>self?.role==="host";
  const display=slot=>label(party.names,slot);
  const requests=new Map();
  const net=channel({game:game.slug,gameVersion:game.version,maxPlayers:game.maxPlayers,control,
    remember(m){credentials=m;remember()},
    forget(){if(credentials)removeSession(storage,game.slug,credentials.room);else if(saved)removeSession(storage,game.slug,saved.room)},
    frame:b=>{if(started&&!ended&&!party.finished&&!host())game.frame(b)},status,closed});
  function remember(leaving=false){
    if(!credentials||ended)return;
    try{
      const checkpoint=started&&(host()||game.guestCheckpoint)?game.checkpoint?.():saved?.checkpoint||null;
      // Do not offer a host resume without its authoritative game state.
      if(started&&host()&&checkpoint==null){removeSession(storage,game.slug,credentials.room);return;}
      const stored=saveSession(storage,{...credentials,game:game.slug,gameVersion:game.version,
        expiresAt:leaving?Math.min(credentials.expiresAt,Date.now()+58000):credentials.expiresAt,
        round:party.round,recordedRound,names:[...party.names],finished:party.finished,checkpoint});
      if(!stored)removeSession(storage,game.slug,credentials.room);
    }catch{}
  }
  const hide=()=>{removeEventListener("pagehide",hide);remember(true);net.suspend()};
  const show=e=>{if(e.persisted)location.replace(location.pathname+location.search+"#resume")};
  addEventListener("pagehide",hide);addEventListener("pageshow",show);
  const leave=()=>{net.leave();exit()};
  const field=node("label","Display name · optional"),input=document.createElement("input");
  const hint=node("span","");hint.hidden=true;
  field.id="room-profile";input.id="room-name";input.placeholder="Up to 12 characters";
  input.value=readName();input.autocomplete="off";input.spellcheck=false;input.maxLength=24;
  hint.id="name-hint";hint.setAttribute("role","status");input.setAttribute("aria-describedby",hint.id);
  field.append(input,hint);body.before(field);
  function valid(){
    const ok=nickname(input.value)!==null;
    input.setAttribute("aria-invalid",String(!ok));
    hint.hidden=ok;
    hint.textContent=ok?"":
      "Use 1–12 letters or digits with single spaces, hyphens or apostrophes. Role names are reserved.";
    if(!ok)input.focus();
    return ok;
  }
  input.oninput=()=>{if(input.getAttribute("aria-invalid")==="true")valid()};
  $("#room-exit").onclick=leave;
  dialog.oncancel=e=>e.preventDefault();
  dialog.showModal();
  function status(text){
    note.textContent=text;disconnected=true;
    if(started)game.wait(text);
    render();
  }
  function closed(reason){
    if(ended)return;
    ended=true;removeEventListener("pagehide",hide);removeEventListener("pageshow",show);game.stop();clearTimeout(pendingUpdate);
    field.remove();$("#room-rules").hidden=true;party.names.clear();input.value="";
    title.textContent=started?"Room closed":"Room unavailable";
    note.textContent=({player_left:"A player left the game. The room has been cleared.",rejected:"The host declined your request.",removed:"The host removed you.",expired:"Your room or reconnect window expired.",host_left:"The host left the room.",host_closed:"The host closed the room.",capacity:"The match exceeded the relay limit.",started:"The match has already started."})[reason]||"Check the room code and your connection, then try again.";
    body.replaceChildren(...(started?[]:[button("Try again",()=>location.reload())]));
    $("#room-exit").onclick=exit;
    if(!dialog.open)dialog.showModal();
  }
  function rosterRow(p,state){
    const row=node("div","");
    const name=node("b",display(p.slot));
    name.dir="auto";
    row.append(name,p.slot===0?" · Host":p.slot===self.slot?" · You":"",node("span",p.connected?state:"Reconnecting"));
    body.append(row);
    return row;
  }
  function showResults(){
    body.replaceChildren();
    for(const p of party.players)rosterRow(p,p.slot===0?"Hosting":party.votes.has(p.slot)?"Ready":"Waiting");
    const enough=party.players.length>=(game.minPlayers??2);
    const ready=button(host()?"Start rematch":optedIn?"Ready for rematch":"Rematch",()=>{
      if(host()){
        if(!canRestart(party))return;
        party.round++;
        party.votes.clear();
        begin();
      }else{
        optedIn=true;
        net.input(["vote",party.round,optedIn]);
        showResults();
      }
    });
    ready.id="room-rematch";
    ready.disabled=disconnected||optedIn||!enough||(host()&&!canRestart(party));
    body.append(ready);
    if(!disconnected)note.textContent=!enough?"No opponents left in this room.":host()?
      "Start another game when everyone is ready. Same room and code.":optedIn?
      "Ready for another round. Waiting for the host.":"Choose Rematch to stay with this group.";
  }
  function shareControls(){
    const url=inviteURL(location,self.room);
    const group=node("section","");
    group.id="room-sharing";
    async function share(copyOnly){
      const result=await shareInvite(url,navigator,copyOnly);
      if(ended||started||!group.isConnected)return;
      if(result==="copied")note.textContent="Room link copied. Paste it into a private message.";
      if(result==="manual"){
        const link=group.querySelector("input")||document.createElement("input");
        link.readOnly=true;link.value=url;
        link.setAttribute("aria-label","Private room link");
        group.append(link);link.focus();link.select();
        note.textContent="Copy the selected link and send it privately.";
      }
    }
    const native=typeof navigator.share==="function";
    const send=button(native?"Share room":"Copy room link",()=>share(false));
    send.id="room-share";group.append(send);
    if(native)group.append(button("Copy link",()=>share(true)));
    body.append(group);
  }
  function render(){
    if(!self||ended)return;
    if(party.finished)return showResults();
    if(started)return;
    const players=party.players,me=players.find(p=>p.playerId===self.playerId);
    title.textContent=host()?"Your private room":"Get ready";
    input.disabled=!host()&&!!me?.ready;
    const invite=button(self.room.slice(0,4)+" "+self.room.slice(4),async()=>{
      try{await navigator.clipboard.writeText(self.room);note.textContent="Code copied"}catch{note.textContent="Share the eight characters above."}
    });
    invite.id="room-invite";invite.title="Copy room code";
    body.replaceChildren(invite);
    if(host())shareControls();
    for(const p of players){
      const row=rosterRow(p,p.ready?"Ready":"Waiting");
      if(host()&&p!==me)row.append(button("Remove",()=>net.send("room.kick",{playerId:p.playerId})));
    }
    for(const id of requests.keys()){
      const row=node("div","Guest "+id.slice(1)+" requests entry");
      for(const [text,type] of [["Allow","room.accept"],["Decline","room.reject"]])
        row.append(button(text,()=>{requests.delete(id);net.send(type,{playerId:id});render()}));
      body.append(row);
    }
    const ready=button(host()?(game.startLabel||"Start match"):me?.ready?"Cancel ready":"Ready",()=>{
      if((host()||!me.ready)&&!valid())return;
      if(host())net.send("room.start");
      else net.send("room.ready",{ready:!me.ready});
    });
    ready.disabled=disconnected||!me||host()&&(players.length<(game.minPlayers??2)||players.some(p=>!p.ready||!p.connected));
    ready.id="room-ready";body.append(ready);
  }

  // The relay stays in playing mode between rounds. It authenticates all
  // senders and owns the membership list for the entire room lifetime.
  function broadcast(){
    if(game.moderated)return;
    clearTimeout(pendingUpdate);pendingUpdate=null;
    if(host()&&!ended&&!disconnected)net.state(partyState(party));
  }
  function changed(){
    if(!party.finished)game.names();
    render();
    if(host()&&!pendingUpdate)pendingUpdate=setTimeout(broadcast,180);
  }
  function announce(){
    if(game.moderated)return;
    if(host())broadcast();
    else{
      net.input(["name",party.names.get(self.slot)||""]);
      if(party.finished&&optedIn)net.input(["vote",party.round,true]);
    }
  }
  function begin(){
    if(started)game.stop();
    started=true;party.finished=false;optedIn=false;
    field.remove();dialog.close();
    const round=party.round;
    if(host())broadcast();
    const transport={
      round,resuming:restoring,display,
      ...(game.moderated?{command:net.input,name:party.names.get(self.slot)||""}:{}),
      record(outcome,match=round){
        if(game.moderated&&Number.isSafeInteger(match)&&match>0){
          if(ended||recordedRound>=match)return false;
          recordedRound=match;recordRound(game.slug,outcome);remember();return true;
        }
        if(ended||party.round!==round||recordedRound===round||(saved?.finished&&round===saved.round))return false;
        recordedRound=round;
        recordRound(game.slug,outcome);
        return true;
      },
      publish:net.publish,leave:net.leave,
      state:value=>net.state(["play",round,value]),
      privateState(slot,value){
        const player=party.players.find(p=>p.slot===slot&&p.connected);
        if(host()&&player&&slot!==0)net.snapshot(player.playerId,["private",round,value]);
      },
      input:cmd=>net.input(["move",round,cmd])
    };
    try{game.start(self,party.players,transport,leave,(result,summary,outcome)=>{
      if(ended||party.finished||party.round!==round)return;
      transport.record(outcome);
      party.finished=true;
      title.textContent=result;
      $("#room-rules").textContent="Round "+round+" · "+summary;
      $("#room-exit").textContent=host()?"End room":"Leave room";
      render();
      if(!dialog.open)dialog.showModal();
    },restoring?saved?.checkpoint:null)}catch{net.leave();return}
    restoring=false;
  }
  function control(m){
    if(ended)return;
    switch(m.type){
      case "room.created":case "room.joined":case "session.resumed":
        self=m;disconnected=false;
        if(m.type==="session.resumed"&&!started&&saved){
          restorePending=m.started;restoring=true;
          party.round=Number.isSafeInteger(saved.round)&&saved.round>0?saved.round:1;
          for(const entry of saved.names||[])if(Array.isArray(entry)&&Number.isInteger(entry[0])&&nickname(entry[1])===entry[1])party.names.set(...entry);
        }
        if(started)announce();
        else note.textContent=host()?"":"Ready up when you want to play.";
        break;
      case "room.request":{
        const token={};requests.set(m.requestId,token);
        setTimeout(()=>{if(requests.get(m.requestId)===token){requests.delete(m.requestId);render()}},29000);
        break;
      }
      case "room.updated":{
        const wasAway=party.players.some(p=>!p.connected);
        party.players=m.players.slice().sort((a,b)=>a.slot-b.slot);
        if(restorePending){
          restorePending=false;
          if(host()&&saved?.checkpoint==null){net.leave();return}
          begin();
          if(host()){broadcast();game.sync()}else announce();
        }
        for(const slot of party.names.keys())if(!party.players.some(p=>p.slot===slot))party.names.delete(slot);
        if(started){
          const away=party.players.find(p=>!p.connected);
          game.roster(party.players,away?display(away.slot)+" disconnected · waiting up to 60s":"");
          if(!away&&wasAway)announce();
          else if(host())broadcast();
        }
        break;
      }
      case "room.started":
        if(started)return;
        party.names.set(self.slot,nickname(input.value)||"");
        saveName(input.value);
        input.value="";
        begin();
        if(!host())announce();
        break;
      case "caption.view": if(started&&game.slug==="caption-chaos")game.view(m.payload);return;
      case "creek.view":if(started&&game.slug==="hollow-creek")game.view(m.payload);return;
      case "game.input":{
        if(!started||!host()||!Array.isArray(m.payload))return;
        const voting = !party.finished && game.awaitingRematch?.() ? {...party,finished:true} : party;
        if(acceptPartyInput(voting,m.slot,m.payload))changed();
        else if(!party.finished&&m.payload.length===3&&m.payload[0]==="move"&&m.payload[1]===party.round)
          game.input(m.slot,m.payload[2]);
        return;
      }
      case "game.snapshot":
      case "game.state":{
        if(!started||host())return;
        const data=m.payload;
        const direct=m.type==="game.snapshot";
        if(Array.isArray(data)&&data.length===3&&data[0]===(direct?"private":"play")&&data[1]===party.round&&!party.finished){
          if(direct)game.privateState?.(data[2]);else game.state?.(data[2]);
          return;
        }
        if(direct)return;
        const next=readParty(data,party,optedIn);
        if(!next)return;
        next.names.set(self.slot,party.names.get(self.slot));
        const restart=next.round!==party.round;
        Object.assign(party,next);
        if(restart)begin();else changed();
        return;
      }
      case "game.sync":if(started){broadcast();game.sync()}return;
      case "error":note.textContent="Action unavailable. Check the roster and try again.";break;
    }
    render();
  }
  if(!enabled||game.compressed&&(!window.CompressionStream||!window.DecompressionStream)){
    closed("unavailable");note.textContent="Open rooms from the arcade using a current browser.";return;
  }
  if(resuming){
    if(!saved){closed("expired");return}
    title.textContent="Rejoining your game…";net.resume(saved);return;
  }
  if(action==="host"){
    title.textContent="Opening a room…";net.connect();return;
  }
  function requestEntry(code){
    body.replaceChildren();
    title.textContent="Waiting for approval";
    note.textContent="The host has 30 seconds to accept.";
    net.connect(code);
  }
  if(invited){
    if(document.prerendering){
      document.addEventListener("prerenderingchange",()=>requestEntry(invited),{once:true});
    }else requestEntry(invited);
    return;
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
    if(!valid()||!codePattern.test(code))return;
    requestEntry(code);
  };
}
