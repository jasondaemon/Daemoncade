import test from "node:test";
import assert from "node:assert/strict";
import {nickname,label,acceptPartyInput,canRestart,partyState,readParty} from "./party.mjs";

function party(size=2){
  return {players:Array.from({length:size},(_,slot)=>({slot,connected:true})),
    round:3,finished:false,names:new Map(),votes:new Set()};
}

test("optional Unicode names normalize before validation",()=>{
  assert.equal(nickname("   "),"");
  assert.equal(nickname("  Ｊose\u0301  "),"José");
  for(const name of ["O'Neil","阿明","Anne-Marie","Rae 2","123456789012"])assert.equal(nickname(name),name);
  for(const s of [null,5,{},[],true,"<svg>","＜img＞","a\nb","Bob\u202e","a\u200b","\u3164",
    "Host","Ｐlayer １","Admin","player-2","You","a  b","-a","a'","1234567890123"," ".repeat(100)])
    assert.equal(nickname(s),null);
});

test("names bind once to an approved, connected guest seat",()=>{
  const p=party(4);
  p.players[3].connected=false;
  for(const slot of [0,3,4,"1"])assert.equal(acceptPartyInput(p,slot,["name","Pat"]),false);
  for(const msg of [["name","Pat",0],["name",{}],["name","<b>"],["party",4,[]]])
    assert.equal(acceptPartyInput(p,1,msg),false);
  assert.ok(acceptPartyInput(p,1,["name","Pat"]));
  assert.equal(acceptPartyInput(p,1,["name","Ren"]),false);
  assert.ok(acceptPartyInput(p,2,["name","pat"]));
  assert.equal(label(p.names,1),"Pat #2");
  assert.equal(label(p.names,2),"pat #3");
  assert.equal(label(p.names,0),"Player 1");
});

test("all present guests must opt in for the completed round",()=>{
  const p=party(20);
  const vote=slot=>acceptPartyInput(p,slot,["vote",3,true]);
  assert.equal(vote(1),false);
  p.finished=true;
  assert.equal(acceptPartyInput(p,1,["vote",2,true]),false);
  assert.equal(acceptPartyInput(p,1,["vote",3,1]),false);
  for(let i=1;i<20;i++){
    assert.equal(canRestart(p),false);
    assert.ok(vote(i));
    assert.equal(vote(i),false);
  }
  assert.ok(canRestart(p));
  assert.equal(readParty(partyState(p),p,true).votes.size,19);
  p.players[5].connected=false;
  assert.equal(canRestart(p),false);
  p.players.splice(5,1);
  assert.ok(canRestart(p));
  p.players.length=1;
  assert.equal(canRestart(p),false);
});

test("guests reject malformed rosters and unsolicited, skipped or stale rounds",()=>{
  const p=party();
  const state=partyState(p);
  for(const row of [[0,"",false],[1,"<script>",false],[1," Joe",false],[1,"","1"],[1,"",false,2]])
    assert.equal(readParty(["party",3,[state[2][0],row]],p,true),null);
  assert.equal(readParty(["party",3,[]],p,true),null);
  state[1]=4;
  assert.equal(readParty(state,p,true),null);
  p.finished=true;
  assert.equal(readParty(state,p,false),null);
  assert.equal(readParty(state,p,true).round,4);
  for(const round of [2,5,"4"])assert.equal(readParty(["party",round,state[2]],p,true),null);
});
