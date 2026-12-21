import {events} from "./tour.js?v=7";
export const DEFAULT_TRACK_ID="alpine-sprint";
const ALPINE_MEDALS=Object.freeze([{name:"APEX",time:48,color:0x55efff},{name:"GOLD",time:60,color:0xffd454},{name:"SILVER",time:75,color:0xd6e2ec},{name:"BRONZE",time:95,color:0xd58b55},{name:"ROOKIE",time:120,color:0x79d987}]);
const SUMMIT_MEDALS=Object.freeze([{name:"APEX",time:105,color:0x55efff},{name:"GOLD",time:130,color:0xffd454},{name:"SILVER",time:155,color:0xd6e2ec},{name:"BRONZE",time:180,color:0xd58b55},{name:"ROOKIE",time:210,color:0x79d987}]);
const HARBOR_MEDALS=Object.freeze([{name:"APEX",time:145,color:0x55efff},{name:"GOLD",time:160,color:0xffd454},{name:"SILVER",time:180,color:0xd6e2ec},{name:"BRONZE",time:205,color:0xd58b55},{name:"ROOKIE",time:235,color:0x79d987}]);
const SKYLINE_MEDALS=Object.freeze([{name:"APEX",time:155,color:0x55efff},{name:"GOLD",time:180,color:0xffd454},{name:"SILVER",time:210,color:0xd6e2ec},{name:"BRONZE",time:245,color:0xd58b55},{name:"ROOKIE",time:285,color:0x79d987}]);
const tracks=[
  {id:DEFAULT_TRACK_ID,name:"Alpine Sprint",description:"The original elevated stadium time attack.",difficulty:"INTERMEDIATE",courseVersion:1,storage:{pb:"apex-run:pb:v9",replay:"apex-run:replay:v10"},replayVersion:10,replayBounds:300,replayHz:30,replayMaxSeconds:300,checkpointCount:4,medals:ALPINE_MEDALS,status:"playable"},
  {id:"summit-circuit",name:"Summit Circuit",description:"A varied advanced time attack with a narrow paddock slalom, reservoir jump, physical stunt loop and three-apex descent.",difficulty:"ADVANCED",courseVersion:2,medalsProvisional:true,storage:{pb:"apex-run:track:summit-circuit:pb:v9",replay:"apex-run:track:summit-circuit:replay:v10"},replayVersion:10,replayBounds:760,replayHz:15,replayMaxSeconds:900,checkpointCount:7,medals:SUMMIT_MEDALS,status:"playable"},
  {id:"harbor-run",name:"Harbor Run",description:"A coastal-industrial sprint through dockside esses, a channel jump, crane causeways and a technical breakwater finish.",difficulty:"EXPERT",courseVersion:2,medalsProvisional:true,storage:{pb:"apex-run:track:harbor-run:pb:v2",replay:"apex-run:track:harbor-run:replay:v2"},replayVersion:2,replayBounds:900,replayHz:15,replayMaxSeconds:720,checkpointCount:9,medals:HARBOR_MEDALS,status:"playable"},
  {id:"skyline-gauntlet",name:"Skyline Gauntlet",description:"A high-altitude stunt course with three jumps, stacked shelf roads, a corkscrew climb and a physical vertical loop.",difficulty:"EXTREME",courseVersion:1,storage:{pb:"apex-run:track:skyline-gauntlet:pb:v1",replay:"apex-run:track:skyline-gauntlet:replay:v1"},replayVersion:1,replayBounds:1100,replayHz:15,replayMaxSeconds:900,checkpointCount:8,medals:SKYLINE_MEDALS,status:"playable"},
];
export const TRACK_CATALOG=Object.freeze(tracks.map(track=>Object.freeze({...track,storage:Object.freeze({...track.storage}),medals:track.medals})));
export function resolveTrack(trackId=DEFAULT_TRACK_ID){return events.find(t=>t.id===trackId)||TRACK_CATALOG.find(track=>track.id===trackId)||TRACK_CATALOG[0]}
export function trackStorageKeys(trackId=DEFAULT_TRACK_ID){return resolveTrack(trackId).storage}
export function validTrackId(value){return typeof value==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)&&[...events,...TRACK_CATALOG].some(track=>track.id===value)}
export function requestedTrackId(search=globalThis.location?.search||""){try{const value=new URLSearchParams(search).get("track");return validTrackId(value)?value:DEFAULT_TRACK_ID}catch{return DEFAULT_TRACK_ID}}
export function activeTrack(search){return resolveTrack(requestedTrackId(search))}
