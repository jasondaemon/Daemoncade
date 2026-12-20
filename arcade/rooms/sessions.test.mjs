import test from 'node:test';
import assert from 'node:assert/strict';
import {SESSION_KEY,readSessions,saveSession,removeSession,resumeURL} from './sessions.mjs';
const store=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}};
const row=(game='checkers')=>({game,room:'ABCDEFGH',resumeToken:'a'.repeat(43),role:'guest',gameVersion:'1.1.0',expiresAt:Date.now()+58000,checkpoint:null});
test('sessions survive page navigation, rotate credentials and clear only their own room',()=>{
 const s=store(),a=row();assert.ok(saveSession(s,a));assert.deepEqual(readSessions(s),[a]);
 const b={...a,resumeToken:'b'.repeat(43)};saveSession(s,b);saveSession(s,row('chess'));
 assert.equal(readSessions(s).length,2);assert.equal(readSessions(s).find(r=>r.game==='checkers').resumeToken,b.resumeToken);
 removeSession(s,'checkers','ZZZZZZZZ');assert.equal(readSessions(s).length,2);
 removeSession(s,'checkers',a.room);assert.deepEqual(readSessions(s).map(r=>r.game),['chess']);
});
test('expiry, malformed storage, unsafe routes and unavailable storage fail closed',()=>{
 const s=store();saveSession(s,row());assert.deepEqual(readSessions(s,Date.now()+60000),[]);
 for(const value of ['oops','{}','null',JSON.stringify([{...row(),game:'../../evil'}]),JSON.stringify([{...row(),resumeToken:'bad'}])]){
  s.setItem(SESSION_KEY,value);assert.deepEqual(readSessions(s),[]);
 }
 assert.deepEqual(readSessions(undefined),[]);assert.equal(saveSession(undefined,row()),false);
 assert.equal(resumeURL({...row(),game:'../../evil'}),null);
});
test('resume links include no credentials or invitation codes',()=>{
 for(const role of ['host','guest']){
  const r={...row(),role};const url=resumeURL(r);
  assert.equal(url,`games/checkers/?room=${role==='host'?'host':'join'}#resume`);
  assert.ok(!url.includes(r.resumeToken));assert.ok(!url.includes(r.room));
 }
});
