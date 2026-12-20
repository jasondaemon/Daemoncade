import test from "node:test";
import assert from "node:assert/strict";
import {readName,saveName,recordRound,roomRecord} from "./profile.mjs";

function useStorage(t) {
  const data = new Map();
  const old = Object.getOwnPropertyDescriptor(globalThis,"localStorage");
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem:key=>data.get(key)??null,
    setItem:(key,value)=>data.set(key,value),
    removeItem:key=>data.delete(key)
  }});
  t.after(()=>old?Object.defineProperty(globalThis,"localStorage",old):delete globalThis.localStorage);
  return data;
}

test("profile normalizes edits and treats browser data as untrusted",t=>{
  const data=useStorage(t);
  assert.ok(saveName("  Zoë "));
  assert.equal(saveName("<svg>"),false);
  assert.equal(readName(),"Zoë");
  data.set("daemoncade.name.v1","\u202eAlex");
  assert.equal(readName(),"");
  assert.ok(saveName(""));
  assert.equal(data.size,0);
});

test("records survive renames and stay separate by game",t=>{
  const data=useStorage(t);
  saveName("Jo");
  for(const result of ["win","win","draw","loss"])assert.ok(recordRound("meddle",result));
  assert.equal(recordRound("meddle","left"),false);
  assert.ok(recordRound("another","loss"));
  saveName("Sam");
  assert.deepEqual(roomRecord("meddle"),{win:2,loss:1,draw:1});
  assert.deepEqual(roomRecord("another"),{win:0,loss:1,draw:0});
  assert.equal(data.size,3);
  data.set("daemoncade.rooms.v1.meddle",'{"win":"5","loss":0,"draw":0}');
  assert.deepEqual(roomRecord("meddle"),{win:0,loss:0,draw:0});
});

test("blocked storage never prevents playing",t=>{
  useStorage(t);
  Object.defineProperty(globalThis,"localStorage",{configurable:true,get(){throw Error("denied")}});
  assert.equal(readName(),"");
  assert.equal(saveName("Pat"),false);
  assert.equal(recordRound("meddle","win"),false);
});
