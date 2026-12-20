import {miracles,field,cleansing,fissure,warded} from "./divinity.mjs?v=gold1";
import {recordResult,renderRecords} from "./records.mjs?v=gold1";
import {campaign,modes,daily,difficulties,objectives,contest,supportField,freshStats,clock} from "./reign.mjs?v=gold1";
import {realmStarts,rollingHills,navigatorFor} from "./realms.mjs?v=2";
import {ground,rise,paintPlot} from "./relief.mjs?v=hills1";
import { advanceDwelling, alertAction, applyFollowerCasualty, applyLandmarkShaping, applySettlementSupport, awardBandExperience, bandSize, bandTier, captureDwelling, chooseLocalFightTarget, chooseReachableRivalTarget, chooseRivalTarget, clusterFollowerGroups, diagonalStepClear, dwellingGrowthInterval, dwellingVeteranExperience, findTerrainPath, followerAnimationFrame, followerGroupStatus, followerMaximumHealth, followerReadout, isValidGameSave, landmarkBlocksPath, landmarkBlocksSettlementSite, landmarkPathPenalty, landmarkPlacementClear, manaIncome, matchVariantRule, mergeFollowerBands, multiFactionOutcome, nearestSafeTile, nextInspectable, nextWorldIndex, onboardingDecision, operationAvailability, placeWorldLandmarks, populationOf, powerAffectedCells, recoverFollowerHealth, releaseForReckoning, resolveCombatTick, restoreEventHistory, rivalDoctrineAt, seededRandom, separatedFactionStarts, separatedStarts, SETTLEMENT_STAGES, settlementPlotsOverlap, settlementReadout, settlementSiteClear, settlementStageForSupport, terrainHazardDamage, terrainShapePlan, viableRouteCells, withdrawDwellingVeteran, windscarHeight, worldRule } from "./rules.mjs?v=reign1";
import { chooseReckoningLoss, reckoningClock, advanceReckoning, drawDuelOpponent, rosterIds, savedRoster, RIVAL_PLANS } from "./faction-state.mjs?v=gold1";
import { advanceFoodEconomy, boundedFarmRoute, boundedGridPath, causewayCells, causewayDeckCells, chooseFarmForWorker, createEconomy, frontierRenderScale, frontierSaveCompatible, generateNodes, harvest, oceanChannels, purchaseUpgradePath, refreshFarmBatch, resourceForJob, revealFog, validEconomySave, workerJob } from "./frontier-economy.mjs?v=20261107-11";
import { terminalOutcome } from "./rules.mjs?v=reign1";
import { cueAllowed, effectiveMusicVolume, musicRequestCurrent } from "./music-state.mjs?v=20261108-2";
import { resolveSeason, sceneryCell, SEASON_THEMES, winterSnowMaskAlpha, winterTerrainMaterial } from "./seasons.mjs?v=20261108-5";
import { upperTerrainPolygon } from "./terrain-materials.mjs?v=20261108-1";
import { terrainFaceDepth, terrainFacePlane, terrainMaterialFaces } from "./terrain-face-renderer.mjs?v=2";
import { buildTerrainCoverageMask } from "./terrain-coverage.mjs?v=2";
import { normalizePopulousTerrain, populousTerrainShapePlan } from "./terrain-model.mjs?v=1";
import { terrainMeshFaces } from "./terrain-mesh.mjs?v=2";
import { pickAccessibleTerrainCorner, pickVisibleTerrainHit, resolveCommittedTerrainCorner, terrainDragThreshold, touchTerrainCommit } from "./terrain-picking.mjs?v=3";

(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const canvas = $("#world");
  let ctx = canvas.getContext("2d");
  const overview=$("#overview"),overviewCtx=overview.getContext("2d");
  // The abandoned Frontier prototype is deliberately unreachable. Supported
  // play is always the original two-faction Meddle rules at a chosen map size.
  const frontierTestMode=false,longRealmTestMode=false;
  const perfTestMode=new URLSearchParams(location.search).has("perfTest");
  const SUPPORTED_MAP_SIZES=Object.freeze([34,54,74,170]);
  let priority="",N=34,rivals=1,courts={},navigation=null;
  const council=()=>roster.slice(1);
  const realmPopulations=()=>Object.fromEntries(activeFactionDefs().map(({id})=>[id,population(id)]));
  const activeIds=()=>roster.map(d=>d.id);
  const travelScale=()=>N===170?1.5:N>=74?1:N===54?.9:1;
  const COST = { ...Object.fromEntries(Object.entries(miracles).map(([id,p])=>[id,p.cost])), raise: 8, lower: 8, beacon: 45, quake: 140, bog: 210, champion: 300, flood: 360, volcano: 520, armageddon: 580 };
  const POWER_INFO={...miracles,quake:{name:"Quake",area:"7×7 possible joints · 22 random strikes · hazards ≤3.6",preview:"7×7 possible · 22 random",summary:"shatters random terrain and leaves stone"},bog:{name:"Bog",area:"21-tile curse",summary:"curses 21 nearby tiles"},volcano:{name:"Volcano",area:"3.5 peak/evacuation · scenery 3.8",preview:"peak 3.5 · scenery 3.8",summary:"raises a peak, clears scenery, and leaves rubble"},champion:{name:"Champion",summary:"transforms your leader immediately"},flood:{name:"Deluge",summary:"raises global water immediately"},armageddon:{name:"Reckoning",summary:"begins the global final battle"}};
  // Each browser renders its own people in cyan. On the wire, indexes are
  // always in the original seat order, even after another player leaves.
  let match=null;
  const netEffects=["hit","blessing","earth","wave","quake","volcano","blight","merge","rift","renew","ward"];
  const netColors=["#f4d36b","#ffe78a","#ffe999","#acebff","#e8a45d","#ff8b46","#d18fea","#59ddd2","#ffa36f","#8df6a2","#9fdfff"];
  const guest=()=>match&&match.index!==0;
  const seats=["player","rival","rival2","rival3"];
  function indexOfTeam(id){
    const index=seats.indexOf(id);
    return !match?index:index===0?match.index:index===match.index?0:index;
  }
  function localTeam(i){return seats[indexOfTeam(seats[i])]||null}
  function teamCommand(id){
    if(id==="player")return {order,priority,marchIndex,beacon,mana};
    return courts[id];
  }
  function requestMove(...input){
    if(!guest())return false;
    if(!match.wait&&!match.remotePaused&&!over&&population("player"))match.net.input(input);
    else showFocusCue("Waiting for the host or spectating");
    return true;
  }
  function remoteInput(slot,cmd){
    const m=match,i=m.slots.indexOf(slot);
    if(i<1||over||paused||m.wait||!m.api.legal(cmd,N,m.slots.length))return;
    const id=seats[i],team=courts[id];
    if(!population(id)||performance.now()<(team.nextInput||0))return;
    team.nextInput=performance.now()+45;
    const [kind,x,y,r]=cmd;
    if(kind===0){
      team.order=m.api.orders[x];team.marchIndex=y<0?null:y;team.priority=r===i?"":seats[r]||"";
      for(const p of people)if(p.faction===id){p.retarget=0;p.working=p.scouting=p.surveying=false}
    }else if(kind===1)consolidateFaction(id);
    else if(kind===2)roadTo(control.sites[x],id);
    else if(kind===3||kind===4){
      if(team.mana>=8&&hasInfluence(x,y,id)&&shape({x,y},kind===3?1:-1,id))team.mana-=8;
    }else if(kind===5){
      if(team.mana>=COST.beacon&&dry(x,y)&&!landmarks.some(l=>Math.floor(l.x)===x&&Math.floor(l.y)===y)){
        team.beacon={x:x+.5,y:y+.5};team.mana-=COST.beacon;
      }
    }else usePower(m.api.spells[kind-6],{x,y},id,r);
  }
  const rounded=v=>Math.round(v*100)/100;
  function projectWorld(){
    const idx=id=>seats.indexOf(id);
    return {
      v:1,round:match.net.round,seed:worldSeed,time:Math.round(simElapsed*1000),water,paused,end:match.end,
      land:heights.map(row=>row.join("")).join(""),
      bogs:[...bogs].map(key=>{const [x,y]=key.split(",").map(Number);return y*N+x}),
      props:landmarks.map(l=>[rounded(l.x),rounded(l.y),+(l.type==="rock"),l.variant||0,+!!l.scar,+!!l.raisedForClearance]),
      effects:battleFx.filter(f=>netEffects.includes(f.type)).slice(-48).map(f=>[
        rounded(f.x),rounded(f.y),netEffects.indexOf(f.type),rounded(f.age),rounded(f.life),
        f.type==="rift"&&f.cells?.some(c=>Math.abs(c.y+.5-f.y)>2)?1:0
      ]),
      homes:houses.map(h=>[h.x,h.y,idx(h.faction),h.level,h.cap,h.pop,rounded(h.hp),rounded(h.builtAt||0),h.support||0,+(h.threat>simElapsed)]),
      units:people.map(p=>[rounded(p.x),rounded(p.y),idx(p.faction),p.id,rounded(p.hp),bandSize(p),bandTier(p),+!!p.leader,+!!p.champion,p.facing||1,+(p.movingUntil>elapsed),+(p.combatUntil>elapsed)]),
      teams:activeIds().map(id=>{
        const t=teamCommand(id),w=control.wards?.[id];
        return [Math.floor(t.mana),match.api.orders.indexOf(t.order),t.marchIndex??-1,idx(t.priority),t.beacon.x,t.beacon.y,w?.x||0,w?.y||0,rounded(w?.until||0),conquests[id]||0];
      }),
      sites:control.sites.map(s=>[idx(s.owner),idx(s.claim),rounded(s.time),+s.contested]),
      majority:idx(control.majority),seconds:Math.round(control.seconds*1000)
    };
  }
  function resultScreen(){
    const m=match;
    if(m.shown)return;
    m.shown=true;over=true;paused=true;onlineStatus();
    for(const d of document.querySelectorAll("dialog[open]"))d.close();
    m.result(m.end===-1?"Draw":m.end===m.index?"Your people endure":m.net.display(m.slots[m.end])+" wins",
      "Dominion · "+m.slots.length+" players · "+Math.floor(simElapsed/60)+"m "+Math.floor(simElapsed%60)+"s",
      m.end===-1?"draw":m.end===m.index?"win":"loss");
    playCue(m.end===m.index?"victory":"defeat");
  }
  async function publishWorld(){
    const m=match;
    if(m.sending||m.wait||m.stopped||m.index)return;
    if(m.shown&&performance.now()<m.nextFinal)return;
    if(m.shown)m.nextFinal=performance.now()+2000;
    m.sending=true;
    try{
      const state=projectWorld();
      const bytes=await m.api.pack(state);
      if(!m.stopped&&!m.wait)m.net.publish(bytes);
      if(!m.stopped&&!m.wait&&state.end!==-2&&!m.shown)resultScreen();
    }catch{if(!m.stopped)m.net.leave()}finally{m.sending=false}
  }
  function receiveWorld(s){
    const m=match;
    if(!m.loaded){
      setupOnline(s.seed);
      const starts={...factionStarts};
      activeIds().forEach((id,i)=>{factionStarts[localTeam(i)]=starts[id]});
      Object.assign(camera,factionStarts.player);clampCamera();
      m.loaded=true;
    }
    if(s.seed!==worldSeed||s.time<Math.round(simElapsed*1000))return;
    simElapsed=elapsed=s.time/1000;
    if(m.land!==s.land||water!==s.water){
      water=s.water;m.land=s.land;landKey="";
      heights=Array.from({length:N+1},(_,y)=>Array.from(s.land.slice(y*(N+1),(y+1)*(N+1)),Number));
      lastOverviewDraw=-Infinity;
    }
    navigation=null;
    bogs=new Set(s.bogs.map(i=>i%N+","+Math.floor(i/N)));
    landmarks=s.props.map(([x,y,k,variant,a,b])=>({x,y,type:k?"rock":"tree",variant,scar:!!a,raisedForClearance:!!b}));
    battleFx=s.effects.map(([x,y,k,age,life,axis])=>{
      const type=netEffects[k];
      const cells=miracles[type]?field(type,{x:Math.floor(x),y:Math.floor(y)},N,axis):[];
      return {x,y,type,age,life,color:netColors[k],cells};
    });
    if(battleFx.some(f=>f.type==="hit"&&dist(camera,f)<10)&&cueAllowed(elapsed,lastSoundAt,.25)){
      playSfx(swordVariant++%2?"sword2":"sword1");lastSoundAt=elapsed;
    }
    houses=s.homes.map(([x,y,i,level,cap,pop,hp,builtAt,support,d])=>({x,y,faction:localTeam(i),level,cap,pop,hp,builtAt,support,threat:d?simElapsed+1:0}));
    const prev=new Map(people.map(p=>[p.id,p]));
    people=s.units.map(([x,y,i,id,hp,members,rank,l,c,facing,moving,fighting])=>{
      const old=prev.get(id),near=old&&Math.hypot(old.x-x,old.y-y)<1;
      return {x:near?old.x:x,y:near?old.y:y,tx:x,ty:y,path:[],id,hp,members,rank,age:elapsed,
        faction:localTeam(i),leader:!!l,champion:!!c,facing,stride:elapsed,movingUntil:moving?elapsed+.2:0,combatUntil:fighting?elapsed+.2:0};
    });
    control.wards={};
    s.teams.forEach(([money,o,j,p,x,y,wx,wy,until,score],i)=>{
      const id=localTeam(i);
      if(i===m.index){
        mana=money;order=m.api.orders[o];marchIndex=j<0?null:j;priority=localTeam(p)||"";beacon={x,y};
        setOrderIndicator(marchIndex===null?order:"March · "+control.sites[marchIndex].name);
      }
      if(until>simElapsed)control.wards[id]={x:wx,y:wy,until};
      conquests[id]=score;
    });
    s.sites.forEach(([a,b,time,c],i)=>Object.assign(control.sites[i],{owner:localTeam(a),claim:localTeam(b),time,contested:!!c}));
    control.majority=localTeam(s.majority);control.seconds=s.seconds/1000;
    m.remotePaused=s.paused;m.last=performance.now();m.end=s.end;
    updateUI();updateWorldState();onlineStatus();
    if(s.end!==-2)resultScreen();
  }
  function onlineStatus(){
    if(!match)return;
    const m=match;
    const msg=m.shown?"":m.wait||(!m.loaded?"Receiving the world…":m.index&&performance.now()-m.last>3000?"Waiting for a world update…":
      m.remotePaused?"Host paused the match":!population("player")?"Your realm has fallen · Spectating":"");
    const el=$("#net-status");if(el.textContent!==msg)el.textContent=msg;
  }
  function setupOnline(seed){
    const count=match.slots.length;
    mode="skirmish";lockedOpponent="rival";
    playConfig({world:0,size:match.size,count:count-1,rule:"dominion",level:"standard",seed});
    for(const {id} of council())Object.assign(courts[id],{order:"settle",priority:"",marchIndex:null,beacon:{...factionStarts[id]},intent:"Human player"});
    for(const opt of $("#priority").options)if(opt.value)opt.textContent=factionName(opt.value);
    rivalIntent="Hold any two shrines for 45 seconds.";
    setOrderIndicator("Settle");updateUI();
    const name=match.net.display(match.slots[match.index]);
    $(".faction.player>span").textContent=name+" · You";
    setStatus("You are "+name+" · Your people appear in cyan.",true);
  }
  function roomIntent(){
    if(!["https://dev.jasondaemon.net","https://arcade.jasondaemon.net"].includes(location.origin))return null;
    return /^\?room=(host|join)$/.exec(location.search)?.[1];
  }
  async function rooms(action){
    const [api,{openLobby}]=await Promise.all([import("./online.mjs"),import("../../arcade/rooms/lobby.mjs?v=resume-1")]);
    openLobby(action,{
      slug:"meddle",version:"1.1.0",maxPlayers:4,compressed:true,
      names(){
        if(!match?.loaded)return;
        setRoster(activeIds());
        for(const opt of $("#priority").options)if(opt.value)opt.textContent=factionName(opt.value);
        $(".faction.player>span").textContent=match.net.display(match.slots[match.index])+" · You";
        updateUI();
      },
      checkpoint(){return {world:gameSnapshot(),paused,end:match.end,courts}},
      start(self,players,net,leave,result,checkpoint){
        const slots=players.map(p=>p.slot);
        match={api,net,slots,result,index:slots.indexOf(self.slot),size:slots.length===2?34:54,wait:"",end:-2,last:performance.now()};
        document.body.classList.add("online",self.slot?"guest":"host");
        const exit=$("#new-world");exit.textContent="Leave";
        if(net.round===1)exit.addEventListener("click",e=>{e.stopImmediatePropagation();if(confirm(self.slot?"Leave this match?":"End this match for everyone?"))leave()},{capture:true});
        $("#pace").disabled=true;
        if(!guest()){
          setupOnline(crypto.getRandomValues(new Uint32Array(1))[0]||1);
          if(checkpoint){
            if(!restoreGame(checkpoint.world))throw new Error("Invalid world checkpoint");
            courts=checkpoint.courts;paused=!!checkpoint.paused;match.end=checkpoint.end;over=match.end!==-2;
            $("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();
          }
          match.loaded=true;
          match.timer=setInterval(publishWorld,160);publishWorld();
        }else match.timer=setInterval(onlineStatus,1000);
        onlineStatus();
      },
      roster(players,reason){
        match.wait=reason;onlineStatus();
        if(!guest()&&!over){
          const removed=match.slots.map((slot,i)=>players.some(p=>p.slot===slot)?null:seats[i]).filter(Boolean);
          if(removed.length){
            people=people.filter(p=>!removed.includes(p.faction));
            houses=houses.filter(h=>!removed.includes(h.faction));
          }
        }
      },
      input:remoteInput,
      sync:publishWorld,
      async frame(bytes){
        const m=match;
        if(!m||m.reading||over&&m.loaded||m.stopped)return;
        m.reading=true;
        try{
          const s=await api.unpack(bytes,m.size,m.slots.length);
          if(!m.stopped&&m===match&&s.round===m.net.round)receiveWorld(s);
        }catch{if(!m.stopped)m.net.leave()}finally{m.reading=false}
      },
      wait(text){if(match){match.wait=text;onlineStatus()}},
      stop(){if(match){match.stopped=true;paused=true;clearInterval(match.timer)}}
    });
  }

  const FACTION_DEFS=Object.freeze([{id:"player",name:"Your people",kind:"human",color:"#59ddd2"},{id:"rival",name:"Veyra",kind:"ai",color:"#ed716b"},{id:"rival2",name:"Orun",kind:"ai",color:"#f5b740"},{id:"rival3",name:"Ilyra",kind:"ai",color:"#c79aff"}]);
  let roster=FACTION_DEFS.slice(0,2);
  const activeFactionDefs=()=>roster;
  const firstRival=()=>roster[1]||FACTION_DEFS[1];
  function setRoster(ids){
    roster=ids.map(id=>{
      const def=FACTION_DEFS.find(d=>d.id===id);
      return match?{...def,name:factionName(id),kind:"human"}:def;
    });
    rivals=ids.length-1;
    const opponent=firstRival();
    $(".game-shell").dataset.opponent=rivals===1?opponent.id:"multiple";
    for(const key of $$(".rival-key"))key.textContent=council().map(d=>d.name).join(" · ");
  }
  function factionName(id){
    const slot=match?.slots[indexOfTeam(id)];
    if(id!=="player"&&slot!==undefined)return match.net.display(slot);
    return FACTION_DEFS.find(faction=>faction.id===id)?.name||id;
  }
  if(frontierTestMode){$("#orun-legend").hidden=false;$("#frontier-economy").hidden=false;}
  const colors = Object.fromEntries(FACTION_DEFS.map(faction=>[faction.id,faction.color]));
  const HOUSE_NAMES=SETTLEMENT_STAGES.map(stage=>stage.name);
  const WORLD_NUMERALS=["I","II","III","IV"];
  const settlementTestMode=new URLSearchParams(location.search).has("settlementTest");
  const reckoningTestMode=new URLSearchParams(location.search).has("reckoningTest");
  const combatTestMode=new URLSearchParams(location.search).has("combatTest");
  const combatDepthTest=new URLSearchParams(location.search).get("combatTest")==="depth";
  const artTestMode=new URLSearchParams(location.search).has("artTest");
  const landmarkTestMode=new URLSearchParams(location.search).has("landmarkTest");
  const terrainFixtureMode=new URLSearchParams(location.search).has("terrainFixture");
  const bandTestMode=new URLSearchParams(location.search).has("bandTest");
  const bandStressMode=new URLSearchParams(location.search).get("bandTest")==="stress";
  const championTestMode=new URLSearchParams(location.search).has("championTest");
  const previewTestMode=new URLSearchParams(location.search).get("previewTest");
  const populousTerrainMode=new URLSearchParams(location.search).get("terrainModel")==="populous";
  const originalGeometryStudy=populousTerrainMode&&new URLSearchParams(location.search).get("terrainGeometry")==="original";
  const faceAwareTerrainStudy=originalGeometryStudy&&new URLSearchParams(location.search).get("terrainRenderer")==="faces";
  const solidFaceDiagnostic=faceAwareTerrainStudy&&new URLSearchParams(location.search).get("terrainDiagnostic")==="solid";
  const uvFaceDiagnostic=faceAwareTerrainStudy&&new URLSearchParams(location.search).get("terrainDiagnostic")==="uv";
  const coverageFaceDiagnostic=faceAwareTerrainStudy&&new URLSearchParams(location.search).get("terrainDiagnostic")==="coverage";
  const requestedGeometrySize=Number(new URLSearchParams(location.search).get("mapSize"));
  if(originalGeometryStudy&&SUPPORTED_MAP_SIZES.includes(requestedGeometrySize))N=requestedGeometrySize;
  let geometryWireframe=originalGeometryStudy,navigationPosition="top-right",settingsWasPaused=true;
  const previewTestState=new URLSearchParams(location.search).get("previewState");
  const castleFootprintMode=new URLSearchParams(location.search).get("footprint")==="castle";
  const storageTestMode=new URLSearchParams(location.search).get("storageTest");
  const flowTestMode=new URLSearchParams(location.search).get("flowTest");
  const WORLDS=[
    {name:"Verdant Reach",code:"ALBA-01",relief:.65,water:1,rivals:7,aggression:.30,quake:.12},
    {name:"The Drowned Steps",code:"TIDE-07",relief:.82,water:1.35,rivals:8,aggression:.42,quake:.20},
    {name:"Cinder Crown",code:"PYRE-13",relief:1.02,water:1.15,rivals:9,aggression:.62,quake:.29},
    {name:"Windscar Vale",code:"GALE-21",relief:.72,water:1.4,rivals:9,aggression:.55,quake:.22}
  ];
  let frameFault=false,backgroundPause=false;
  let heights, bogs, houses, people, landmarks, frontierEconomy, frontierOceanWorld, mana, water, worldTideStage, worldTideWarningStage, viableRouteTiles, beacon, tool, power, order, speed, paused, over, elapsed, simElapsed, nextRivalAct, nextId, toastTimer, focusCueTimer, lastTime, lastUiRefresh=-Infinity, lastOverviewDraw=-Infinity, nextBandMergeAt=0, pathBudget=Infinity, perfFrames=[], perfUpdate=[], perfDraw=[], perfSave=[], battleClock, camera, pointerView, dragView, keys, conquests, hoverCorner, currentWorld, wonLast, settlementChange, landmarkChange, battleFx, reckoningPhase, onboarding, helpWasPaused, eventsWasPaused, worldDetailsWasPaused, introResumePaused=false, newGameWasPaused=true, audioCtx, soundEnabled=false, soundVolume=.65, musicEnabled=true, musicVolume=.55, musicScene="title", musicTrack=-1, musicStarted=false, musicRequest=0, musicDuckFactor=1, musicDuckTimer=0, lastSoundAt=Number.NEGATIVE_INFINITY, nextAmbientReal=0, lastRivalDoctrine=-1, rivalIntent=rivals===1?firstRival().name+" · "+RIVAL_PLANS[firstRival().id].summary:"Rivals are surveying the wilderness.", statusLockUntil=0, statusPriority=0, currentStatusMessage="", statusQueue=[], eventHistory=[], worldSeed, worldRandom, factionStarts, season, seasonTheme, sessionStarted=false, resumableSave=null, nextAutoSaveAt=0, saveIssue="", invalidSaveRaw=null, baseSaveStamp=null, matchVariant="classic";
  const TITLE_MUSIC="assets/music/title.mp3",RECKONING_MUSIC="assets/music/reckoning.mp3",GAMEPLAY_MUSIC=["assets/music/gameplay-1.mp3","assets/music/gameplay-2.mp3","assets/music/gameplay-3.mp3"],musicPlayer=new Audio();musicPlayer.preload="metadata";let reckoningPreload=null;
  const SFX={earthquake:{src:"assets/sfx/earthquake.mp3",gain:1.25,duck:4.8},impact:{src:"assets/sfx/impact.mp3",gain:1.2,duck:3.6},lightning:{src:"assets/sfx/lightning.mp3",gain:1.2,duck:5.8},reckoning:{src:"assets/sfx/reckoning-start.mp3",gain:1.25,duck:7.8},volcano:{src:"assets/sfx/volcano.mp3",gain:1.25,duck:3.2},sword1:{src:"assets/sfx/sword-hit-1.mp3",gain:1.3,duck:.55,duckFactor:.42},sword2:{src:"assets/sfx/sword-hit-2.mp3",gain:1.3,duck:.55,duckFactor:.42}};
  const sfxPools=new Map(),activeSfx=new Set();let swordVariant=0;
  let inspectPick=null;
  let touchPrimedCorner=null;
  let externalSaveRemoved=false;
  let failNextReplacementSave=false;
  let flowTestConsumed=false;
  let replacementSaveFailed=false;
  let mode="campaign",difficulty="standard",stats=freshStats(),control=objectives(34,"classic"),marchIndex=null,scoutIndex=0;
  const prefs={labels:"Always",units:"Always",quality:"Auto",edges:true,shake:true,motion:window.matchMedia("(prefers-reduced-motion: reduce)").matches,symbols:false};
  let SAVE_KEY="meddleGameSave";

  const snapshotMapSize=value=>SUPPORTED_MAP_SIZES.includes(Number(value?.mapSize))?Number(value.mapSize):34;
  const validSnapshot=(value,size=snapshotMapSize(value))=>{
    const ids=value&&savedRoster(value);
    if(value?.mode!==undefined&&(!Object.hasOwn(modes,value.mode)||(value.mode==="sandbox")!==(value.rivals===0)))return false;
    if(value?.matchVariant!==undefined&&!["classic","mortal","dominion","sandbox"].includes(value.matchVariant))return false;
    if(value?.control&&value.control.sites?.length!==objectives(size,value.matchVariant).sites.length)return false;
    if(value?.matchVariant==="dominion"&&value.control?.sites?.length!==3)return false;
    if(value?.control){
      const {sites,earned,seconds}=value.control;
      if(typeof earned!=="boolean"||!Number.isFinite(seconds)||!Array.isArray(sites))return false;
      if(sites.some(p=>!p||!Number.isFinite(p.time)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||
        p.x<0||p.x>=size||p.y<0||p.y>=size||p.owner&&!ids?.includes(p.owner)||p.claim&&!ids?.includes(p.claim)))return false;
    }
    return !!ids
    && isValidGameSave(value,size,ids)
    && (!(value.rivals>1||value.duelOpponent)||ids.slice(1).every(id=>Number.isFinite(value.courts?.[id]?.mana)))
    && [0,1,2,3].includes(value.camera.rotation)
    && Number.isFinite(value.camera.zoom)&&value.camera.zoom>=.85&&value.camera.zoom<=2.25
    && value.people.every(p=>[p.tx,p.ty,p.age,p.settle,p.retarget].every(Number.isFinite)
      && (!p.path||Array.isArray(p.path)&&p.path.every(q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y))))
    && value.houses.every(h=>[h.grow,h.cap,h.hp].every(Number.isFinite))
    && value.bogs.every(key=>typeof key==="string");
  };
  const mapSizeDescription=size=>`${size}×${size} map · ${size===170?"fast marches":size===54?"walkers move 10% slower":"standard walker speed"}`;
  const saveSessionId=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;
  const terrainAtlas=new Image(),terrainPatterns={},terrainPatternSizes={},terrainPatternSources={};terrainAtlas.src="./assets/terrain-textures-v1.png";terrainAtlas.addEventListener("load",()=>{const half=terrainAtlas.naturalWidth/2;for(const [name,qx,qy] of [["grass",0,0],["earth",half,0],["water",0,half],["bog",half,half]]){const tile=document.createElement("canvas");tile.width=tile.height=256;tile.getContext("2d").drawImage(terrainAtlas,qx,qy,half,half,0,0,256,256);terrainPatterns[name]=ctx.createPattern(tile,"repeat");terrainPatternSizes[name]=256;terrainPatternSources[name]=tile;}});const snowMask=document.createElement("canvas");snowMask.width=snowMask.height=256;const snowMaskCtx=snowMask.getContext("2d"),snowPixels=snowMaskCtx.createImageData(256,256);for(let py=0;py<256;py++)for(let px=0;px<256;px++){const i=(py*256+px)*4,a=Math.round(255*winterSnowMaskAlpha(px/256,py/256));snowPixels.data[i]=240;snowPixels.data[i+1]=244;snowPixels.data[i+2]=242;snowPixels.data[i+3]=a;}snowMaskCtx.putImageData(snowPixels,0,0);terrainPatterns.snow=ctx.createPattern(snowMask,"repeat");terrainPatternSizes.snow=256;
  const terrainMaterialImages={grass:Object.assign(new Image(),{src:"./assets/terrain-grass-v2.webp?v=1"}),snow:Object.assign(new Image(),{src:"./assets/terrain-snow-v2.webp?v=1"})};
  terrainMaterialImages.grass.addEventListener("load",()=>{terrainPatterns.grass=ctx.createPattern(terrainMaterialImages.grass,"repeat");terrainPatternSizes.grass=terrainMaterialImages.grass.naturalWidth;terrainPatternSources.grassFine=terrainMaterialImages.grass;terrainCoverageKey="";});
  terrainMaterialImages.snow.addEventListener("load",()=>{terrainPatterns.snow=ctx.createPattern(terrainMaterialImages.snow,"repeat");terrainPatternSizes.snow=terrainMaterialImages.snow.naturalWidth;terrainPatternSources.snowFine=terrainMaterialImages.snow;terrainCoverageKey="";});
  const terrainCoverageImages={grass:Object.assign(new Image(),{src:"./assets/terrain-cover-grass-v1.webp?v=1"}),snow:Object.assign(new Image(),{src:"./assets/terrain-cover-snow-v1.webp?v=1"}),grassTransition:Object.assign(new Image(),{src:"./assets/terrain-transition-grass-earth-v1.webp?v=1"}),snowTransition:Object.assign(new Image(),{src:"./assets/terrain-transition-snow-earth-v1.webp?v=1"})};
  for(const[name,image]of Object.entries(terrainCoverageImages))image.addEventListener("load",()=>{terrainPatternSources[`coverage-${name}`]=image;terrainCoverageKey="";});
  const terrainMaterialAtlasV2=new Image();terrainMaterialAtlasV2.src="./assets/terrain-material-atlas-v2.webp?v=1";terrainMaterialAtlasV2.addEventListener("load",()=>{const half=terrainMaterialAtlasV2.naturalWidth/2;for(const [name,qx,qy] of [["grassArt",0,0],["earthArt",half,0],["snowArt",0,half]]){const tile=document.createElement("canvas");tile.width=tile.height=512;tile.getContext("2d").drawImage(terrainMaterialAtlasV2,qx,qy,half,half,0,0,512,512);terrainPatterns[name]=ctx.createPattern(tile,"repeat");terrainPatternSizes[name]=512;terrainPatternSources[name]=tile;}});
  const terrainTransitionAtlasV2=new Image();terrainTransitionAtlasV2.src="./assets/terrain-transition-atlas-v2.webp?v=1";terrainTransitionAtlasV2.addEventListener("load",()=>{const half=terrainTransitionAtlasV2.naturalWidth/2,directions=["N","E","S","W"];for(const [name,qx] of [["grassBankArt",0],["snowBankArt",half]])for(let turn=0;turn<4;turn++){const tile=document.createElement("canvas"),tileCtx=tile.getContext("2d");tile.width=tile.height=512;tileCtx.translate(256,256);tileCtx.rotate(turn*Math.PI/2);tileCtx.drawImage(terrainTransitionAtlasV2,qx,0,half,half,-256,-256,512,512);const patternName=`${name}${directions[turn]}`;terrainPatterns[patternName]=ctx.createPattern(tile,"repeat");terrainPatternSizes[patternName]=512;}});
  const terrainFaceCommandCache=new Map();
  let terrainCoveragePattern=null,terrainCoveragePatternSize=0,terrainCoverageKey="";
  const terrainUvCanvas=document.createElement("canvas");terrainUvCanvas.width=terrainUvCanvas.height=256;const terrainUvCtx=terrainUvCanvas.getContext("2d");for(let y=0;y<4;y++)for(let x=0;x<4;x++){terrainUvCtx.fillStyle=(x+y)%2?"#e9e3d2":"#343a42";terrainUvCtx.fillRect(x*64,y*64,64,64);}terrainUvCtx.strokeStyle="#e15f55";terrainUvCtx.lineWidth=9;terrainUvCtx.beginPath();terrainUvCtx.moveTo(20,128);terrainUvCtx.lineTo(236,128);terrainUvCtx.lineTo(211,108);terrainUvCtx.moveTo(236,128);terrainUvCtx.lineTo(211,148);terrainUvCtx.stroke();terrainUvCtx.strokeStyle="#52a9e8";terrainUvCtx.beginPath();terrainUvCtx.moveTo(128,236);terrainUvCtx.lineTo(128,20);terrainUvCtx.lineTo(108,45);terrainUvCtx.moveTo(128,20);terrainUvCtx.lineTo(148,45);terrainUvCtx.stroke();terrainUvCtx.fillStyle="#111820";terrainUvCtx.font="bold 28px ui-monospace";terrainUvCtx.fillText("+X",184,112);terrainUvCtx.fillText("+Y",142,44);terrainPatterns.uvGrid=ctx.createPattern(terrainUvCanvas,"repeat");terrainPatternSizes.uvGrid=256;
  const sceneryAtlases={};
  const sceneryAtlas=()=>sceneryAtlases[season]??=Object.assign(new Image(),{src:SEASON_THEMES[season].atlas});
  const followerAnimationSprites=new Image();followerAnimationSprites.src="./assets/follower-animations.png?v=6";
  const championAnimationSprites=new Image();championAnimationSprites.src="./assets/champion-animations.png?v=6";
  const frontierResourceSprites=Object.fromEntries(["forest","mine","farm"].map(type=>{const image=new Image();image.src=`./assets/frontier-${type}.webp`;return[type,image];}));
  const buildingSprites=Object.fromEntries(["player","rival"].map(faction=>[faction,Array.from({length:4},(_,level)=>Array.from({length:4},(_,rotation)=>{const image=new Image();image.src=`./assets/building-${level+1}-${rotation}${faction==="player"?"":"-rival"}.png?v=8`;return image;}))]));
  const winterBuildingSprites=Array.from({length:4},(_,level)=>Array.from({length:4},(_,rotation)=>{const image=new Image();image.src=`./assets/building-${level+1}-${rotation%2}-winter.png?v=1`;return image;}));
  function buildingSprite(h){return season==="winter"?winterBuildingSprites[h.level-1][camera.rotation]:buildingSprites[h.faction==="player"?"player":"rival"][h.level-1][camera.rotation];}
  // Each source render is centered on its plot's diamond, rather than pinned to
  // the lowest opaque pixel.  That keeps the terrain and artwork on the same
  // projection and puts castle occupants on the visible courtyard plane.
  // Ground contact is calibrated against the projected plot corners. Ordinary
  // stages span one plot; the castle spans three. At the world's 2:1
  // projection, each sprite's lowest contact is the plot's front corner.
  // Per-stage/per-rotation ground anchors, derived from each trimmed sprite's
  // aspect ratio so its front contact lands at +¼ plot-height (or +¾ for the
  // 3×3 castle) from the plot center.
  const BUILDING_ANCHORS=[
    [.710,.710,.710,.710],
    [.720,.720,.720,.720],
    [.710,.710,.710,.710],
    [.560,.560,.560,.560]
  ];
  // Uniform sprite widths, measured against opaque ground-contact bounds. The
  // castle art fills its transparent canvas, so a scale of 3.1 renders its outer wall
  // diamond across the gameplay-reserved 3×3 plot without deforming the image.
  const BUILDING_SCALES=[1.04,1.04,1.04,3.1];
  const BUILDING_X_OFFSETS=[0,0,0,0];
  let view = { w: 0, h: 0, baseTw: 58, tw: 72, th: 36, hs: 18, ox: 0, oy: 0, dpr: 1 };
  const params=new URLSearchParams(location.search),requestedSeed=Number(params.get("seed")),requestedWorld=Number(params.get("world")),requestedSeason=params.get("season")||"";
  worldSeed=Number.isFinite(requestedSeed)&&requestedSeed>0?requestedSeed>>>0:(Date.now()>>>0);
  const rand = (a, b) => a + worldRandom() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  if(storageTestMode){const fixtures={first:{},legacy:{legacyCampaignRaw:"0"},completed:{profileRaw:'{"played":true,"tutorial":"completed"}'},interrupted:{profileRaw:'{"tutorial":"started"}'},corrupt:{profileRaw:"{broken",legacyCampaignRaw:"invalid"},failure:{}};const fixture=fixtures[storageTestMode]||{};onboarding=onboardingDecision(fixture);currentWorld=clamp(Number(fixture.legacyCampaignRaw)||0,0,WORLDS.length-1);}else try{const legacyCampaignRaw=localStorage.getItem("meddleCampaignWorld"),profileRaw=localStorage.getItem("meddleProfile");onboarding=onboardingDecision({profileRaw,legacyCampaignRaw});currentWorld=clamp(Number(legacyCampaignRaw)||0,0,WORLDS.length-1);}catch{onboarding=onboardingDecision();currentWorld=0;}if(frontierTestMode||longRealmTestMode)currentWorld=0;if(Number.isInteger(requestedWorld)&&requestedWorld>=1&&requestedWorld<=WORLDS.length)currentWorld=requestedWorld-1;soundEnabled=onboarding.profile?.sound!==false;soundVolume=clamp(Number(onboarding.profile?.volume??.65),0,1);musicEnabled=onboarding.profile?.music!==false;musicVolume=clamp(Number(onboarding.profile?.musicVolume??.55),0,1);geometryWireframe=originalGeometryStudy&&(onboarding.profile?.geometryWireframe!==false);navigationPosition=["top-right","top-left","bottom-right","bottom-left"].includes(onboarding.profile?.navigationPosition)?onboarding.profile.navigationPosition:"top-right";resumableSave=readGameSave();
  if(populousTerrainMode){resumableSave=null;externalSaveRemoved=true;saveIssue="Terrain prototype is temporary. Your existing Meddle save remains untouched.";}
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const at = (x, y) => heights[clamp(y, 0, N)][clamp(x, 0, N)];
  const tileHeight = (x, y) => (at(x, y) + at(x + 1, y) + at(x + 1, y + 1) + at(x, y + 1)) / 4;
  const isFlat = (x, y) => {
    const h = at(x, y);
    return at(x + 1, y) === h && at(x, y + 1) === h && at(x + 1, y + 1) === h;
  };
  const dry = (x, y) => tileHeight(x, y) > water + .05;
  const rotated = (x,y) => camera.rotation===0?{x,y}:camera.rotation===1?{x:y,y:N-x}:camera.rotation===2?{x:N-x,y:N-y}:{x:N-y,y:x};
  const iso = (x, y, h = tileHeight(clamp(Math.floor(x), 0, N - 1), clamp(Math.floor(y), 0, N - 1))) => {const ch=Math.max(water,elevation(camera.x,camera.y)),p=rotated(x,y),c=rotated(camera.x,camera.y);return({
    x: view.ox + (view.shakeX||0) + ((p.x - p.y) - (c.x - c.y)) * view.tw / 2,
    y: view.oy + (view.shakeY||0) + ((p.x + p.y) - (c.x + c.y)) * view.th / 2 - (h-ch) * view.hs
  });};

  // Refresh timestamps belong to one world's elapsed clock. A new world
  // starts at zero, and loading a save can also move that clock backwards.
  function resetWorldRefresh(){
    lessonActive=false;clearTimeout(focusCueTimer);$("#focus-cue").classList.remove("show");
    $("#map-link").hidden=true;$("#share").textContent=$("#copy-map").textContent="Copy map link";
    frameFault=backgroundPause=false;
    lastOverviewDraw=-Infinity;
    lastUiRefresh=-Infinity;
  }

  function generateWorld() {
    resetWorldRefresh();
    const world=WORLDS[currentWorld],scenario=worldRule(currentWorld);wonLast=false;worldRandom=seededRandom(worldSeed);
    season=resolveSeason(null,worldSeed,mode==="daily"?"":requestedSeason);seasonTheme=SEASON_THEMES[season];
    priority="";landKey="";navigation=null;inspected=null;scoutIndex=0;marchIndex=null;
    stats=freshStats();control=objectives(N,matchVariant);
    control.reignId=globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random();
    if(mode==="daily")control.day=today?.day;
    $("#map-link").hidden=true;$("#share").textContent=$("#copy-map").textContent="Copy map link";
    courts=Object.fromEntries(council().map(({id})=>[id,{mana:130,phase:-1,intent:"Surveying"}]));
    ({grid:heights,starts:factionStarts,reserved:viableRouteTiles}=landscapeFor(N,currentWorld,activeIds(),worldRandom,matchVariant));
    frontierOceanWorld=false;
    const starts=Object.values(factionStarts);
    bogs = new Set(); houses = []; people = []; landmarks=[]; mana = mode==="sandbox"?999:130; water = world.water;worldTideStage=0;worldTideWarningStage=0;nextBandMergeAt=0;conquests=Object.fromEntries(activeIds().map(id=>[id,0]));
    beacon = { x:factionStarts.player.x, y:factionStarts.player.y };camera={x:factionStarts.player.x,y:factionStarts.player.y,zoom:1.22,rotation:0};pointerView={x:-1,y:-1,inside:false};dragView=null;keys=new Set();hoverCorner=null; tool = "raise"; power = null; order = "settle"; speed = 1; paused = false; over = false; elapsed = 0;simElapsed=0;nextRivalAct=5; nextId = 1;battleClock=null;battleFx=[];reckoningPhase="";lastSoundAt=Number.NEGATIVE_INFINITY;lastRivalDoctrine=-1;rivalIntent=rivals===1?firstRival().name+" · "+RIVAL_PLANS[firstRival().id].summary:"Rivals are surveying the wilderness.";nextAmbientReal=0;statusQueue=[];statusPriority=0;currentStatusMessage="";eventHistory=[];updateEventHistory();statusLockUntil=0;
    frontierEconomy=null;if(frontierTestMode){const ids=activeFactionDefs().map(def=>def.id),starts=ids.map(id=>factionStarts[id]);frontierEconomy={stock:createEconomy(ids),nodes:generateNodes({size:N,starts,random:worldRandom,isValid:(x,y)=>x>=0&&y>=0&&x<N&&y<N&&dry(x,y)}),farms:[],ocean:frontierOceanWorld,causeways:[],nextFarmAt:12,explored:Array(N*N).fill(0)};for(const start of starts)revealFog(frontierEconomy.explored,N,start.x,start.y,5);}
    for (let i = 0; i < 9; i++) spawn("player", factionStarts.player.x + rand(-1.5, 1.5), factionStarts.player.y + rand(-1.5, 1.5), i === 0);
    for(const {id} of council()){
      const start=factionStarts[id];
      for(let i=0;i<(match?9:world.rivals);i++)spawn(id,start.x+rand(-1.5,1.5),start.y+rand(-1.5,1.5),i===0);
    }
    if(currentWorld===0&&!testModeLabel()&&!championTestMode&&!previewTestMode&&!terrainFixtureMode){
      for(const {id} of roster){
        const a=factionStarts[id],p=people.find(p=>p.faction===id&&!p.leader);
        if(!p)continue;
        people.splice(people.indexOf(p),1);
        houses.push({builtAt:0,faction:id,x:a.x+.5,y:a.y+.5,level:3,cap:11,pop:1,veteranExperience:0,hp:50,grow:0,support:24});
      }
      stats.founded=1;reconcileSettlements();
    }
    seedLandmarks(currentWorld);
    landmarks=landmarks.filter(item=>starts.every(a=>dist(a,item)>3.8));
    if(frontierEconomy)landmarks=landmarks.filter(item=>!frontierEconomy.nodes.some(node=>dist(item,node)<1.15));
    if(settlementTestMode||reckoningTestMode||combatTestMode||artTestMode||landmarkTestMode)landmarks=[];
    if(settlementTestMode){for(let y=6;y<=11;y++)for(let x=4;x<=9;x++)heights[y][x]=3;houses.push({faction:"player",x:6.5,y:8.5,level:4,cap:14,pop:14,hp:60,grow:0,support:25});camera={x:6.5,y:8.5,zoom:1.8,rotation:0};}
    if(reckoningTestMode){mana=999;water=2.8;houses.push({faction:"player",x:6.5,y:8.5,level:3,cap:11,pop:10,hp:50,grow:0,support:16},{faction:"rival",x:19.5,y:18.5,level:3,cap:11,pop:8,hp:50,grow:0,support:16});}
    if(combatTestMode){people=people.slice(0,2);people[0].faction="player";people[0].x=12.7;people[0].y=13;people[0].hp=18;people[1].faction="rival";people[1].x=13.25;people[1].y=13;people[1].hp=18;if(combatDepthTest)houses.push({faction:"player",x:11.5,y:11.5,level:2,cap:8,pop:1,hp:40,grow:0,support:5},{faction:"rival",x:14.5,y:14.5,level:2,cap:8,pop:1,hp:40,grow:0,support:5});order="roam";camera={x:13,y:13,zoom:2.2,rotation:0};}
    if(artTestMode){for(let y=5;y<=25;y++)for(let x=5;x<=25;x++)heights[y][x]=3;const sites=[[9.5,18.5],[9.5,10.5],[19.5,18.5],[14.5,14.5]];houses=[1,2,3,4].map((level,i)=>({faction:i%2?"rival":"player",x:sites[i][0],y:sites[i][1],level,cap:[5,8,11,14][i],pop:[3,6,9,13][i],hp:30+level*10,grow:0,support:[1,5,12,25][i]}));people=[{id:901,faction:"rival",x:14.12,y:14.32,hp:18,age:0,leader:false,champion:false},{id:902,faction:"rival",x:14.54,y:14.64,hp:18,age:1,leader:true,champion:false}].map(p=>({...p,retarget:999,settle:999,path:[],tx:p.x,ty:p.y}));camera={x:14.5,y:14.5,zoom:1.24,rotation:0};}
    if(landmarkTestMode){for(let y=7;y<=22;y++)for(let x=7;x<=22;x++)heights[y][x]=3;houses=[];people=[{id:951,faction:"player",x:9.5,y:15.5,hp:18,leader:true,champion:false},{id:952,faction:"player",x:9.5,y:16.5,hp:10,leader:false,champion:false}].map(p=>({...p,age:0,retarget:999,settle:999,path:[],tx:19.5,ty:p.y}));landmarks=[{type:"tree",x:12.5,y:14.5,variant:0,scar:false},{type:"tree",x:13.5,y:16.5,variant:2,scar:false},{type:"rock",x:15.5,y:14.5,variant:1,scar:false},{type:"rock",x:16.5,y:16.5,variant:3,scar:false},{type:"rock",x:18.5,y:14.5,variant:0,scar:true},{type:"rock",x:18.5,y:16.5,variant:2,scar:true}];for(const p of people)p.path=findPath(p.x,p.y,p.tx,p.ty);camera={x:15,y:15.5,zoom:1.8,rotation:0};}
    if(terrainFixtureMode){water=1.4;for(let y=4;y<=25;y++)for(let x=4;x<=27;x++)heights[y][x]=3;const edges=[13,14,15,15,16,15,16,15,14,14,13];for(let row=0;row<edges.length;row++){const y=7+row;for(let x=5;x<=edges[row];x++)heights[y][x]=1;heights[y][edges[row]+1]=2;}for(let y=8;y<=16;y++)for(let x=6;x<=12;x++)heights[y][x]=0;for(let y=8;y<=14;y++)for(let x=20;x<=26;x++)heights[y][x]=2;for(let y=9;y<=13;y++)for(let x=21;x<=25;x++)heights[y][x]=3;for(let y=10;y<=12;y++)for(let x=22;x<=24;x++)heights[y][x]=4;heights[11][23]=5;houses=[];people=[];landmarks=[];camera={x:16,y:12,zoom:.82,rotation:0};paused=true;}
    if(bandTestMode){for(let y=8;y<=22;y++)for(let x=8;x<=22;x++)heights[y][x]=3;houses=[];landmarks=[];const fixture=bandStressMode?[...Array(80)].flatMap((_,index)=>[["player",1,1,11.5+(index%10)*.16,12.5+Math.floor(index/10)*.16],["rival",1,1,17.5+(index%10)*.16,17.5+Math.floor(index/10)*.16]]):[["player",1,1,11.5,12.5],["player",2,2,14.5,12.5],["player",4,3,17.5,12.5],["rival",1,1,11.5,17.5],["rival",2,2,14.5,17.5],["rival",4,3,17.5,17.5]];people=fixture.map(([faction,members,rank,x,y],index)=>({id:970+index,faction,members,rank,experience:[0,0,3,8][rank],x,y,tx:x,ty:y,path:[],hp:members*10,leader:false,champion:false,age:index*.2,retarget:999,settle:999}));camera={x:14.5,y:15,zoom:1.8,rotation:0};}
    if(championTestMode){for(let y=9;y<=18;y++)for(let x=9;x<=18;x++)heights[y][x]=3;houses=[];landmarks=[];people=[{id:990,faction:"player",x:12.7,y:13,hp:120},{id:991,faction:"rival",x:13.25,y:13,hp:120}].map((p,index)=>({...p,members:1,rank:3,experience:12,tx:p.x,ty:p.y,path:[],leader:true,champion:true,age:index*.3,retarget:999,settle:999}));order="roam";camera={x:13,y:13,zoom:2.2,rotation:0};}
    if(flowTestMode==="win"&&!flowTestConsumed){flowTestConsumed=true;people=people.filter(person=>person.faction==="player");houses=houses.filter(house=>house.faction==="player");elapsed=11;simElapsed=11;}
    setTool("raise");setSpeed(1);if(artTestMode||landmarkTestMode){paused=true;$("#pause").textContent="Resume";}updateCameraReadout();const toast=$("#toast");toast.textContent="";toast.classList.remove("show");clearTimeout(toastTimer);$("#world-name").textContent=settlementTestMode?"QA · Settlement restoration":reckoningTestMode?"QA · Reckoning spectacle":combatTestMode?"QA · Walker combat":artTestMode?"QA · Settlement silhouettes":landmarkTestMode?"QA · Landscape and aftermath":`World ${WORLD_NUMERALS[currentWorld]} · ${world.name} · ${N}×${N} · seed ${worldSeed}`;if(populousTerrainMode)$("#world-name").textContent+=" · TERRAIN PROTOTYPE";$("#world-rule").textContent=testModeLabel()?"Controlled test world":`${scenario.name} · ${scenario.summary}`;updateUI(); setOrderIndicator(order==="fightsettle"?"Fight + settle":order==="roam"?"Roam":"Settle"); setStatus(settlementTestMode?"QA fixture: disrupt a supporting field joint, then restore that same joint.":reckoningTestMode?"QA fixture: invoke Reckoning and follow both hosts to the last battle.":combatTestMode?"QA fixture: two ordinary walkers fight to exhaustion.":artTestMode?"QA fixture: compare every settlement stage while rotating the world.":landmarkTestMode?"QA fixture: compare living scenery, ordinary stone, and catastrophe rubble; walkers must route around every obstacle.":mode==="sandbox"?"Shape anywhere · Restore adds five walkers.":`${world.name}: a ${Math.round(Math.min(...starts.slice(1).map(start=>dist(start,starts[0]))))}-league wilderness separates you from the nearest rival on a ${mapSizeDescription(N)}. ${scenario.name} is in force.`);updateWorldState();
  }

  function testModeLabel(){return settlementTestMode||reckoningTestMode||combatTestMode||artTestMode||landmarkTestMode||bandTestMode;}

  function carveViableRoute(a,b,h){const steps=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*2);for(let i=0;i<=steps;i++){const t=i/steps,x=clamp(Math.round(a.x+(b.x-a.x)*t),1,N-1),y=clamp(Math.round(a.y+(b.y-a.y)*t),1,N-1);for(const [dx,dy] of [[0,0],[1,0],[0,1]])heights[y+dy][x+dx]=Math.max(h,heights[y+dy][x+dx]);}}

  function smoothPatch(cx, cy, r, h) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if (x >= 0 && y >= 0 && x <= N && y <= N && Math.hypot(x - cx, y - cy) < r) heights[y][x] = h;
  }

  function seedLandmarks(worldIndex){landmarks.push(...placeWorldLandmarks({counts:[[42,10],[30,16],[18,24],[24,20]][worldIndex].map(c=>Math.round(c*Math.min(10,N*N/1156))),random:worldRandom,size:N,isDry:dry,starts:{player:factionStarts.player,rival:factionStarts[firstRival().id]||factionStarts.player},reserved:viableRouteTiles}));}
  function clearLandmarksNear(x,y,r,type=null){const before=landmarks.length;landmarks=landmarks.filter(item=>(type&&item.type!==type)||Math.hypot(item.x-x,item.y-y)>r);return before-landmarks.length;}
  function addBoulderField(x,y,r,count,scar=true){for(let i=0,tries=0;i<count&&tries<count*8;tries++){const a=rand(0,Math.PI*2),d=rand(.35,r),px=clamp(x+.5+Math.cos(a)*d,.5,N-.5),py=clamp(y+.5+Math.sin(a)*d,.5,N-.5),point={x:px,y:py};if(!dry(Math.floor(px),Math.floor(py))||landmarks.some(item=>dist(item,point)<.55)||!landmarkPlacementClear(point,people,houses))continue;landmarks.push({type:"rock",x:px,y:py,variant:Math.floor(rand(0,4)),scar});i++;}}

  function spawn(faction, x, y, leader = false, members = 1, experience = 0) {
    const id=nextId++,job=frontierTestMode&&!leader&&frontierEconomy?workerJob(id,frontierEconomy.stock[faction].priorities):null;
    const person={ id, faction, x, y, tx: x, ty: y, path: [], hp: leader ? 18 : Math.min(18*members,10*members), members:Math.max(1,Math.min(4,Math.floor(members))), rank:1, experience:0, leader, champion: false, job, age: 0, retarget: 0, settle: rand(5, 11), lastHarmAt:simElapsed };
    awardBandExperience(person,experience);people.push(person);return person;
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    view.dpr = prefs.quality==="Low"?.8:prefs.quality==="High"?Math.min(2,window.devicePixelRatio||1):N>34?frontierRenderScale(rect.width,rect.height,window.devicePixelRatio||1):Math.min(2,window.devicePixelRatio||1); view.w = rect.width; view.h = rect.height;
    canvas.width = Math.round(rect.width * view.dpr); canvas.height = Math.round(rect.height * view.dpr);
    view.baseTw = clamp(Math.min(rect.width / 12, rect.height / 8), 42, N>34?112:72);applyZoom();
    view.ox = rect.width * .5; view.oy = rect.height * .5;
  }

  function applyZoom(){
    view.tw=view.baseTw*camera.zoom;
    view.th=view.tw*.5;
    // Keep every facet front-facing even on a three-high, one-low plot.
    view.hs=view.th*rise;
  }

  function anchorTerrainPattern(pattern,height,worldSpan=4,textureSize=256){if(!pattern?.setTransform)return;const origin=iso(0,0,height),unit=worldSpan/textureSize,bases=[[[1,1],[-1,1]],[[1,-1],[1,1]],[[-1,-1],[1,-1]],[[-1,1],[-1,-1]]][camera.rotation],x=bases[0],y=bases[1];pattern.setTransform(new DOMMatrix([x[0]*view.tw*.5*unit,x[1]*view.th*.5*unit,y[0]*view.tw*.5*unit,y[1]*view.th*.5*unit,origin.x,origin.y]));}
  function fillTerrainPolygon(points,pattern,alpha){if(!pattern||points.length<3)return;ctx.save();ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.globalAlpha=alpha;ctx.fillStyle=pattern;ctx.fill();ctx.restore();}
  function fillFacePattern(face,points,pattern,alpha=1,worldSpan=4,textureSize=256){const plane=terrainFacePlane(face.points);if(!plane||!pattern?.setTransform||points.length<3)return;const origin=iso(0,0,plane.heightAt(0,0)),xUnit=iso(1,0,plane.heightAt(1,0)),yUnit=iso(0,1,plane.heightAt(0,1)),unit=worldSpan/textureSize;pattern.setTransform(new DOMMatrix([(xUnit.x-origin.x)*unit,(xUnit.y-origin.y)*unit,(yUnit.x-origin.x)*unit,(yUnit.y-origin.y)*unit,origin.x,origin.y]));fillTerrainPolygon(points,pattern,alpha);}
  function fillFacePatternBatch(face,polygons,pattern,alpha=1,worldSpan=4,textureSize=256){const plane=terrainFacePlane(face.points);if(!plane||!pattern?.setTransform||!polygons.length)return;const origin=iso(0,0,plane.heightAt(0,0)),xUnit=iso(1,0,plane.heightAt(1,0)),yUnit=iso(0,1,plane.heightAt(0,1)),unit=worldSpan/textureSize;pattern.setTransform(new DOMMatrix([(xUnit.x-origin.x)*unit,(xUnit.y-origin.y)*unit,(yUnit.x-origin.x)*unit,(yUnit.y-origin.y)*unit,origin.x,origin.y]));ctx.beginPath();for(const points of polygons){points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();}ctx.globalAlpha=alpha;ctx.fillStyle=pattern;ctx.fill();ctx.globalAlpha=1;}

  function terrainCoverageRevision(){let hash=(Math.round(water*100)^worldSeed)>>>0;for(const row of heights)for(const value of row)hash=Math.imul(hash^(value+17),16777619)>>>0;return`${season}:${N}:${hash}`;}
  function rebuildTerrainCoverage(){const coverSource=terrainPatternSources[`coverage-${season==="winter"?"snow":"grass"}`],transitionSource=terrainPatternSources[`coverage-${season==="winter"?"snowTransition":"grassTransition"}`];if(!coverageFaceDiagnostic||!terrainPatternSources.earthArt||!coverSource||!transitionSource)return;const key=terrainCoverageRevision();if(key===terrainCoverageKey&&terrainCoveragePattern)return;const scale=12,size=N*scale,mask=buildTerrainCoverageMask({heights,water,scale,seed:worldSeed,season}),composite=document.createElement("canvas"),transition=document.createElement("canvas"),cover=document.createElement("canvas");for(const canvas of[composite,transition,cover])canvas.width=canvas.height=size;const compositeCtx=composite.getContext("2d"),transitionCtx=transition.getContext("2d"),coverCtx=cover.getContext("2d");for(const context of[compositeCtx,transitionCtx,coverCtx])context.imageSmoothingEnabled=false;const earthPattern=compositeCtx.createPattern(terrainPatternSources.earthArt,"repeat"),transitionPattern=transitionCtx.createPattern(transitionSource,"repeat"),coverPattern=coverCtx.createPattern(coverSource,"repeat"),scalePattern=(pattern,materialScale)=>pattern?.setTransform?.(new DOMMatrix([materialScale,0,0,materialScale,0,0])),maskLayer=(targetCtx,alpha)=>{const maskCanvas=document.createElement("canvas");maskCanvas.width=maskCanvas.height=size;const maskCtx=maskCanvas.getContext("2d"),pixels=maskCtx.createImageData(size,size);for(let i=0;i<alpha.length;i++){const p=i*4;pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=255;pixels.data[p+3]=alpha[i];}maskCtx.putImageData(pixels,0,0);targetCtx.globalCompositeOperation="destination-in";targetCtx.drawImage(maskCanvas,0,0);targetCtx.globalCompositeOperation="source-over";};scalePattern(earthPattern,.2);scalePattern(transitionPattern,.3);scalePattern(coverPattern,.24);compositeCtx.fillStyle=earthPattern;compositeCtx.fillRect(0,0,size,size);transitionCtx.fillStyle=transitionPattern;transitionCtx.fillRect(0,0,size,size);maskLayer(transitionCtx,mask.transitionAlpha);compositeCtx.drawImage(transition,0,0);coverCtx.fillStyle=coverPattern;coverCtx.fillRect(0,0,size,size);maskLayer(coverCtx,mask.coverAlpha);compositeCtx.drawImage(cover,0,0);const lightingCanvas=document.createElement("canvas");lightingCanvas.width=lightingCanvas.height=size;const lightingCtx=lightingCanvas.getContext("2d"),lighting=lightingCtx.createImageData(size,size);for(let i=0;i<mask.tone.length;i++){const p=i*4,value=mask.tone[i],bright=value>0;lighting.data[p]=bright?255:18;lighting.data[p+1]=bright?248:23;lighting.data[p+2]=bright?224:24;lighting.data[p+3]=Math.min(60,Math.abs(value)*2.25);}lightingCtx.putImageData(lighting,0,0);compositeCtx.drawImage(lightingCanvas,0,0);terrainCoveragePattern=ctx.createPattern(composite,"repeat");terrainCoveragePatternSize=size;terrainCoverageKey=key;}

  function terrainColor(h, lit) {
    if (h <= water) return lit ? "#32677b" : "#275568";
    const palette = seasonTheme?.land||SEASON_THEMES.spring.land;
    return palette[clamp(Math.round(h), 0, palette.length - 1)];
  }

  function drawFaceAwareTerrain(tiles){
    rebuildTerrainCoverage();
    const faces=[];for(const {x,y} of tiles){const heights4=[at(x,y),at(x+1,y),at(x+1,y+1),at(x,y+1)],key=`${x}:${y}:${water}:${heights4.join(",")}`;let commands=terrainFaceCommandCache.get(key);if(!commands){const vertices=[{x,y,h:heights4[0]},{x:x+1,y,h:heights4[1]},{x:x+1,y:y+1,h:heights4[2]},{x,y:y+1,h:heights4[3]}];commands=terrainMaterialFaces(vertices,water).map(face=>({...face,x,y}));terrainFaceCommandCache.set(key,commands);}for(const face of commands)faces.push({...face,depth:terrainFaceDepth(face,(px,py)=>rotated(px,py))});}faces.sort((a,b)=>a.depth-b.depth);
    if(solidFaceDiagnostic||uvFaceDiagnostic){const diagnosticColor=face=>face.material==="water"?"#28758a":face.coverage==="coast"?"#b47b45":face.material==="cover"?(season==="winter"?"#e6edf0":"#63a75c"):{north:"#b66b62",east:"#c79b4e",south:"#627fa9",west:"#8a6ca5"}[face.slope]||"#786b5c";if(uvFaceDiagnostic){for(const face of faces){const points=face.points.map(point=>iso(point.x,point.y,point.h));ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fillStyle=diagnosticColor(face);ctx.fill();fillFacePattern(face,points,terrainPatterns.uvGrid,.72,4,256);}return;}let index=0;while(index<faces.length){const color=diagnosticColor(faces[index]);ctx.beginPath();do{const points=faces[index].points.map(point=>iso(point.x,point.y,point.h));points.forEach((point,pointIndex)=>pointIndex?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();index+=1;}while(index<faces.length&&diagnosticColor(faces[index])===color);ctx.fillStyle=color;ctx.fill();}return;}
    if(coverageFaceDiagnostic&&terrainCoveragePattern){const faceArea=face=>Math.abs(face.points.reduce((sum,point,index)=>{const next=face.points[(index+1)%face.points.length];return sum+point.x*next.y-next.x*point.y;},0))/2,visualWater=face=>face.material==="water"&&faceArea(face)>=.12,planeKey=face=>{const plane=terrainFacePlane(face.points);return plane?`${visualWater(face)?"water":"land"}:${plane.gx.toFixed(4)}:${plane.gy.toFixed(4)}:${plane.offset.toFixed(4)}`:"none";};let index=0;while(index<faces.length){const first=faces[index],key=planeKey(first),group=[];do{const face=faces[index];group.push({face,points:face.points.map(point=>iso(point.x,point.y,point.h))});index+=1;}while(index<faces.length&&planeKey(faces[index])===key);ctx.beginPath();for(const{points}of group){points.forEach((point,pointIndex)=>pointIndex?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();}ctx.fillStyle=visualWater(first)?"#285d72":"#76583d";ctx.fill();if(!visualWater(first))fillFacePatternBatch(first,group.map(item=>item.points),terrainCoveragePattern,1,N,terrainCoveragePatternSize);}return;}
    const direction={north:"N",east:"E",south:"S",west:"W",flat:"N"};for(const face of faces){const points=face.points.map(point=>iso(point.x,point.y,point.h)),height=face.material==="water"?water:face.points.reduce((sum,point)=>sum+point.h,0)/face.points.length,patternName=face.material==="water"?"water":face.material==="bank"?`${season==="winter"?"snowBankArt":"grassBankArt"}${direction[face.slope]||"N"}`:(season==="winter"?"snowArt":"grassArt"),pattern=terrainPatterns[patternName]||terrainPatterns[face.material==="water"?"water":season==="winter"?"snow":"grass"],base=face.material==="water"?"#285d72":face.material==="bank"?(season==="winter"?"#88755d":"#65724d"):terrainColor(height,(face.x+face.y)%2);ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fillStyle=base;ctx.fill();if(pattern){anchorTerrainPattern(pattern,height,face.material==="water"?4:8,terrainPatternSizes[patternName]||256);fillTerrainPolygon(points,pattern,face.material==="water"?.32:face.material==="bank"?.82:season==="winter"?.9:.82);}if(face.material!=="water"){const shade=Math.min(.16,Math.abs(face.light-.72)*.19);if(shade>.012){ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fillStyle=face.light<.72?`rgba(24,27,29,${shade})`:`rgba(255,244,211,${shade*.45})`;ctx.fill();}}}
  }

  function draw() {

    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0); ctx.clearRect(0, 0, view.w, view.h);
    const quake=battleFx.find(fx=>fx.type==="quake"||fx.type==="volcano"),reducedMotion=prefs.motion,shake=quake&&prefs.shake&&!reducedMotion?Math.max(0,1-quake.age/quake.life)*(quake.type==="volcano"?7:5):0;view.shakeX=shake?Math.sin(elapsed*53)*shake:0;view.shakeY=shake?Math.cos(elapsed*47)*shake*.55:0;const sky = ctx.createLinearGradient(0, 0, 0, view.h),skyColors=seasonTheme?.sky||SEASON_THEMES.spring.sky; sky.addColorStop(0,skyColors[0]); sky.addColorStop(1,skyColors[1]); ctx.fillStyle = sky; ctx.fillRect(0, 0, view.w, view.h);
    const tiles=[];
    const pad=faceAwareTerrainStudy?0:128;
    const offset=iso(0,0,0);
    const shiftX=offset.x-cacheX-view.shakeX,shiftY=offset.y-cacheY-view.shakeY;
    if(faceAwareTerrainStudy||frontierEconomy||geometryWireframe||Math.max(Math.abs(shiftX),Math.abs(shiftY))>pad-10||landKey!==landscapeKey()){
    const radius=Math.ceil((view.w+2*pad)/view.tw+(view.h+2*pad)/view.th+8);
    for(let y=Math.max(0,Math.floor(camera.y)-radius);y<Math.min(N,camera.y+radius);y++)
    for(let x=Math.max(0,Math.floor(camera.x)-radius);x<Math.min(N,camera.x+radius);x++){const screen=iso(x+.5,y+.5,tileHeight(x,y));if(screen.x<-view.tw-pad||screen.x>view.w+view.tw+pad||screen.y<-view.th*4-pad||screen.y>view.h+view.th*4+pad)continue;const p=rotated(x+.5,y+.5);tiles.push({x,y,d:p.x+p.y});}tiles.sort((a,b)=>a.d-b.d);}if(faceAwareTerrainStudy)drawFaceAwareTerrain(tiles);else drawLandscape(tiles,pad,offset,shiftX,shiftY);if(frontierEconomy)drawFrontierFog(tiles);if(geometryWireframe)drawGeometryWireframe(tiles);if(!power&&order!=="reckoning"&&hoverCorner&&(tool==="raise"||tool==="lower"))drawInfluenceFrontier();
    fieldOverlay();shrines();drawWards();if(!power)drawTerrainCursor();
    const depth=v=>{const p=rotated(v.x,v.y);return p.x+p.y;},onScreen=v=>{const z=tileHeight(clamp(Math.floor(v.x),0,N-1),clamp(Math.floor(v.y),0,N-1)),p=iso(v.x,v.y,z);return p.x>-160&&p.x<view.w+160&&p.y>-180&&p.y<view.h+140;},sprites = [
      ...houses.filter(h=>visibleFrontierObject(h)&&onScreen(h)).map(h => ({ type: "house", y: depth(h), v: h })),
      ...people.filter(p=>visibleFrontierObject(p)&&onScreen(p)).map(p => ({ type: "person", y: depth(p), v: p })),
      ...landmarks.filter(item=>visibleFrontierObject(item)&&onScreen(item)).map(item=>({type:"landmark",y:depth(item),v:item})),
      ...(frontierEconomy?.nodes||[]).filter(node=>node.amount>0&&visibleFrontierObject(node)&&onScreen(node)).map(node=>({type:"resource",y:depth(node),v:node})),
      ...(frontierEconomy?.farms||[]).filter(farm=>visibleFrontierObject(farm)&&onScreen(farm)).map(farm=>({type:"resource",y:depth(farm),v:{...farm,type:"farm",amount:100}})),
      ...casualtyGroups().map(group=>({type:"casualty",y:depth(group),v:group})),
      { type: "beacon", y: depth(beacon), v: beacon }
    ].sort((a, b) => a.y - b.y);
    for (const s of sprites) s.type === "house" ? drawHouse(s.v) : s.type === "person" ? drawPerson(s.v) : s.type === "landmark"?drawLandmark(s.v):s.type==="resource"?drawFrontierResource(s.v):s.type==="casualty"?drawCasualtyGroup(s.v):drawBeacon(s.v);drawCastleCourtyards();if(artTestMode||castleFootprintMode)drawSettlementFootprintGuides();drawBattleEffects();if(!power)drawTerrainAvailability();const labelRects=[],labelHouses=sprites.filter(s=>s.type==="house").map(s=>s.v).map(h=>({h,p:iso(h.x,h.y)})).filter(v=>v.p.x>24&&v.p.x<view.w-24&&v.p.y>24&&v.p.y<view.h-24).sort((a,b)=>dist(a.h,camera)-dist(b.h,camera));for(const {h} of labelHouses)drawHouseLabel(h,labelRects);if(prefs.units==="Grouped"){
      for(const d of roster)for(const group of clusterFollowerGroups(sprites.filter(s=>s.type==="person"&&s.v.faction===d.id).map(s=>s.v),2)){
        const p=group[0],q=iso(p.x,p.y,elevation(p.x,p.y));ctx.save();ctx.fillStyle="#111520";ctx.fillRect(q.x-14,q.y-62,28,14);
        ctx.font="bold 10px monospace";ctx.textAlign="center";ctx.fillStyle=d.color;ctx.fillText(group.reduce((n,v)=>n+bandSize(v),0),q.x,q.y-51);ctx.restore();
      }
    }
    drawOffscreenMarkers();drawReckoningBanner();if(power)drawPowerPreview();view.shakeX=view.shakeY=0;
    if (power) { ctx.fillStyle = "#e9c76c"; ctx.font = "12px ui-monospace"; ctx.fillText("CHOOSE A TARGET", 16, 23); }
    if(elapsed-lastOverviewDraw>=.2){drawOverview();lastOverviewDraw=elapsed;}
  }

  function visibleFrontierObject(item){if(!frontierEconomy||item.faction==="player")return true;const x=clamp(Math.floor(item.x),0,N-1),y=clamp(Math.floor(item.y),0,N-1);return frontierEconomy.explored[y*N+x]===1;}
  function drawFrontierFog(tiles){ctx.save();ctx.fillStyle="#111722d9";for(const {x,y} of tiles){if(frontierEconomy.explored[y*N+x])continue;const points=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]].map(([vx,vy])=>iso(vx,vy,at(vx,vy)+.04));ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fill();}ctx.restore();}

  function drawOverview(){const w=overview.width,h=overview.height,sx=w/N,sy=h/N;overviewCtx.clearRect(0,0,w,h);for(let y=0;y<N;y+=2)for(let x=0;x<N;x+=2){const z=tileHeight(x,y);overviewCtx.fillStyle=z<=water?"#275b70":bogs.has(`${x},${y}`)?"#44384c":terrainColor(z,(x+y)%2);overviewCtx.fillRect(x*sx,y*sy,sx*2+.5,sy*2+.5);}overviewCtx.globalAlpha=.48;for(const item of landmarks){overviewCtx.fillStyle=item.type==="tree"?"#315b3c":"#777872";overviewCtx.fillRect(item.x*sx-1,item.y*sy-1,2,2);}overviewCtx.globalAlpha=1;for(const hse of houses.filter(visibleFrontierObject)){overviewCtx.fillStyle=colors[hse.faction];const size=hse.level===4?6:3+hse.level*.55;overviewCtx.fillRect(hse.x*sx-size/2,hse.y*sy-size/2,size,size);}for(const faction of activeFactionDefs().map(def=>def.id))for(const group of clusterFollowerGroups(people.filter(p=>p.faction===faction&&visibleFrontierObject(p)),3)){const x=group.reduce((sum,p)=>sum+p.x,0)/group.length,y=group.reduce((sum,p)=>sum+p.y,0)/group.length,status=followerGroupStatus(group,elapsed),r=3+Math.min(2.2,status.count*.2),px=x*sx,py=y*sy;overviewCtx.fillStyle=colors[faction];overviewCtx.beginPath();overviewCtx.arc(px,py,r,0,Math.PI*2);overviewCtx.fill();if(status.fighting){overviewCtx.strokeStyle="#f3d77a";overviewCtx.lineWidth=1.5;overviewCtx.beginPath();overviewCtx.arc(px,py,r+2.5,0,Math.PI*2);overviewCtx.stroke();}if(status.count>2){overviewCtx.fillStyle="#fff4d2";overviewCtx.font="bold 10px ui-monospace";overviewCtx.textAlign="center";overviewCtx.fillText(String(status.count),px,py+3.5);}}overviewCtx.strokeStyle=season==="winter"?"#173643":"#5a4214";overviewCtx.lineWidth=4;overviewCtx.beginPath();overviewCtx.arc(beacon.x*sx,beacon.y*sy,4,0,Math.PI*2);overviewCtx.stroke();overviewCtx.strokeStyle="#edc75d";overviewCtx.lineWidth=1.5;overviewCtx.stroke();const halfX=view.w/view.tw/2,halfY=view.h/view.th/2,rotateOffset=([x,y])=>camera.rotation===0?[x,y]:camera.rotation===1?[-y,x]:camera.rotation===2?[-x,-y]:[y,-x],corners=[[-halfX,-halfY],[halfX,-halfY],[halfX,halfY],[-halfX,halfY]].map(rotateOffset);overviewCtx.strokeStyle="#f4ead2";overviewCtx.lineWidth=1;overviewCtx.beginPath();corners.forEach(([x,y],index)=>index?overviewCtx.lineTo((camera.x+x)*sx,(camera.y+y)*sy):overviewCtx.moveTo((camera.x+x)*sx,(camera.y+y)*sy));overviewCtx.closePath();overviewCtx.stroke();overviewCtx.textAlign="start";siteMarks(overviewCtx);}
  function drawInfluenceFrontier(){const reach=new Set(),sources=[...people.filter(p=>p.faction==="player").map(p=>({...p,r:6.5})),...houses.filter(h=>h.faction==="player").map(h=>({...h,r:7.5}))];for(const source of sources){const r=Math.ceil(source.r);for(let y=Math.max(0,Math.floor(source.y-r));y<=Math.min(N,Math.ceil(source.y+r));y++)for(let x=Math.max(0,Math.floor(source.x-r));x<=Math.min(N,Math.ceil(source.x+r));x++)if(Math.hypot(source.x-x,source.y-y)<source.r)reach.add(`${x},${y}`);}ctx.save();ctx.fillStyle=season==="winter"?"#145b69e8":"#78ded0aa";for(const key of reach){const [x,y]=key.split(",").map(Number),boundary=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>!reach.has(`${x+dx},${y+dy}`));if(!boundary)continue;const p=iso(x,y,Math.max(water,at(x,y))+.035);if(p.x<0||p.x>view.w||p.y<0||p.y>view.h)continue;ctx.beginPath();ctx.arc(p.x,p.y,season==="winter"?2.3:1.8,0,Math.PI*2);ctx.fill();}ctx.restore();}
  function drawGeometryWireframe(tiles){
    if(!originalGeometryStudy)return;
    ctx.save();ctx.lineJoin="round";ctx.lineCap="round";
    for(const {x,y} of tiles){
      const vertices=[{x,y,h:at(x,y)},{x:x+1,y,h:at(x+1,y)},{x:x+1,y:y+1,h:at(x+1,y+1)},{x,y:y+1,h:at(x,y+1)}];
      for(const face of terrainMeshFaces(vertices,water)){const points=face.points.map(point=>iso(point.x,point.y,point.h));ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.strokeStyle="#071015b8";ctx.lineWidth=2.6;ctx.stroke();ctx.strokeStyle=face.material==="water"?"#86d5e5c9":"#7de0d0cf";ctx.lineWidth=1;ctx.stroke();}
    }
    const seen=new Set();for(const {x,y} of tiles)for(const [vx,vy] of [[x,y],[x+1,y],[x+1,y+1],[x,y+1]]){const key=`${vx},${vy}`;if(seen.has(key))continue;seen.add(key);const p=iso(vx,vy,Math.max(at(vx,vy),water));if(p.x<0||p.x>view.w||p.y<0||p.y>view.h)continue;const selected=hoverCorner?.x===vx&&hoverCorner?.y===vy;ctx.beginPath();ctx.arc(p.x,p.y,selected?5:2.2,0,Math.PI*2);ctx.fillStyle=selected?"#ffd66b":"#d9fff7e6";ctx.fill();ctx.strokeStyle=selected?"#2b1c08":"#12333b";ctx.lineWidth=selected?2:1;ctx.stroke();}
    ctx.restore();
  }

  function centerFromOverview(clientX,clientY){const r=overview.getBoundingClientRect();touchPrimedCorner=null;camera.x=clamp((clientX-r.left)/r.width*N,0,N);camera.y=clamp((clientY-r.top)/r.height*N,0,N);updateCameraReadout();}

  function miraclePlan(name,t,id="player",rotation=camera.rotation){
    const cells=field(name,t,N,rotation),m=miracles[name];
    if(!cells.length)return null;
    const plan={cells,color:m.color,detail:m.area};
    if(name==="renew"){
      const {mud,rubble}=cleansing(cells,bogs,landmarks);
      Object.assign(plan,{mud,rubble,detail:mud.length+" bog · "+rubble.length+" rubble"});
      if(!mud.length&&!rubble.length)plan.error="No bog or rubble here";
    }
    if(name==="rift"){
      const edits=fissure(heights,cells);
      plan.edits=edits;
      const affected=new Set();
      for(const {x,y} of edits)for(const i of [x,x-1])for(const j of [y,y-1])
        if(i>=0&&j>=0&&i<N&&j<N)affected.add(j*N+i);
      plan.cells=[...affected].map(v=>({x:v%N,y:Math.floor(v/N)}));
      const risk=houses.filter(h=>h.faction==="player"&&affected.has(Math.floor(h.y)*N+Math.floor(h.x))).length;
      plan.detail=edits.length+" joints · "+(risk?risk+" own homes at risk":"rotate to turn");
      if(!edits.length)plan.error="Already at the floor";
    }
    if(name==="ward"){
      if(mode!=="sandbox"&&!hasInfluence(t.x+.5,t.y+.5,id))plan.error="Outside your reach";
      else if(control.sites[0]?.owner==="player"&&matchVariant==="classic"&&cells.some(c=>c.x===Math.floor(control.sites[0].x)&&c.y===Math.floor(control.sites[0].y)))plan.detail="Crown guard · cast Reckoning within 30s";
      else plan.detail=control.wards?.player?.until>simElapsed?"Replace Ward · 30s":"Half combat damage · 30s";
    }
    return plan;
  }

  function castMiracle(name,t,plan,id="player"){
    const point={x:t.x+.5,y:t.y+.5};
    if(name==="renew"){
      for(const key of plan.mud)bogs.delete(key);
      const removed=new Set(plan.rubble);
      landmarks=landmarks.filter(item=>!removed.has(item));
      landKey="";navigation=null;
      for(const p of people)if(p.blocked)p.retarget=0;
      say(factionName(id)+" cleared "+plan.detail,true,point);
    }else if(name==="ward"){
      control.wards??={};
      control.wards[id]={x:t.x,y:t.y,until:simElapsed+30};
      say(factionName(id)+" raised a Ward for 30 seconds",true,point);
    }else{
      for(const {x,y,to} of plan.edits)heights[y][x]=to;
      stats.terrain+=plan.edits.length;landKey="";navigation=null;
      for(const p of people)p.retarget=0;
      const result=reconcileSettlements();
      say("A rift cuts the land."+describeSettlementChange(result),true,point);
    }
    battleFx.push({type:name,...point,color:plan.color,age:0,life:2,cells:plan.cells});
    if(id==="player"||dist(camera,point)<8)playCue(name);
  }
  function tileOutline(g,x,y){
    g.beginPath();
    for(const [i,j] of [[x,y],[x+1,y],[x+1,y+1],[x,y+1]]){
      const q=iso(i,j,Math.max(water,at(i,j))+.04);g.lineTo(q.x,q.y);
    }
    g.closePath();
  }
  function drawWards(){
    if(order==="reckoning")return;
    for(const [id,w] of Object.entries(control.wards||{})){
      if(w.until<=simElapsed)continue;
      ctx.save();ctx.strokeStyle=colors[id];ctx.fillStyle=colors[id]+"28";ctx.lineWidth=1.4;
      const cells=field("ward",w,N),inside=new Set(cells.map(c=>c.x+","+c.y));
      for(const {x,y} of cells){
        tileOutline(ctx,x,y);ctx.fill();
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
          if(inside.has((x+dx)+","+(y+dy)))continue;
          const i=x+(dx>0),j=y+(dy>0);
          const a=iso(i,j,Math.max(water,at(i,j))),b=iso(i+Math.abs(dy),j+Math.abs(dx),Math.max(water,at(i+Math.abs(dy),j+Math.abs(dx))));
          ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
          ctx.fillRect(a.x-1,a.y-7,2,7);
        }
      }
      const p=iso(w.x+.5,w.y+.5,tileHeight(w.x,w.y));
      ctx.fillStyle="#0b1524ed";ctx.fillRect(p.x-38,p.y+8,76,17);
      ctx.textAlign="center";ctx.fillStyle=colors[id];ctx.font="bold 11px system-ui";
      ctx.fillText("◇ Ward "+Math.ceil(w.until-simElapsed)+"s",p.x,p.y+21);ctx.restore();
    }
  }
  function drawMiracle(fx,t){
    ctx.fillStyle=fx.color;ctx.strokeStyle=fx.color;ctx.lineWidth=2;
    for(const {x,y} of fx.cells){
      const age=prefs.motion?.6:Math.min(1,Math.max(0,t*1.6-Math.hypot(x+.5-fx.x,y+.5-fx.y)*.13));
      if(!age)continue;
      const p=iso(x+.5,y+.5,Math.max(water,tileHeight(x,y)));
      if(fx.type==="rift"){
        tileOutline(ctx,x,y);ctx.stroke();
        ctx.fillRect(p.x,p.y-20*Math.sin(age*Math.PI),4,4);
      }else if(fx.type==="renew"){
        ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-5,p.y-10*age);ctx.lineTo(p.x,p.y-5*age);ctx.lineTo(p.x+6,p.y-13*age);ctx.fill();
      }else ctx.fillRect(p.x,p.y-22*age,2,20*age);
    }
  }
  function combatScale(target){return warded(target,control.wards,simElapsed) ? .5 : 1}
  function drawPowerPreview(){if(!pointerView.inside||dragView)return;const tile=nearestTile(pointerView.x,pointerView.y),info=POWER_INFO[power];if(!tile||!info)return;
    const plan=miracles[power]?miraclePlan(power,tile):null;
    const cells=plan?.cells||powerAffectedCells(power,tile,N),center={x:tile.x+.5,y:tile.y+.5},p=iso(center.x,center.y,tileHeight(tile.x,tile.y)+.04),state=plan?.error?{available:false,reason:plan.error}:operationAvailability({paused,mana,cost:COST[power],requiresTarget:true,hasTarget:true}),color=state.available?(plan?.color||"#efcf67"):"#ed716b";ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color+"34";ctx.lineWidth=1.4;for(const cell of cells){if(plan||power==="bog"){const points=[[cell.x,cell.y],[cell.x+1,cell.y],[cell.x+1,cell.y+1],[cell.x,cell.y+1]].map(([x,y])=>iso(x,y,Math.max(water,at(x,y))+.03));ctx.beginPath();points.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fill();ctx.stroke();}else{const q=iso(cell.x,cell.y,Math.max(water,at(cell.x,cell.y))+.05);ctx.beginPath();ctx.arc(q.x,q.y,power==="quake"?3:3.5,0,Math.PI*2);ctx.fill();ctx.stroke();}}if(power==="volcano"){ctx.setLineDash([7,4]);ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<=32;i++){const a=i/32*Math.PI*2,q=iso(center.x+Math.cos(a)*3.8,center.y+Math.sin(a)*3.8,tileHeight(tile.x,tile.y));i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);}ctx.closePath();ctx.stroke();ctx.setLineDash([]);}ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,5,0,Math.PI*2);ctx.fill();const label=info.name+" · "+COST[power]+" · "+(plan?(plan.error||plan.detail):info.area+" · "+state.reason);ctx.font="bold 10px ui-monospace,SFMono-Regular,monospace";const measured=ctx.measureText(label).width+14,w=Math.min(view.w-10,measured),x=clamp(p.x-w/2,5,view.w-w-5),y=clamp(p.y-52,8,view.h-24);ctx.fillStyle="#090b10eb";ctx.fillRect(x,y,w,21);ctx.strokeStyle=color;ctx.strokeRect(x,y,w,21);ctx.fillStyle=color;ctx.save();ctx.beginPath();ctx.rect(x+5,y+2,w-10,17);ctx.clip();ctx.fillText(label,x+7,y+14);ctx.restore();ctx.restore();}
  function feedbackVisible(p){return p.x>=24&&p.x<=view.w-24&&p.y>=28&&p.y<=view.h-34;}
  const terrainPlan=(corner,delta)=>populousTerrainShapePlan(heights,corner,delta);
  function drawTerrainAvailability(){if(order==="reckoning"||!hoverCorner||dragView||!['raise','lower'].includes(tool))return;const delta=tool==="raise"?1:-1,plan=terrainPlan(hoverCorner,delta),base=operationAvailability({paused,mana,cost:COST[tool],withinInfluence:hasInfluence(hoverCorner.x,hoverCorner.y)}),state=base.available&&!plan.length?{available:false,reason:`No change: ${delta>0?"height":"depth"} limit`}:base,p=iso(hoverCorner.x,hoverCorner.y,hoverCorner.screenHeight??at(hoverCorner.x,hoverCorner.y)),color=state.available?"#a8e3d7":"#ed716b",prediction=forecast(plan),label=state.available&&prediction?COST[tool]+" · "+prediction:`${COST[tool]} · ${plan.length} joint${plan.length===1?"":"s"} · ${state.reason}`;if(!feedbackVisible(p))return;ctx.save();
    const after=(x,y)=>plan.find(edit=>edit.x===x&&edit.y===y)?.to??at(x,y);
    for(const x of [hoverCorner.x-1,hoverCorner.x])for(const y of [hoverCorner.y-1,hoverCorner.y]){
      if(x<0||x>=N||y<0||y>=N)continue;
      const corners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]];
      const flat=after(x,y)>water&&corners.every(([i,j])=>after(i,j)===after(x,y));
      if(flat===isFlat(x,y))continue;
      ctx.beginPath();
      for(const [i,j] of corners){const q=iso(i,j,Math.max(water,at(i,j)));ctx.lineTo(q.x,q.y)}
      ctx.closePath();ctx.fillStyle=flat?"#73ffcc70":"#f0876855";ctx.fill();
    }
    for(const change of plan){const q=iso(change.x,change.y,Math.max(water,change.from)+.05);ctx.fillStyle=state.available?"#a8e3d799":"#ed716b88";ctx.beginPath();ctx.arc(q.x,q.y,3.2,0,Math.PI*2);ctx.fill();}ctx.font="bold 11px ui-monospace,SFMono-Regular,monospace";const measured=ctx.measureText(label).width+12,w=Math.min(view.w-10,measured),x=clamp(p.x-w/2,5,view.w-w-5),y=clamp(p.y+12,8,view.h-21);ctx.fillStyle="#090b10e8";ctx.fillRect(x,y,w,18);ctx.strokeStyle=color;ctx.strokeRect(x,y,w,18);ctx.fillStyle=color;ctx.save();ctx.beginPath();ctx.rect(x+4,y+1,w-8,16);ctx.clip();ctx.fillText(label,x+6,y+12);ctx.restore();ctx.restore();}

  function drawTerrainCursor(){if(order==="reckoning"||!hoverCorner||dragView)return;const h=at(hoverCorner.x,hoverCorner.y),p=iso(hoverCorner.x,hoverCorner.y,hoverCorner.screenHeight??h),action=tool==="lower"?"LOWER":tool==="raise"?"RAISE":tool==="beacon"?"BEACON":power?power.toUpperCase():"INSPECT",delta=tool==="lower"?-1:tool==="raise"?1:0,next=clamp(h+delta,0,7),color=tool==="lower"?"#72c8ed":tool==="raise"?"#f3cd68":"#a8e3d7";if(!feedbackVisible(p))return;ctx.save();ctx.strokeStyle="#080a0d";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(p.x,p.y-2);ctx.lineTo(p.x,p.y-50);ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(p.x,p.y-8);ctx.lineTo(p.x+9,p.y);ctx.lineTo(p.x,p.y+8);ctx.lineTo(p.x-9,p.y);ctx.closePath();ctx.fill();const label=delta?`${action} ${hoverCorner.x},${hoverCorner.y}  ${h}→${next}`:`${action} ${hoverCorner.x},${hoverCorner.y}  H${h}`;ctx.font="bold 11px ui-monospace,SFMono-Regular,monospace";const w=ctx.measureText(label).width+14,x=clamp(p.x-w/2,5,view.w-w-5),y=clamp(p.y-72,8,view.h-26);ctx.fillStyle="#090b10e8";ctx.fillRect(x,y,w,22);ctx.strokeStyle=color;ctx.strokeRect(x,y,w,22);ctx.fillStyle=color;ctx.fillText(label,x+7,y+15);ctx.restore();}

  function drawPopulousTile(x,y,heights4){
    const vertices=[{x,y,h:heights4[0]},{x:x+1,y,h:heights4[1]},{x:x+1,y:y+1,h:heights4[2]},{x,y:y+1,h:heights4[3]}],faces=terrainMeshFaces(vertices,water),avg=heights4.reduce((sum,value)=>sum+value,0)/4;
    for(const face of faces){const points=face.points.map(point=>iso(point.x,point.y,point.h)),material=face.material,base=material==="water"?"#285d72":material==="earth"?"#705338":material==="bank"?(season==="winter"?"#78664e":"#65724d"):terrainColor(avg,(x+y)%2),patternName=material==="water"?"water":material==="earth"?"earth":season==="winter"?"snow":"grass",pattern=terrainPatterns[patternName];ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fillStyle=base;ctx.fill();if(pattern){anchorTerrainPattern(pattern,material==="water"?water:avg,patternName==="grass"||patternName==="snow"?8:4,terrainPatternSizes[patternName]||256);fillTerrainPolygon(points,pattern,material==="water"?.3:material==="earth"?.42:material==="bank"?.38:season==="winter"?.74:.52);}const strength=Math.min(season==="winter"?.18:.13,Math.abs(face.light-.72)*(season==="winter"?.21:.16));if(strength>.012){ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fillStyle=face.light<.72?`rgba(23,30,31,${strength})`:`rgba(255,244,211,${strength*.58})`;ctx.fill();}}
    if(avg>water&&isFlat(x,y)){const owner=houses.filter(h=>Math.max(Math.abs(h.x-(x+.5)),Math.abs(h.y-(y+.5)))<=[0,1,1.5,2,2.5][h.level]).sort((a,b)=>dist(a,{x:x+.5,y:y+.5})-dist(b,{x:x+.5,y:y+.5}))[0];if(owner){const points=vertices.map(point=>iso(point.x,point.y,point.h));ctx.beginPath();points.forEach((point,index)=>index?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));ctx.closePath();ctx.fillStyle=owner.faction==="player"?"#53cdb412":"#dc675f12";ctx.fill();}}
  }

  function elevation(x,y){
    const i=clamp(Math.floor(x),0,N-1),j=clamp(Math.floor(y),0,N-1);
    return ground(at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),x-i,y-j);
  }
  const landscape=document.createElement('canvas');
  let landKey='',cacheX=0,cacheY=0;
  const landscapeKey=()=>[worldSeed,N,water,season,camera.rotation,view.tw,canvas.width,canvas.height,view.dpr,...bogs,...houses.map(h=>[h.x,h.y,h.level,h.faction])].join('/');
  function drawLandscape(tiles,pad,offset,shiftX,shiftY){
    const key=landscapeKey();
    if(key!==landKey||Math.max(Math.abs(shiftX),Math.abs(shiftY))>pad-10){
      cacheX=offset.x-view.shakeX;cacheY=offset.y-view.shakeY;shiftX=shiftY=0;
      landscape.width=canvas.width+Math.ceil(2*pad*view.dpr);
      landscape.height=canvas.height+Math.ceil(2*pad*view.dpr);
      const main=ctx,sx=view.shakeX,sy=view.shakeY;
      try{
        ctx=landscape.getContext('2d');ctx.scale(view.dpr,view.dpr);ctx.translate(pad,pad);
        view.shakeX=view.shakeY=0;
        for(const {x,y} of tiles)paintPlot(ctx,iso,x,y,[at(x,y),at(x+1,y),at(x+1,y+1),at(x,y+1)],water,season==='winter',bogs.has(x+','+y),worldSeed,view.tw);
        const planted=new Set();
        for(const h of houses){
          for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
            const x=Math.floor(h.x)+i,y=Math.floor(h.y)+j,id=x+","+y;
            if(x<0||y<0||x>=N||y>=N||planted.has(id)||!isFlat(x,y)||!dry(x,y)||bogs.has(id))continue;
            planted.add(id);
            ctx.lineWidth=view.tw*.026;
            ctx.strokeStyle=season==="winter"?"#50464c33":h.faction==="player"?"#ffdf7759":"#f4975c66";
            for(let k=0;k<5;k++){
              const a=iso(x+.12,y+.15+k*.16,at(x,y)),b=iso(x+.88,y+.15+k*.16,at(x,y));
              ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
            }
          }
        }
        landKey=key;
      }finally{ctx=main;view.shakeX=sx;view.shakeY=sy}
    }
    ctx.drawImage(landscape,shiftX+view.shakeX-pad,shiftY+view.shakeY-pad,landscape.width/view.dpr,landscape.height/view.dpr);
  }

  function drawFrontierResource(node){const image=frontierResourceSprites[node.type],z=tileHeight(clamp(Math.floor(node.x),0,N-1),clamp(Math.floor(node.y),0,N-1));if(!image?.complete||z<=water)return;const p=iso(node.x,node.y,z+.02),width=view.tw*({forest:.62,mine:.64,farm:1.05}[node.type]||.75),height=width*image.naturalHeight/image.naturalWidth;ctx.save();ctx.globalAlpha=clamp(node.amount/35,.45,1);ctx.drawImage(image,p.x-width/2,p.y-height*.78,width,height);ctx.restore();}
  function drawLandmark(item){
    const z=elevation(item.x,item.y);if(z<=water)return;
    const image=sceneryAtlas(),p=iso(item.x,item.y,z+.03);if(!image?.complete||!image.naturalWidth)return;
    const source=sceneryCell(image.naturalWidth,image.naturalHeight,item.type,item.variant),width=view.tw*(item.type==="tree"?1.28:.9),height=width*source.sh/source.sw;
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.fillStyle=item.scar?"#211b1a99":"#090b0d5c";ctx.beginPath();ctx.ellipse(p.x,p.y+2,width*(item.type==="tree"?.2:.28),height*.055,0,0,Math.PI*2);ctx.fill();ctx.drawImage(image,source.sx,source.sy,source.sw,source.sh,p.x-width/2,p.y-height*.92,width,height);
    if(item.scar){ctx.strokeStyle="#e07845";ctx.lineWidth=Math.max(1,view.tw/72*1.4);ctx.beginPath();ctx.moveTo(p.x-width*.08,p.y-height*.3);ctx.lineTo(p.x+width*.03,p.y-height*.2);ctx.lineTo(p.x-width*.02,p.y-height*.1);ctx.lineTo(p.x+width*.12,p.y-height*.02);ctx.stroke();}
    ctx.restore();
  }

  const buildProgress=h=>clamp((simElapsed-(h.builtAt??-12))/(2.2+h.level*.55),0,1);
  const masonry=new WeakMap();
  // Trace the actual rotated sprite at its alpha boundary. Each vertical
  // strip rises from its own ground contact, including the two flanking towers.
  function buildCourses(sprite,x,y,w,height,progress,h){
    let strips=masonry.get(sprite);
    if(!strips){
      const source=document.createElement("canvas");
      source.width=sprite.naturalWidth;source.height=sprite.naturalHeight;
      const c=source.getContext("2d");
      c.drawImage(sprite,0,0);
      const pixels=c.getImageData(0,0,source.width,source.height).data;
      strips=[];
      for(let i=0;i<source.width;i++){
        let bottom=source.height-1,top=0;
        const visible=j=>pixels[4*(j*source.width+i)+3]>95;
        while(bottom>=0&&!visible(bottom))bottom--;
        while(top<bottom&&!visible(top))top++;
        if(bottom>=0)strips.push([i,top,bottom+1]);
      }
      masonry.set(sprite,strips);
    }
    const sx=w/sprite.naturalWidth,sy=height/sprite.naturalHeight;
    const step=Math.min(1,Math.floor(23*progress)/22);
    ctx.save();ctx.beginPath();
    for(const [i,top,bottom] of strips){
      const fraction=Math.min(1,.11+step*(.96+.04*Math.cos(i*.12)));
      const cut=bottom-Math.ceil((bottom-top)*fraction);
      ctx.rect(x+i*sx,y+cut*sy,sx+.65,(bottom-cut)*sy);
    }
    ctx.clip();
    ctx.drawImage(sprite,x,y,w,height);
    ctx.restore();
    if(matchMedia("(prefers-reduced-motion: reduce)").matches||!strips.length)return;
    for(let k=0;k<9;k++){
      const t=(simElapsed*1.8+k*.37)%1;
      const [i,top,bottom]=strips[Math.floor(((k*.618+h.y*.1)%1)*strips.length)];
      const py=y+(bottom-(bottom-top)*(.11+.96*step))*sy;
      ctx.globalAlpha=.65*(1-t);ctx.fillStyle=k%2?"#ffe9af":"#dbb17a";
      ctx.fillRect(x+i*sx+Math.sin(k)*t*6,py-t*12,2,2);
    }
    ctx.globalAlpha=1;
  }

  function drawHouse(h) {
    const z=tileHeight(Math.floor(h.x),Math.floor(h.y));if(z<=water)return;
    const base=iso(h.x,h.y,z),unit=view.tw*(h.level===4?2.84:1);
    ctx.save();ctx.translate(base.x,base.y);
    ctx.fillStyle=h.level===4?(season==="winter"?"#e2e9ec":"#74943b"):"#302f222d";ctx.beginPath();
    ctx.moveTo(-unit*.5,0);ctx.lineTo(0,-unit*.25);ctx.lineTo(unit*.5,0);ctx.lineTo(0,unit*.25);ctx.closePath();ctx.fill();
    if(h.level===4&&buildProgress(h)<1){
      ctx.strokeStyle="#695a46";ctx.lineWidth=unit*.024;ctx.stroke();
      ctx.strokeStyle="#c5b59a";ctx.lineWidth=unit*.016;ctx.stroke();
      ctx.strokeStyle="#87735d";ctx.setLineDash([unit*.004,unit*.028]);ctx.stroke();
    }

    ctx.restore();
    const progress=buildProgress(h);
    const sprite=buildingSprite(h);if(sprite.complete&&sprite.naturalWidth){const q=iso(h.x,h.y,z),scale=BUILDING_SCALES[h.level-1],anchor=BUILDING_ANCHORS[h.level-1][camera.rotation],w=view.tw*scale,hh=w*sprite.naturalHeight/sprite.naturalWidth,x=q.x-w/2+view.tw*BUILDING_X_OFFSETS[h.level-1];ctx.save();ctx.imageSmoothingEnabled=false;if(progress<1){
        buildCourses(sprite,x,q.y-hh*anchor,w,hh,progress,h);
        ctx.restore();return;
      }
      ctx.drawImage(sprite,x,q.y-hh*anchor,w,hh);ctx.restore();if(h.level===4){drawCastleThreshold(h,z);drawCastleFlag(h,z);}else drawBuildingFlag(h,q,w,hh,anchor);
      if(h.hp<(20+h.level*10)*.72){
        ctx.save();
        for(let i=0;i<5;i++){
          const age=(elapsed*.75+i/5)%1;
          ctx.fillStyle=age<.2?"#ffad41":"#352d30";ctx.globalAlpha=.85*(1-age);
          ctx.beginPath();ctx.arc(q.x+w*.19+age*10,q.y-hh*.42-age*34,3+age*6,0,Math.PI*2);ctx.fill();
        }
        ctx.restore();
      }
      return;}
    // Never substitute the retired procedural building art while a raster is
    // decoding (or after a failed request). A brief plot-sized foundation is
    // honest about loading state and cannot be mistaken for a real stage.
    const half=h.level===4?1.5:.5,foundation=[[h.x-half,h.y-half],[h.x+half,h.y-half],[h.x+half,h.y+half],[h.x-half,h.y+half]].map(([x,y])=>iso(x,y,z+.01));ctx.save();ctx.fillStyle=colors[h.faction]+"24";ctx.strokeStyle=colors[h.faction]+"80";ctx.lineWidth=1;ctx.setLineDash([3,3]);ctx.beginPath();foundation.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();return;
  }

  function drawCastleCourtyards(){for(const h of houses){if(h.level!==4||buildProgress(h)<1)continue;const occupants=people.filter(p=>Math.abs(p.x-h.x)<.82&&Math.abs(p.y-h.y)<.72);if(!occupants.length)continue;for(const p of occupants.sort((a,b)=>depthOf(a)-depthOf(b)))drawPerson(p);drawCastleFront(h);}}
  function drawSettlementFootprintGuides(){for(const h of houses){if(castleFootprintMode&&!artTestMode&&h.level!==4)continue;const z=tileHeight(Math.floor(h.x),Math.floor(h.y)),half=h.level===4?1.5:.5,points=[[h.x-half,h.y-half],[h.x+half,h.y-half],[h.x+half,h.y+half],[h.x-half,h.y+half]].map(([x,y])=>iso(x,y,z)),byY=[...points].sort((a,b)=>a.y-b.y),rear=byY[0],front=byY[3],sides=byY.slice(1,3).sort((a,b)=>a.x-b.x);ctx.save();ctx.strokeStyle="#6ee7e0dd";ctx.lineWidth=1.5;ctx.setLineDash([5,3]);ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);ctx.closePath();ctx.stroke();ctx.setLineDash([]);for(const [p,color] of [[front,"#ffd764"],[sides[0],"#67e7dc"],[sides[1],"#67e7dc"],[rear,"#b4a6ff"]]){ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,3.5,0,Math.PI*2);ctx.fill();}ctx.restore();}}
  function castleScreenCorners(h,z){return [[h.x-1.5,h.y-1.5],[h.x+1.5,h.y-1.5],[h.x+1.5,h.y+1.5],[h.x-1.5,h.y+1.5]].map(([x,y])=>iso(x,y,z)).sort((a,b)=>a.y-b.y);}
  function drawCastleThreshold(h,z){const front=castleScreenCorners(h,z)[3],w=view.tw*.105,d=view.th*.17;ctx.save();ctx.fillStyle="#bdb8aa";ctx.strokeStyle="#4b4947";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(front.x,front.y);ctx.lineTo(front.x-w,front.y-d);ctx.lineTo(front.x,front.y-d*1.65);ctx.lineTo(front.x+w,front.y-d);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  function drawWavingFlag(h,base,top,size=1){const reduced=prefs.motion,t=reduced?0:elapsed*4.1,dir=camera.rotation===1||camera.rotation===2?-1:1,wave=Math.sin(t+h.x*.7+h.y*.3),s=Math.max(.68,size);ctx.save();ctx.strokeStyle="#493722";ctx.lineWidth=Math.max(1,camera.zoom*.9*s);ctx.beginPath();ctx.moveTo(base.x,base.y);ctx.lineTo(top.x,top.y);ctx.stroke();ctx.fillStyle=colors[h.faction];ctx.strokeStyle="#f2d98d";ctx.lineWidth=.75;ctx.beginPath();ctx.moveTo(top.x,top.y+1);ctx.bezierCurveTo(top.x+dir*(9+wave*2)*s,top.y-(2+wave)*s,top.x+dir*(15-wave)*s,top.y+(4+wave)*s,top.x+dir*(22+wave*2)*s,top.y+2*s);ctx.lineTo(top.x+dir*(16-wave)*s,top.y+(10+wave*.6)*s);ctx.bezierCurveTo(top.x+dir*10*s,top.y+(7-wave)*s,top.x+dir*5*s,top.y+(8+wave)*s,top.x,top.y+7*s);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();}
  function drawBuildingFlag(h,q,w,hh,anchor){const topY=q.y-hh*anchor,side=camera.rotation===1||camera.rotation===2?-1:1,base={x:q.x+side*w*(h.level===3?.22:.18),y:topY+hh*(h.level===3?.34:.3)},mast=Math.max(14,w*(h.level===3?.28:.23)),top={x:base.x,y:base.y-mast};drawWavingFlag(h,base,top,h.level===3?.76:.64);}
  function drawCastleFlag(h,z){const corners=castleScreenCorners(h,z),center=iso(h.x,h.y,z),side=corners.slice(1,3).sort((a,b)=>b.x-a.x)[0],base={x:side.x*.84+center.x*.16,y:side.y*.84+center.y*.16-12},top={x:base.x,y:base.y-Math.max(32,view.th*1.15)};drawWavingFlag(h,base,top,1);}
  function depthOf(v){const p=rotated(v.x,v.y);return p.x+p.y;}
  function drawCastleFront(h){const z=tileHeight(Math.floor(h.x),Math.floor(h.y));if(z<=water)return;const sprite=buildingSprite(h);if(!sprite.complete||!sprite.naturalWidth)return;const q=iso(h.x,h.y,z),w=view.tw*BUILDING_SCALES[3],hh=w*sprite.naturalHeight/sprite.naturalWidth,cut=.61,sy=Math.floor(sprite.naturalHeight*cut),sh=sprite.naturalHeight-sy,dy=q.y-hh*BUILDING_ANCHORS[3][camera.rotation]+hh*cut,x=q.x-w/2+view.tw*BUILDING_X_OFFSETS[3];ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,0,sy,sprite.naturalWidth,sh,x,dy,w,hh*(1-cut));ctx.restore();}

  function drawHouseLabel(h,used=[]){if(prefs.labels==="Off"||prefs.labels==="Contextual"&&h!==inspected&&h.pop<h.cap&&dist(camera,h)>3&&!(h.threat>simElapsed))return;const z=tileHeight(Math.floor(h.x),Math.floor(h.y));if(z<=water)return;const sprite=buildingSprite(h),base=iso(h.x,h.y,z),scale=BUILDING_SCALES[h.level-1],anchor=BUILDING_ANCHORS[h.level-1][camera.rotation],spriteHeight=sprite.complete&&sprite.naturalWidth?view.tw*scale*sprite.naturalHeight/sprite.naturalWidth:0,p=spriteHeight?{x:base.x,y:base.y-spriteHeight*anchor}:iso(h.x,h.y,z+[0,1.42,1.78,2.38,4.18][h.level]),label=(h.threat>simElapsed?"⚔ ":"")+(prefs.symbols?symbols[h.faction]+" ":"")+(camera.zoom<1.35?`${h.pop}/${h.cap}`:`${buildProgress(h)<1?HOUSE_NAMES[h.level]+" "+Math.floor(buildProgress(h)*100)+"%":HOUSE_NAMES[h.level]} · ${h.pop}/${h.cap}`);ctx.save();ctx.font="bold 10px ui-monospace,SFMono-Regular,monospace";ctx.textAlign="center";const width=Math.ceil(ctx.measureText(label).width)+10,x=clamp(p.x,width/2+4,view.w-width/2-4);let y=clamp(p.y-17,5,view.h-18),attempts=0;while(attempts++<5&&used.some(r=>x+width/2>r.x&&x-width/2<r.x+r.w&&y+13>r.y&&y<r.y+13))y=Math.max(5,y-15);used.push({x:x-width/2,y,w:width});ctx.fillStyle="#080b10d9";ctx.fillRect(x-width/2,y,width,13);ctx.strokeStyle=colors[h.faction];ctx.lineWidth=1;ctx.strokeRect(x-width/2,y,width,13);ctx.fillStyle="#f2ead2";ctx.fillText(label,x,y+10);ctx.restore();}

  function drawFollowerShadow(q,size,champion,leader){const rx=size*(champion?.26:leader?.24:.22),ry=size*.075;ctx.save();ctx.translate(q.x,q.y);ctx.scale(rx,ry);const fade=ctx.createRadialGradient(0,0,0,0,0,1);fade.addColorStop(0,"#07090c4d");fade.addColorStop(.48,"#07090c35");fade.addColorStop(1,"#07090c00");ctx.fillStyle=fade;ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();}
  // Tint only the red fabric, heraldry and plumes on the rival half of
  // each atlas. Cache the result for every frame and unit on that team.
  const teamSheets=new WeakMap();
  function teamSheet(atlas,faction){
    if(faction!=="rival2"&&faction!=="rival3")return atlas;
    let sheets=teamSheets.get(atlas);
    if(!sheets){sheets=new Map();teamSheets.set(atlas,sheets)}
    if(sheets.has(faction))return sheets.get(faction);
    const sheet=document.createElement("canvas");
    const w=sheet.width=atlas.naturalWidth,h=sheet.height=atlas.naturalHeight/2;
    const paint=sheet.getContext("2d");
    paint.drawImage(atlas,0,-h);
    const pixels=paint.getImageData(0,0,w,h),rgba=pixels.data;
    const gold=faction==="rival2";
    for(let i=0;i<rgba.length;i+=4){
      const r=rgba[i],g=rgba[i+1],b=rgba[i+2],red=r-Math.max(g,b);
      // Exclude warm browns (wood and skin) and neutral metal highlights.
      if(!rgba[i+3]||red<Math.max(10,r*.22)||g-b>red*.38)continue;
      const tone=Math.min(g,b),shade=r-tone;
      rgba[i]=tone+shade*(gold ? 1.22 : .79);
      rgba[i+1]=tone+shade*(gold ? .79 : .41);
      rgba[i+2]=gold ? tone-shade*.24 : tone+shade*1.36;
    }
    paint.putImageData(pixels,0,0);
    sheets.set(faction,sheet);
    return sheet;
  }
  function drawRasterFollower(p,q,c,walk,fight){const champion=p.champion,leader=p.leader&&!champion,atlas=champion?championAnimationSprites:followerAnimationSprites;if(!atlas.complete||!atlas.naturalWidth)return false;const tier=leader?3:bandTier(p),rows=champion?2:6,row=champion?(p.faction==="player"?0:1):(p.faction==="player"?0:3)+tier-1,frame=fight||p.working?3+Math.floor((elapsed+p.id*.03125)*(fight?9:6))%3:
        (p.movingUntil||0)>elapsed?[0,1,0,2][Math.floor((p.stride||0)*13)%4]:0,sw=atlas.naturalWidth/6,sh=atlas.naturalHeight/rows,size=view.tw*(champion?.74:leader?.7:.58+(tier-1)*.06),moving=(p.movingUntil||0)>elapsed,bob=moving&&!fight?Math.abs(walk)*-.2:0,dy=q.y-size*.968,bacing=p.facing===-1?-1:1;drawFollowerShadow(q,size,champion,leader);ctx.save();ctx.imageSmoothingEnabled=false;const turning=clamp((elapsed-(p.turned??-1))/.13,0,1);
    const lunge=fight&&frame===4?.085:0;
    ctx.translate(q.x,q.y);ctx.scale(bacing*(.58+.42*turning),1);
    ctx.transform(1,0,-lunge,1,0,0);
    const breath=moving||fight||p.working?0:Math.sin(elapsed*3+p.id)*size*.016;
    const sheet=teamSheet(atlas,p.faction);
    const sourceRow=sheet===atlas?row:row-rows/2;
    ctx.drawImage(sheet,frame*sw,sourceRow*sh,sw,sh,-size/2,-size*.968-breath,size,size+breath);
    if(p.working){
      ctx.strokeStyle="#ffd688";ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(size*.23,-size*.26);ctx.lineTo(size*.38,-size*.08);ctx.lineTo(size*.48,-size*.17);ctx.stroke();
    }
    ctx.restore();const readout=followerReadout(p),members=bandSize(p);ctx.save();if(leader){ctx.strokeStyle="#f3ce68";ctx.lineWidth=2;ctx.beginPath();ctx.arc(q.x,dy+size*.49,size*.27,Math.PI*.12,Math.PI*.88);ctx.stroke();}if(champion||leader||fight&&order!=="reckoning"||readout.condition==="fading"||readout.condition==="wounded"){ctx.fillStyle="#07090cd9";ctx.fillRect(q.x-10,dy-3,20,3);ctx.fillStyle=readout.condition==="fading"?"#f3d77a":c;ctx.fillRect(q.x-10,dy-3,20*readout.strength/readout.maximum,3);}if(prefs.symbols){ctx.font="bold 12px Georgia";ctx.strokeStyle="#161a23";ctx.lineWidth=3;ctx.fillStyle=c;ctx.strokeText(symbols[p.faction],q.x-12,dy);ctx.fillText(symbols[p.faction],q.x-12,dy)}if(prefs.units==="Always"&&!champion&&members>1&&(!fight||order!=="reckoning")){ctx.fillStyle="#080b10dd";ctx.beginPath();ctx.arc(q.x+size*.25,dy+size*.15,7,0,Math.PI*2);ctx.fill();ctx.strokeStyle=c;ctx.stroke();ctx.fillStyle="#fff4d2";ctx.font="bold 9px ui-monospace";ctx.textAlign="center";ctx.fillText(String(members),q.x+size*.25,dy+size*.15+3);}ctx.restore();return true;}

  function drawPerson(p) {
    const z=Math.max(water,elevation(p.x,p.y));
    const q = iso(p.x, p.y, z), c = colors[p.faction],walk=Math.sin(p.age*9+p.id)*2,fight=championTestMode||(p.combatUntil||0)>elapsed,slash=fight?Math.sin(elapsed*22+p.id)*7:0;
    if(drawRasterFollower(p,q,c,walk,fight))return;
    ctx.save();ctx.translate(q.x,q.y+(fight?Math.sin(elapsed*28+p.id):Math.abs(walk)*-.35));ctx.scale(1.35,1.35);
    ctx.fillStyle="#07090ca0";ctx.beginPath();ctx.ellipse(0,4,6,2.5,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#292832";ctx.lineCap="round";ctx.lineWidth=3.2;ctx.beginPath();ctx.moveTo(-1,-2);ctx.lineTo(-3+walk,5);ctx.moveTo(1,-2);ctx.lineTo(3-walk,5);ctx.stroke();ctx.fillStyle=p.champion?"#e5bd55":c;ctx.beginPath();ctx.moveTo(-5,-12);ctx.lineTo(5,-12);ctx.lineTo(4,-2);ctx.lineTo(0,1);ctx.lineTo(-4,-2);ctx.closePath();ctx.fill();ctx.strokeStyle="#25242b";ctx.stroke();ctx.strokeStyle=p.champion?"#f6d06b":c;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-3,-9);ctx.lineTo(-6,-4-walk*.3);ctx.moveTo(3,-9);ctx.lineTo(6,-5+walk*.3);ctx.stroke();
    ctx.fillStyle="#e5c8a3";ctx.beginPath();ctx.arc(0,-15,p.leader?4.2:3.7,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#6d5142";ctx.stroke();ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-4.5,-16);ctx.lineTo(0,-21);ctx.lineTo(4.5,-16);ctx.closePath();ctx.fill();
    ctx.strokeStyle="#e8e1c9";ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(5,-6);ctx.lineTo(9+slash,-14-slash*.4);ctx.stroke();ctx.fillStyle="#8d949d";ctx.beginPath();ctx.moveTo(9+slash,-14-slash*.4);ctx.lineTo(12+slash,-17-slash*.4);ctx.lineTo(10+slash,-12-slash*.4);ctx.fill();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(-5,-7,3,0,Math.PI*2);ctx.stroke();if(p.leader){ctx.strokeStyle="#f3ce68";ctx.strokeRect(-6,-23,12,3)}if(p.champion){ctx.strokeStyle="#f6d06b";ctx.beginPath();ctx.arc(0,-9,10,0,Math.PI*2);ctx.stroke()}const readout=followerReadout(p);if(fight||p.leader||p.champion||readout.condition==="fading"||readout.condition==="wounded"){ctx.fillStyle="#07090cd9";ctx.fillRect(-9,-27,18,3);ctx.fillStyle=readout.condition==="fading"?"#f3d77a":c;ctx.fillRect(-9,-27,18*readout.strength/readout.maximum,3);}ctx.restore();
  }

  function addBattleFx(x,y,type="hit",color="#f4d36b",label="",count=1){if(battleFx.length>140)battleFx.shift();battleFx.push({x,y,type,count,color:type==="fall"?"transparent":color,casualtyColor:type==="fall"?color:null,label,age:0,life:type==="fall"||type==="merge"||type==="rank"?2.4:.65});if(type==="hit"&&dist(camera,{x,y})<10&&cueAllowed(elapsed,lastSoundAt,.2)){playSfx(swordVariant++%2?"sword2":"sword1");lastSoundAt=elapsed;}}
  function casualtyGroups(){const falls=battleFx.filter(fx=>fx.type==="fall");if(!falls.length)return[];let cellX=28,cellY=18,groups=[];do{groups=[];for(const fx of falls){const z=Math.max(water,elevation(fx.x,fx.y)),p=iso(fx.x,fx.y,z+.11),color=fx.casualtyColor||fx.color,key=`${color}:${Math.round(p.x/cellX)}:${Math.round(p.y/cellY)}`,existing=groups.find(group=>group.key===key);if(existing){const n=fx.count||1;existing.x+=(fx.x-existing.x)*n/(existing.count+n);existing.y+=(fx.y-existing.y)*n/(existing.count+n);existing.count+=n;existing.age=Math.min(existing.age,fx.age);existing.life=Math.max(existing.life,fx.life);}else groups.push({key,color,x:fx.x,y:fx.y,count:fx.count||1,age:fx.age,life:fx.life});}cellX*=1.45;cellY*=1.45;}while(groups.length>14&&cellX<180);return groups;}
  function drawCasualtyGroup(group){const reduced=prefs.motion,z=tileHeight(clamp(Math.floor(group.x),0,N-1),clamp(Math.floor(group.y),0,N-1)),p=iso(group.x,group.y,z+.11),t=clamp(group.age/group.life,0,1),alpha=1-t,ringScale=reduced?1:.65+t*.85,labelLift=reduced?0:t*16;ctx.save();ctx.translate(p.x,p.y-3);if(!reduced&&t<.18)ctx.rotate((t/.18-1)*1.3);ctx.globalAlpha=alpha*.9;ctx.strokeStyle=group.color;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,5,(11+Math.min(5,group.count))*ringScale,(4.5+Math.min(2,group.count*.3))*ringScale,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=Math.min(1,alpha*1.5);ctx.fillStyle="#17151a";ctx.strokeStyle=group.color;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-8,1);ctx.lineTo(7,-3);ctx.stroke();ctx.beginPath();ctx.arc(9,-4,3,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle=group.color;ctx.beginPath();ctx.moveTo(-7,-1);ctx.lineTo(-1,-9);ctx.lineTo(3,-2);ctx.closePath();ctx.fill();ctx.globalAlpha=alpha;ctx.fillStyle="#fff1ca";ctx.font="bold 9px ui-monospace";ctx.textAlign="center";ctx.fillText(`−${group.count}`,0,-13-labelLift);ctx.restore();ctx.textAlign="start";}
  function drawBattleEffects(){for(const fx of battleFx){const z=Math.max(water,elevation(fx.x,fx.y)),p=iso(fx.x,fx.y,z+.1),t=fx.age/fx.life;ctx.save();ctx.globalAlpha=1-t;if(miracles[fx.type])drawMiracle(fx,t);else if(fx.type==="earth"||fx.type==="blessing"||fx.type==="blight"||fx.type==="wave"){
      const r=view.tw*(.14+t*(fx.type==="earth"?.31:fx.type==="blessing"?.7:3.2));
      ctx.strokeStyle=fx.color;ctx.lineWidth=3;ctx.beginPath();
      ctx.ellipse(p.x,p.y,r,r*.46,0,0,Math.PI*2);ctx.stroke();
      ctx.fillStyle=fx.color;
      for(let i=0;i<18;i++){
        const a=i*2.4,dr=r*(.6+.4*Math.sin(i));
        ctx.fillRect(p.x+Math.cos(a)*dr,p.y+Math.sin(a)*dr*.46-35*Math.sin(t*Math.PI),3,7);
      }
    }else if(fx.type==="fall"){ctx.strokeStyle=fx.color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x-6,p.y);ctx.lineTo(p.x+7,p.y-4);ctx.stroke();}else if(fx.type==="quake"){ctx.translate(p.x,p.y);ctx.strokeStyle=fx.color;ctx.lineWidth=2.4;for(let ring=0;ring<3;ring++){const r=view.tw*(.45+t*2.4+ring*.48);ctx.beginPath();ctx.ellipse(0,0,r,r*.5,0,0,Math.PI*2);ctx.stroke();}ctx.strokeStyle="#3a211d";ctx.lineWidth=3;for(let i=0;i<9;i++){const a=i*Math.PI*2/9+.25,r=view.tw*(.5+t*2.2);ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.16,Math.sin(a)*r*.08);ctx.lineTo(Math.cos(a+.12)*r*.48,Math.sin(a+.12)*r*.24);ctx.lineTo(Math.cos(a-.08)*r,Math.sin(a-.08)*r*.5);ctx.stroke();}}else if(fx.type==="volcano"){ctx.translate(p.x,p.y);ctx.fillStyle="#d95532";ctx.beginPath();ctx.ellipse(0,0,view.tw*(.5+t*1.7),view.th*(.38+t*.7),0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#ffbd58";ctx.lineWidth=3;ctx.stroke();for(let i=0;i<14;i++){const a=i*2.4,r=view.tw*(.2+t*(.7+(i%4)*.18)),rise=Math.sin(Math.PI*t)*view.th*(1.2+(i%3)*.45);ctx.fillStyle=i%2?"#ffcb65":"#7a3028";ctx.beginPath();ctx.arc(Math.cos(a)*r,Math.sin(a)*r*.45-rise,2+(i%3),0,Math.PI*2);ctx.fill();}}else if(fx.type==="merge"){if(order==="reckoning"||people.length>110){ctx.restore();continue}ctx.translate(p.x,p.y-13);const gap=14*(1-t);ctx.strokeStyle=fx.color;ctx.lineWidth=2;for(const side of [-1,1]){ctx.beginPath();ctx.arc(side*gap,0,4,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.moveTo(side*gap,0);ctx.lineTo(side*3,0);ctx.stroke();}ctx.globalAlpha=Math.min(1,(1-t)*2);ctx.fillStyle="#fff3c4";ctx.font="bold 9px ui-monospace";ctx.textAlign="center";ctx.fillText("MERGE",0,-10-t*8);}else if(fx.type==="rank"){ctx.translate(p.x,p.y-20-t*12);ctx.globalAlpha=Math.min(1,(1-t)*2);ctx.fillStyle="#100e09d9";ctx.strokeStyle=fx.color;ctx.lineWidth=1.5;ctx.font="bold 10px ui-monospace";ctx.textAlign="center";const width=ctx.measureText(fx.label).width+12;ctx.fillRect(-width/2,-10,width,15);ctx.strokeRect(-width/2,-10,width,15);ctx.fillStyle="#fff3c4";ctx.fillText(fx.label,0,1);}else{ctx.translate(p.x,p.y-12);ctx.strokeStyle=fx.color;ctx.lineWidth=2;for(let i=0;i<6;i++){const a=i*Math.PI/3+fx.age*4,r=4+t*13;ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.35,Math.sin(a)*r*.35);ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);ctx.stroke();}ctx.fillStyle="#fff3c4";ctx.beginPath();ctx.arc(0,0,3*(1-t),0,Math.PI*2);ctx.fill();}ctx.restore();}ctx.textAlign="start";}
  function drawReckoningBanner(){if(order!=="reckoning"||over)return;const title=reckoningPhase==="march"?"THE HOSTS CONVERGE":reckoningPhase==="clash"?"THE LAST BATTLE":"THE RECKONING",summary=activeFactionDefs().map(def=>`${def.id==="player"?"YOU":def.name.toUpperCase()}${control.guard===def.id?" ◇":""} ${population(def.id)}`).join(" · ");ctx.save();if(view.w<790){ctx.translate(view.w/2,56);ctx.scale(Math.min(1,view.w/440),Math.min(1,view.w/440));ctx.translate(-view.w/2,0)}ctx.textAlign="center";ctx.fillStyle="#080a0dd9";ctx.fillRect(view.w/2-210,22,420,48);ctx.strokeStyle="#e8c963";ctx.strokeRect(view.w/2-210,22,420,48);ctx.fillStyle="#f3d77a";ctx.font="bold 18px ui-monospace";ctx.fillText(title,view.w/2,44);ctx.fillStyle="#eee4ca";ctx.font="11px ui-monospace";ctx.fillText(paused?summary:`${summary}  ·  ${Math.ceil(battleClock.march)||"FIGHT"}`,view.w/2,61);ctx.restore();}
  function drawOffscreenMarkers(){
    const fighters=people.filter(p=>(p.combatUntil||0)>elapsed&&visibleFrontierObject(p)),groups=[{name:"BATTLE",color:"#f3d77a",items:fighters},{name:"YOUR TRIBE",color:colors.player,items:people.filter(p=>p.faction==="player")},...council().map(({name,id,color})=>({name:name.toUpperCase(),color,items:people.filter(p=>p.faction===id)})),{name:"BEACON",color:"#e7bb55",items:[beacon]}],slots={left:0,right:0,top:0,bottom:0},m=38;
    for(const group of groups){if(!group.items.length)continue;const projected=group.items.map(item=>({item,p:iso(item.x,item.y)})),visible=projected.filter(v=>v.p.x>=m&&v.p.x<=view.w-m&&v.p.y>=m&&v.p.y<=view.h-m&&tileHeight(clamp(Math.floor(v.item.x),0,N-1),clamp(Math.floor(v.item.y),0,N-1))>water);if(visible.length){if(["YOUR TRIBE","VEYRA","ORUN"].includes(group.name)&&visible.every(v=>houses.some(h=>dist(h,v.item)<1.2))){const v=visible[0];ctx.fillStyle="#080b10d9";ctx.strokeStyle=group.color;ctx.fillRect(v.p.x-4,v.p.y-36,8,8);ctx.strokeRect(v.p.x-4,v.p.y-36,8,8);ctx.fillStyle=group.color;ctx.font="bold 9px ui-monospace";ctx.textAlign="center";ctx.fillText(group.name,v.p.x,v.p.y-41);}continue;}const target=[...group.items].sort((a,b)=>dist(a,camera)-dist(b,camera))[0],p=iso(target.x,target.y);let x=clamp(p.x,m,view.w-m),y=clamp(p.y,m,view.h-m);const edge=p.x<m?"left":p.x>view.w-m?"right":p.y<m?"top":"bottom",offset=slots[edge]++*22;if(edge==="left"||edge==="right")y=clamp(y+offset,m,view.h-m);else x=clamp(x+offset,m,view.w-m);const angle=Math.atan2(p.y-view.h/2,p.x-view.w/2);ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle="#080b10df";ctx.strokeStyle=group.color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-8,-8);ctx.lineTo(-8,8);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();ctx.fillStyle=group.color;ctx.font="bold 9px ui-monospace";ctx.textAlign=x<view.w/2?"left":"right";const labelX=x+(x<view.w/2?14:-14),labelY=y+3;if(group.name==="BEACON"){ctx.strokeStyle="#111a20";ctx.lineWidth=3;ctx.lineJoin="round";ctx.strokeText(group.name,labelX,labelY);}ctx.fillText(group.name,labelX,labelY);}ctx.textAlign="start";}

  function drawBeacon(b) { const z=Math.max(water,elevation(b.x,b.y));const q=iso(b.x,b.y,z),pulse=9+Math.sin(elapsed*3)*2;ctx.save();ctx.translate(q.x,q.y);ctx.strokeStyle=season==="winter"?"#173643":"#5a4214";ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,-10,pulse,0,Math.PI*2);ctx.moveTo(0,1);ctx.lineTo(0,-21);ctx.stroke();ctx.strokeStyle="#f2c953";ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(0,-10,pulse,0,Math.PI*2);ctx.moveTo(0,1);ctx.lineTo(0,-21);ctx.stroke();ctx.fillStyle="#ffe18a";ctx.strokeStyle=season==="winter"?"#173643":"#5a4214";ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,-21,3.5,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.restore(); }

  function visibleTerrainHit(px,py){
    const tiles=[];
    // Invert the flat projection. Seven elevation steps and the corner
    // snap radius fit inside this neighbourhood at every camera rotation.
    const u=(px-view.ox)/view.tw,v=(py-view.oy)/view.th;
    const delta=worldDelta(u+v,v-u),cx=Math.floor(camera.x+delta.x),cy=Math.floor(camera.y+delta.y);
    for(let y=Math.max(0,cy-5);y<=Math.min(N-1,cy+5);y++)
    for(let x=Math.max(0,cx-5);x<=Math.min(N-1,cx+5);x++){
      const heights4=[at(x,y),at(x+1,y),at(x+1,y+1),at(x,y+1)],surfaceHeight=heights4.every(height=>height<=water)?water:null,worldCorners=[[x,y],[x+1,y],[x+1,y+1],[x,y+1]],corners=worldCorners.map(([cx,cy],index)=>{const screenHeight=Math.max(water,heights4[index]);return{world:{x:cx,y:cy},screen:iso(cx,cy,screenHeight),screenHeight};}),rot=rotated(x+.5,y+.5);
      if(Math.max(...corners.map(corner=>corner.screen.x))<0||Math.min(...corners.map(corner=>corner.screen.x))>view.w||Math.max(...corners.map(corner=>corner.screen.y))<0||Math.min(...corners.map(corner=>corner.screen.y))>view.h)continue;
      tiles.push({world:{x,y},depth:rot.x+rot.y,corners});
    }
    return pickVisibleTerrainHit(tiles,{x:px,y:py},Math.max(30,view.tw*.32));
  }

  function accessibleTerrainCorner(px,py){
    const corners=[];
    for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){
      const screenHeight=Math.max(at(x,y),water),screen=iso(x,y,screenHeight);
      if(screen.x<-view.tw||screen.x>view.w+view.tw||screen.y<-view.th*2||screen.y>view.h+view.th*2)continue;
      const p=rotated(x,y);
      corners.push({world:{x,y},screen,screenHeight,depth:p.x+p.y});
    }
    return pickAccessibleTerrainCorner(corners,{x:px,y:py},Math.max(12,Math.min(30,view.tw*.24)));
  }

  const nearestCorner=(px,py)=>originalGeometryStudy?accessibleTerrainCorner(px,py):visibleTerrainHit(px,py)?.corner||null;

  const nearestTile=(px,py)=>visibleTerrainHit(px,py)?.tile||null;

  function hasInfluence(x,y,id="player"){return mode==="sandbox"||people.some(p=>p.faction===id&&Math.hypot(p.x-x,p.y-y)<6.5)||houses.some(h=>h.faction===id&&Math.hypot(h.x-x,h.y-y)<7.5);}
  function spend(amount){if(mode==="sandbox")return true;if(mana<amount){say("Not enough influence.");return false;}mana-=amount;return true;}

  function shape(c, delta, faction="player") {
    if (!c||order==="reckoning"||match&&(match.wait||over||!population(faction))) return false;
    if (faction === "player" && !hasInfluence(c.x,c.y)) { say("Your influence does not reach that land."); return false; }
    if(requestMove(delta>0?3:4,c.x,c.y,0))return false;
    const plan=terrainPlan(c,delta);if(!plan.length){if(faction==="player")say(`That joint is already at the ${delta>0?"highest":"lowest"} useful level.`);return false;}
    if (faction === "player" && !spend(COST[delta>0?"raise":"lower"])) return false;
    landKey="";navigation=null;for(const change of plan)heights[change.y][change.x]=change.to;
    if(faction==="player"){
      stats.terrain+=plan.length;hoverCorner={...c,screenHeight:Math.max(water,at(c.x,c.y))};
      addBattleFx(c.x,c.y,"earth",delta>0?"#ffe999":"#aedbd2");
    }
    landmarkChange={cleared:0,primed:0};for(const item of [...landmarks])if(Math.hypot(item.x-c.x,item.y-c.y)<1.05){const ix=clamp(Math.floor(item.x),0,N-1),iy=clamp(Math.floor(item.y),0,N-1),wasPrimed=item.raisedForClearance,result=applyLandmarkShaping(item,delta,tileHeight(ix,iy)<=water+.05);if(result.cleared){landmarks.splice(landmarks.indexOf(item),1);landmarkChange.cleared+=1;}else{Object.assign(item,result.landmark);if(!wasPrimed&&item.raisedForClearance)landmarkChange.primed+=1;}}settlementChange=reconcileSettlements();return true;
  }

  function handleWorld(e,committedCorner=undefined) {
    if(((paused||match&&(match.wait||!population("player")))&&tool!=="inspect")||over)return; const r=canvas.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top; const t=nearestTile(px,py),c=resolveCommittedTerrainCorner(committedCorner,()=>nearestCorner(px,py));
    if(power){usePower(power,t);return;}
    if(tool==="beacon"){if(order==="reckoning")return;const obstacle=t&&landmarks.find(item=>Math.floor(item.x)===t.x&&Math.floor(item.y)===t.y);if(obstacle){say("Clear that tree or stone before placing the beacon.");return;}if(t&&requestMove(5,t.x,t.y,0)){setTool("inspect");return}if(t&&dry(t.x,t.y)&&spend(COST.beacon)){beacon={x:t.x+.5,y:t.y+.5};setTool("inspect");say("The beacon calls to your people.");}return;}
    const center=t?{x:t.x+.5,y:t.y+.5}:null,nearbyHouse=center?houses.find(q=>Math.max(Math.abs(q.x-center.x),Math.abs(q.y-center.y))<(q.level===4?1.8:1.2)):null;
    const inspectCandidates=tool==="inspect"?people.map(p=>{const q=iso(p.x,p.y,Math.max(water,elevation(p.x,p.y)));return{id:`person:${p.id}`,kind:"person",value:p,d:Math.hypot(q.x-px,q.y-py)};}).filter(v=>v.d<34).concat(nearbyHouse?[{id:`house:${houses.indexOf(nearbyHouse)}`,kind:"house",value:nearbyHouse,d:Math.hypot(iso(nearbyHouse.x,nearbyHouse.y).x-px,iso(nearbyHouse.x,nearbyHouse.y).y-py)}]:[]).sort((a,b)=>a.d-b.d):[],repeatedPick=inspectPick&&Math.hypot(inspectPick.x-px,inspectPick.y-py)<12,nearbyInspectable=nextInspectable(inspectCandidates,repeatedPick?inspectPick.id:null);
    inspected=nearbyInspectable?.kind==="house"?nearbyInspectable.value:null;if(nearbyInspectable){inspectPick={x:px,y:py,id:nearbyInspectable.id};if(nearbyInspectable.kind==="house")showInspection(describeSettlementInspection(nearbyInspectable.value));else{const nearbyPerson=nearbyInspectable.value,readout=followerReadout(nearbyPerson),owner=nearbyPerson.faction==="player"?"Your":`${factionName(nearbyPerson.faction)}'s`,experience=Math.max(0,Number(nearbyPerson.experience)||0),next=experience<3?`${(3-experience).toFixed(experience%1?1:0)} XP to fighter`:experience<8?`${(8-experience).toFixed(experience%1?1:0)} XP to warrior`:"top rank",maximum=followerMaximumHealth(nearbyPerson),lastHarmAt=Number.isFinite(nearbyPerson.lastHarmAt)?nearbyPerson.lastHarmAt:simElapsed,safeFor=Math.max(0,simElapsed-lastHarmAt),recovery=readout.strength>=maximum?"at full strength":safeFor>=10?"recovering slowly while safe":`recovery begins after ${Math.ceil(10-safeFor)} more safe seconds`;showInspection(`${owner} ${readout.role} is ${readout.condition}: strength ${readout.strength}/${readout.maximum} · veteran ${experience.toFixed(experience%1?1:0)} XP (${next}) · ${recovery}.${nearbyPerson.leader&&!nearbyPerson.champion?" The leader carries that people's beacon orders.":nearbyPerson.champion?" Champions move faster, cross rougher slopes, and assault dwellings.":" Consolidation preserves souls, health, and veteran experience."}`);}updateUI();return;}inspectPick=null;
    if(tool==="raise"||tool==="lower"){if(!c)say("Aim closer to a terrain joint.");else if(shape(c,tool==="raise"?1:-1)){playTone(tool==="raise"?510:230,.09,"triangle",.035);setStatus(`${tool==="raise"?"Raised":"Lowered"} the land.${landmarkFeedback()}${describeSettlementChange(settlementChange)||" Level a broad shelf for stronger dwellings."}`);}}
    else if(t){const item=landmarks.find(q=>Math.floor(q.x)===t.x&&Math.floor(q.y)===t.y);showInspection(item?item.type==="tree"||item.variant%2===0?`${item.type==="tree"?"Tree":"Dark stone"}: blocks new settlement sites. Sink this plot to the waterline to clear it.`:`Light stone: blocks new settlement sites. Raise its ground once, then lower it to clear it.`:`Land height ${tileHeight(t.x,t.y).toFixed(1)}${bogs.has(`${t.x},${t.y}`)?" · cursed bog":""}. Connected dry level plots—not scenery outside a footprint—determine an existing settlement's stage.`);}
    updateUI();
  }

  function boundRelief(raise=false){
    landKey="";
    heights=raise ? normalizePopulousTerrain(heights.map(row=>row.map(h=>7-h))).map(row=>row.map(h=>7-h)) : normalizePopulousTerrain(heights);
    for(const p of people)p.retarget=0;
  }

  function usePower(name,t,id="player",rotation=camera.rotation){
    if(match&&(match.wait||over||!population(id)))return;
    if(guest()){
      const k=match.api.spells.indexOf(name);
      if(k>=0&&(t||name==="champion"||name==="flood"))requestMove(6+k,t?.x||0,t?.y||0,rotation);
      selectPower(null);return;
    }
    const remote=id!=="player";
    if(name==="armageddon"&&!powerAvailability(name).available){say("Hold the Crown in Classic to earn Reckoning.");return;}
    if(paused){say("Resume the world before invoking a power.");selectPower(null);return;}
    const globalPower=name==="champion"||name==="flood"||name==="armageddon";if(!globalPower&&!t||order==="reckoning")return;
    const plan=miracles[name]?miraclePlan(name,t,id,rotation):null;
    if(miracles[name]&&(!plan||plan.error)){if(!remote)showFocusCue(plan?.error||"Choose a plot");return}
    const cost=COST[name];
    if(remote){
      if(courts[id].mana<cost||name==="champion"&&!people.some(p=>p.faction===id&&!p.champion))return;
      courts[id].mana-=cost;
    }else if(!spend(cost)){selectPower(null);return;}
    stats.powers++;if(plan)castMiracle(name,t,plan,id);if(!remote&&name==="champion"){stats.champions++;marchIndex=null}if(name==="quake"){battleFx.push({type:"quake",x:t.x+.5,y:t.y+.5,age:0,life:2.2,color:"#e8a45d"});clearLandmarksNear(t.x+.5,t.y+.5,3.4,"tree");for(let i=0;i<22;i++){const x=clamp(t.x+Math.floor(rand(-3,4)),0,N),y=clamp(t.y+Math.floor(rand(-3,4)),0,N),magnitude=Math.random()<.24?2:1;heights[y][x]=clamp(heights[y][x]+(Math.random()<.54?-magnitude:magnitude),0,7);}boundRelief();addBoulderField(t.x,t.y,3.1,worldRule(currentWorld).quakeRocks,true);const drowned=drownFloodedPeople(t,3.6),result=reconcileSettlements();playCue("earthquake");say(`The earth breaks; trees fall and new stone scars the land${currentWorld===2?" in a heavy field":""}. Unsupported dwellings shrink or fall.${drowned?` ${drowned} ${drowned===1?"walker drowns":"walkers drown"} in the shattered ground.`:""}${describeSettlementChange(result)}`,true);}
    if(name==="bog"){addBattleFx(t.x+.5,t.y+.5,"blight","#d18fea");playTone(82,.55,"triangle",.08);for(const cell of powerAffectedCells("bog",t,N))bogs.add(`${cell.x},${cell.y}`);say("A hungry bog stains the earth.");}
    if(name==="champion"){const leader=people.find(p=>p.faction===id&&p.leader&&!p.champion)||people.find(p=>p.faction===id&&!p.champion);if(leader){addBattleFx(leader.x,leader.y,"blessing","#ffe78a");leader.leader=true;leader.champion=true;leader.hp=Math.max(leader.hp,110);if(remote){courts[id].order="roam";courts[id].marchIndex=null}else{order="roam";setOrderIndicator("Champion hunt")};playCue("lightning");say(factionName(id)+" crowned a champion.");}}
    if(name==="flood"){addBattleFx(camera.x,camera.y,"wave","#acebff");water=Math.min(4,water+1);const result=reconcileSettlements();playCue("impact");say(`The waters climb; flooded foundations are abandoned.${describeSettlementChange(result)}`,true);}
    if(name==="volcano"){battleFx.push({type:"volcano",x:t.x+.5,y:t.y+.5,age:0,life:2.8,color:"#ff8b46"});clearLandmarksNear(t.x+.5,t.y+.5,3.8);for(const cell of powerAffectedCells("volcano",t,N)){const d=Math.hypot(cell.x-t.x,cell.y-t.y);heights[cell.y][cell.x]=clamp(heights[cell.y][cell.x]+Math.max(1,Math.round(4-d)),0,7);}boundRelief(true);addBoulderField(t.x,t.y,3.4,15,true);const forced=evacuateSettlements(t,3.5),result=reconcileSettlements();playCue("volcano");say(`A volcano destroys ${forced.destroyed} ${forced.destroyed===1?"settlement":"settlements"}; ${forced.evacuated} residents flee and ${forced.lost} are lost. The crater remains choked with stone.${describeSettlementChange(result)}`,true);}
    if(name==="armageddon"){
      control.guard=crownGuard();control.wards={};stats.battle=Math.max(stats.battle,Object.values(realmPopulations()).reduce((a,b)=>a+b,0));marchIndex=null;order="reckoning";battleClock=reckoningClock(realmPopulations());reckoningPhase="march";beacon={x:N/2,y:N/2};const formations=new Map();
      for(const resident of releaseForReckoning(houses)){
        const key=[resident.faction,resident.x,resident.y].join("/");
        const band=formations.get(key);
        if(band&&bandSize(band)<4){
          band.members++;band.hp+=10;awardBandExperience(band,resident.experience);
        }else formations.set(key,spawn(resident.faction,resident.x,resident.y,false,1,resident.experience));
      }
      houses=[];
      clearLandmarksNear(N/2,N/2,5.6);
      smoothPatch(N/2,N/2,5.6,Math.max(3,Math.ceil(water+1)));
      rivalIntent="The hosts are marching to the central field.";
      for(const p of people){raiseReckoningRoute(p);p.path=[];p.working=p.scouting=p.surveying=false;p.retarget=999;p.settle=999;}boundRelief(true);camera.x=N/2;camera.y=N/2;camera.zoom=1.18;formRanks();applyZoom();updateCameraReadout();setOrderIndicator("Reckoning");setMusicScene("reckoning");playCue("reckoning");say("The Reckoning begins. Every soul abandons shelter and marches to the world's heart.",true);$("#toast").classList.remove("show");}
    if(remote)return;
    selectPower(null);$("#focus-cue").classList.remove("show");hoverCorner=null;pointerView.inside=false;updateUI();
  }

  function update(dt){
    if(match){
      if(match.wait||match.stopped||match.end!==-2)return;
      if(guest()){
        if(!match.remotePaused)for(const fx of battleFx)fx.age=Math.min(fx.life,fx.age+dt);
        if(!match.remotePaused)for(const p of people){
          const f=Math.min(1,dt*16);p.x+=(p.tx-p.x)*f;p.y+=(p.ty-p.y)*f;
        }
        return;
      }
    }
    if(paused||over)return;elapsed+=dt;if(artTestMode||previewTestMode){updateUI();return;} const step=dt*speed;simElapsed+=step; mana=Math.min(999,mana+step*1.95*manaIncome(houses,"player"));for(const {id} of council()){
      const court=courts[id];
      court.mana=Math.min(999,court.mana+step*1.95*manaIncome(houses,id));
    }
    const tideRule=worldRule(currentWorld);while(tideRule.tideTimes&&worldTideWarningStage<tideRule.tideTimes.length&&simElapsed>=tideRule.tideTimes[worldTideWarningStage]-12){worldTideWarningStage+=1;say(`Tide warning: low ground floods in 12 seconds for every faction. Seek or shape higher land.`,"notice");}while(tideRule.tideTimes&&worldTideStage<tideRule.tideTimes.length&&simElapsed>=tideRule.tideTimes[worldTideStage]){worldTideStage+=1;water=Math.min(4,water+tideRule.tideRise);const result=reconcileSettlements(),exposed=people.filter(person=>tileHeight(clamp(Math.floor(person.x),0,N-1),clamp(Math.floor(person.y),0,N-1))<=water).length;playCue("catastrophe");say(`Tide ${worldTideStage} of ${tideRule.tideTimes.length}: the vale floods for both peoples.${exposed?` ${exposed} ${exposed===1?"walker stands":"walkers stand"} in weakening floodwater.`:""}${describeSettlementChange(result)}`,true);}
    updateHouses(step); updatePeople(step);if(frontierEconomy)for(const person of people)if(person.faction==="player")revealFog(frontierEconomy.explored,N,person.x,person.y,4);if(order==="reckoning")updateReckoning(step);while(!match&&order!=="reckoning"&&simElapsed>=nextRivalAct){council().forEach((def,i)=>rivalAct(def,i));nextRivalAct+=difficulties[difficulty].interval;}for(const fx of battleFx)fx.age+=step;battleFx=battleFx.filter(fx=>fx.age<fx.life);
    const totals=realmPopulations(),winner=tickWar(step,totals);const result=mode==="sandbox"?null:winner?winner==="player":multiFactionOutcome(totals,elapsed);if(match){
      const living=activeIds().filter(id=>totals[id]>0);
      if(winner||living.length<=1){
        match.end=seats.indexOf(winner||living[0]);over=paused=true;publishWorld();
      }
    }else if(result!==null)finish(result);if(elapsed>=statusLockUntil&&statusQueue.length){const queued=statusQueue.shift();say(queued.message,queued.priority,queued.target);}if(elapsed-lastUiRefresh>=.2){updateUI();lastUiRefresh=elapsed;}
  }

  // Each home marches as bands of at most four. Fill the middle files first
  // so the front stays connected when a small force meets a larger one.
  function formRanks(){
    const living=activeFactionDefs().filter(({id})=>people.some(p=>p.faction===id));
    const counts=Object.fromEntries(living.map(({id})=>[id,0]));
    const rows=Object.fromEntries(living.map(({id})=>[id,[]]));
    const files=Object.fromEntries(living.map(({id})=>[id,new Map()]));
    const largest=Math.max(...living.map(({id})=>people.filter(p=>p.faction===id).length),1);
    const width=living.length<=2&&largest>70?13:7;
    for(const p of people)if(p.rankWidth===width)files[p.faction].set(p.file,0);
    for(const host of Object.values(files)){
      const occupied=[...host.keys()].sort((a,b)=>a-b);
      occupied.forEach((file,i)=>host.set(file,i));
    }
    if(largest>40&&reckoningPhase==="march"){camera.zoom=.9;applyZoom()}
    for(const p of people){
      const index=counts[p.faction]++;
      // Keep each file moving forward instead of shuffling the whole host
      // sideways whenever a single band falls.
      const host=files[p.faction];
      const oldFile=p.rankWidth===width?p.file:index%width;
      const file=host.get(oldFile)??oldFile;
      const column=rows[p.faction],row=column[file]||0;
      column[file]=row+1;
      p.rankWidth=width;
      const depth=(file%2?1:-1)*Math.ceil(file/2)*.69;
      const offset=(p.faction===living[0].id?-1:1)*(.265+row*.56);
      if(living.length<=2){
        p.tx=N/2+depth+offset;p.ty=N/2+depth-offset;
      }else{
        const angle=Math.PI+2*Math.PI*living.findIndex(d=>d.id===p.faction)/living.length;
        const radius=1.2+row*.84;
        // Flare at the point of contact, then keep reserves shoulder to shoulder.
        const theta=angle+(file%2?1:-1)*Math.ceil(file/2)*Math.min(.22,.88/radius);
        p.tx=N/2+radius*Math.cos(theta);p.ty=N/2+radius*Math.sin(theta);
      }
      p.retarget=999;p.file=file;p.row=row;
    }
  }
  function updateReckoning(dt){
    const losses=advanceReckoning(battleClock,dt);
    if(battleClock.march>0){reckoningPhase="march";return;}
    reckoningPhase="clash";
    rivalIntent="Reserves close the gaps as the front line falls.";
    const front=people.filter(p=>p.row===0);
    for(const p of front){
      const foe=nearestTo(p,front.filter(q=>q.faction!==p.faction));
      if(foe&&dist(p,foe)<(rivals>1?3:1.2)){p.combatUntil=elapsed+.25;faceToward(p,foe)}
    }
    if(!losses)return;

    // Queue reserves once per frame. Resolve each casualty with the updated
    // odds, then remove fallen bands and close ranks in one pass.
    const sizes=realmPopulations(),columns={};
    for(const id of Object.keys(sizes))columns[id]=new Map();
    for(const p of people){
      const files=columns[p.faction];
      if(!files.has(p.file))files.set(p.file,[]);
      files.get(p.file).push(p);
    }
    const fallen=new Set();
    const strikes=new Map();
    for(let i=0;i<losses;i++){
      const id=chooseReckoningLoss(sizes,Math.random(),control.guard);
      if(!id)break;
      const files=columns[id];
      const queue=Array.from(files.values())[Math.floor(worldRandom()*files.size)];
      const p=queue[0];
      const casualty=applyFollowerCasualty(p);
      sizes[id]--;if(id!=="player"&&rivals===1)stats.defeated++;
      p.lastHarmAt=simElapsed;
      const key=id+"/"+p.file;
      if(!strikes.has(key))strikes.set(key,{p,count:0});
      strikes.get(key).count++;
      if(casualty.dead){
        fallen.add(p);
        queue.shift();
        if(!queue.length)files.delete(p.file);
      }
    }
    for(const {p,count} of strikes.values()){
      addBattleFx(p.x,p.y,"fall",colors[p.faction],"",count);
      const foe=nearestTo(p,front.filter(q=>q.faction!==p.faction));
      if(foe)addBattleFx((p.x+foe.x)/2,(p.y+foe.y)/2,"hit");
    }
    if(fallen.size){
      people=people.filter(p=>!fallen.has(p));
      formRanks();
    }
    // Keep terrain tremors at the old cadence even during mass casualties.
    if(Math.random()<.18*Math.min(1,Math.max(dt,1/battleClock.rate)/.22)){
      landKey="";
      const vx=clamp(Math.round(N/2+rand(-2,2)),0,N),vy=clamp(Math.round(N/2+rand(-2,2)),0,N);
      for(const edit of terrainPlan({x:vx,y:vy},worldRandom()<.5?-1:1))heights[edit.y][edit.x]=edit.to;
    }
  }

  function raiseReckoningRoute(p){const steps=Math.ceil(Math.hypot(p.x-N/2,p.y-N/2)*2),level=Math.ceil(water+1);for(let i=0;i<=steps;i++){const t=i/Math.max(1,steps),x=clamp(Math.floor(p.x+(N/2-p.x)*t),0,N-1),y=clamp(Math.floor(p.y+(N/2-p.y)*t),0,N-1);if(tileHeight(x,y)<=water)for(const [vx,vy] of [[x,y],[x+1,y],[x,y+1],[x+1,y+1]])heights[vy][vx]=Math.max(heights[vy][vx],level);}}

  function emitDwellingFollower(h,experience=0){const active=people.filter(p=>p.faction===h.faction),limit=activeBandLimit();if(active.length<limit){spawn(h.faction,h.x+rand(-.3,.3),h.y+rand(-.3,.3),false,1,experience);return true;}const target=active.filter(p=>!p.leader&&!p.champion&&bandSize(p)<4).sort((a,b)=>dist(a,h)-dist(b,h))[0];if(target){target.members=bandSize(target)+1;target.hp=Math.min(target.members*18,target.hp+10);grantVeteranExperience(target,experience);addBattleFx(target.x,target.y,"merge",colors[h.faction]);return true;}return false;}

  function updateHouses(dt){
    if(frontierEconomy){refreshFrontierFarms();for(const faction of activeFactionDefs().map(def=>def.id)){const factionHouses=houses.filter(h=>h.faction===faction),factionPeople=people.filter(p=>p.faction===faction),farms=frontierEconomy.farms.filter(farm=>farm.faction===faction&&farm.active===true),workers=farms.filter(farm=>factionPeople.some(p=>p.job==="food"&&dist(farm,p)<.75)).length;advanceFoodEconomy(frontierEconomy.stock[faction],{walkers:factionPeople.length,houses:factionHouses.length,residents:factionHouses.reduce((sum,h)=>sum+h.pop,0),farms:farms.length,workers,dt});}}const orderedHouses=frontierEconomy?[...houses].sort((a,b)=>a.faction.localeCompare(b.faction)||a.y-b.y||a.x-b.x):houses;for(const h of orderedHouses){h.grow+=dt;h.hp=Math.min(20+h.level*10,h.hp+dt*.3);if(frontierEconomy&&frontierEconomy.stock[h.faction].food<=0){h.grow=Math.max(0,h.grow-dt*.7);continue;}if(h.grow>dwellingGrowthInterval(h.level)*(frontierEconomy?2.2:1)){const emitted=advanceDwelling(h);if(!emitted&&h.faction==="player")stats.souls++;if(frontierEconomy)frontierEconomy.stock[h.faction].food=Math.max(0,frontierEconomy.stock[h.faction].food-(1.5+h.level*.5));if(emitted){const veteranExperience=withdrawDwellingVeteran(h);if(!emitDwellingFollower(h,veteranExperience)){h.pop+=1;h.veteranExperience=dwellingVeteranExperience(h)+veteranExperience;}}h.grow=0;}}if(frontierEconomy&&simElapsed>=frontierEconomy.nextFarmAt){buildFrontierFarms();buildFrontierCauseways();frontierEconomy.nextFarmAt=simElapsed+15;}
  }

  function farmRouteLength(home,farm){const blocked=(x,y)=>landmarks.some(item=>Math.floor(item.x)===x&&Math.floor(item.y)===y&&landmarkBlocksPath(item));return boundedFarmRoute({start:home,goal:farm,radius:12,canEnter:(x,y,current)=>x>=0&&y>=0&&x<N&&y<N&&dry(x,y)&&Math.abs(tileHeight(x,y)-tileHeight(current.x,current.y))<=1.6&&!blocked(x,y),diagonalClear:(current,dx,dy)=>!blocked(current.x+dx,current.y)&&!blocked(current.x,current.y+dy)});}
  function refreshFrontierFarms(){frontierEconomy.farmValidationCursor=refreshFarmBatch({farms:frontierEconomy.farms,cursor:frontierEconomy.farmValidationCursor||0,budget:2,now:simElapsed,isDry:item=>dry(clamp(Math.floor(item.x),0,N-1),clamp(Math.floor(item.y),0,N-1)),routeLength:item=>{const homes=houses.filter(h=>h.faction===item.faction&&dist(h,item)<=12).sort((a,b)=>dist(a,item)-dist(b,item));if(!homes.length){item.homeCheck=0;return Infinity;}const index=Math.min(item.homeCheck||0,homes.length-1),route=farmRouteLength(homes[index],item);if(Number.isFinite(route)){item.homeCheck=0;return route;}item.homeCheck=index+1;if(item.homeCheck>=homes.length){item.homeCheck=0;return Infinity;}return null;}});}

  function buildFrontierFarms(){for(const faction of activeFactionDefs().map(def=>def.id)){const stock=frontierEconomy.stock[faction];if(stock.wood<28||frontierEconomy.farms.filter(farm=>farm.faction===faction).length>=houses.filter(house=>house.faction===faction).length)continue;const homes=houses.filter(house=>house.faction===faction);let site=null;for(const home of homes)for(let step=0;step<12&&!site;step++){const angle=step*Math.PI/6,x=clamp(Math.floor(home.x+Math.cos(angle)*2.2),0,N-1),y=clamp(Math.floor(home.y+Math.sin(angle)*2.2),0,N-1),point={x:x+.5,y:y+.5};if(isFlat(x,y)&&dry(x,y)&&!houses.some(h=>dist(h,point)<1.4)&&!landmarks.some(item=>dist(item,point)<1)&&!frontierEconomy.nodes.some(node=>node.amount>0&&dist(node,point)<1.2)&&!frontierEconomy.farms.some(farm=>dist(farm,point)<1.5))site=point;}if(site){stock.wood-=28;frontierEconomy.farms.push({...site,faction});}}}
  function buildFrontierCauseways(){if(!frontierEconomy.ocean)return;const links=[["player","rival"],["rival","rival2"],["rival2","player"]];for(const [from,to] of links){const key=[from,to].sort().join("-");if(frontierEconomy.causeways.includes(key))continue;const cells=causewayCells(factionStarts[from],factionStarts[to],N),isSubmerged=cell=>tileHeight(clamp(cell.x,0,N-1),clamp(cell.y,0,N-1))<=water,submerged=cells.filter(isSubmerged),deck=causewayDeckCells(cells,isSubmerged,2),cost=submerged.length*3,stock=frontierEconomy.stock[from];if(!submerged.length){frontierEconomy.causeways.push(key);continue;}if(stock.wood<cost||stock.priorities.build<15||deck.some(cell=>houses.some(h=>dist(h,{x:cell.x+.5,y:cell.y+.5})<1.6)))continue;stock.wood-=cost;const level=Math.ceil(water+1);for(const cell of deck)for(const [vx,vy] of [[cell.x,cell.y],[Math.min(N,cell.x+1),cell.y],[cell.x,Math.min(N,cell.y+1)],[Math.min(N,cell.x+1),Math.min(N,cell.y+1)]])heights[vy][vx]=level;const deckKeys=new Set(deck.map(cell=>`${cell.x},${cell.y}`));landmarks=landmarks.filter(item=>!deckKeys.has(`${Math.floor(item.x)},${Math.floor(item.y)}`));frontierEconomy.causeways.push(key);say(`${factionName(from)} completed a timber causeway across open water.`,true,factionStarts[from]);}}

  function flatArea(cx,cy){return connectedFlatArea(cx,cy);}
  function connectedFlatArea(cx,cy){if(cx<0||cy<0||cx>=N||cy>=N||!isFlat(cx,cy)||!dry(cx,cy))return 0;const level=at(cx,cy),seen=new Set([`${cx},${cy}`]),queue=[[cx,cy]];while(queue.length){const [x,y]=queue.shift();for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,ny=y+dy,key=`${nx},${ny}`;if(nx<cx-2||nx>cx+2||ny<cy-2||ny>cy+2||nx<0||ny<0||nx>=N||ny>=N||seen.has(key)||!isFlat(nx,ny)||!dry(nx,ny)||at(nx,ny)!==level)continue;seen.add(key);queue.push([nx,ny]);}}return seen.size;}
  function settlementSupportState(h){const raw=connectedFlatArea(Math.floor(h.x),Math.floor(h.y)),castleBlocked=raw>=25&&houses.some(other=>other!==h&&settlementPlotsOverlap(h,other,4,other.level));return{raw,support:castleBlocked?24:raw,castleBlocked};}
  function describeSettlementInspection(h){const state=settlementSupportState(h),owner=h.faction==="player"?"Your":`${factionName(h.faction)}'s`,veteran=dwellingVeteranExperience(h);return`${owner} ${settlementReadout(h,state.support,state.castleBlocked)}${veteran?` Veteran lineage held: ${veteran.toFixed(veteran%1?1:0)} XP; it returns with the next emigrant.`:""}`;}
  function safeEvacuationPoint(h,index){const safe=(x,y)=>{const point={x:x+.5,y:y+.5};return dry(x,y)&&!bogs.has(`${x},${y}`)&&!landmarks.some(item=>Math.floor(item.x)===x&&Math.floor(item.y)===y)&&landmarkPlacementClear(point,people,houses,.42);};for(let radius=1;radius<=8;radius++)for(let step=0;step<16;step++){const angle=(step+index*.37)*Math.PI/8,x=clamp(Math.floor(h.x+Math.cos(angle)*radius),0,N-1),y=clamp(Math.floor(h.y+Math.sin(angle)*radius),0,N-1);if(safe(x,y))return{x:x+.5,y:y+.5};}const tiles=[];for(let y=0;y<N;y++)for(let x=0;x<N;x++)tiles.push({x:x+.5,y:y+.5,tileX:x,tileY:y});return nearestSafeTile(h,tiles,tile=>safe(tile.tileX,tile.tileY));}
  function drownFloodedPeople(center,radius){let drowned=0;for(const p of [...people])if(dist(p,center)<radius&&tileHeight(clamp(Math.floor(p.x),0,N-1),clamp(Math.floor(p.y),0,N-1))<=water){drowned+=bandSize(p);killPerson(p);}return drowned;}
  // Keep evacuees together. A falling castle must not turn into fourteen
  // independent building crews. The oldest group carries its lineage.
  function relocate(h,count,xp,report){
    for(let i=0;i<count;i+=4){
      const point=safeEvacuationPoint(h,i),size=Math.min(4,count-i);
      if(!point){report.lost+=size;continue}
      const group=spawn(h.faction,point.x,point.y,false,size,xp);
      group.settle=12;xp=0;report.evacuated+=size;
    }
  }
  function evacuateSettlements(center,radius){
    const result={destroyed:0,evacuated:0,lost:0};
    for(const h of [...houses])if(dist(h,center)<radius){
      stats.destroyed++;if(h.faction==="player")stats.lost++;
      result.destroyed++;
      relocate(h,h.pop,withdrawDwellingVeteran(h),result);
      houses.splice(houses.indexOf(h),1);
    }
    return result;
  }
  function reconcileSettlements(){const summary={downgraded:0,destroyed:0,evacuated:0,lost:0};for(const h of [...houses]){const {support}=settlementSupportState(h),result=applySettlementSupport(h,support);if(frontierEconomy&&result.level>result.previousLevel){const purchase=purchaseUpgradePath(result.previousLevel,result.level,frontierEconomy.stock[h.faction]);frontierEconomy.stock[h.faction]=purchase.stock;if(purchase.level<result.level){h.level=purchase.level;h.cap=SETTLEMENT_STAGES[purchase.level].cap;result.level=purchase.level;result.destroyed=false;}}if(result.destroyed){summary.destroyed+=1;stats.destroyed++;if(h.faction==="player")stats.lost++;}else if(result.level<result.previousLevel){summary.downgraded+=1;h.hp=Math.min(h.hp,20+h.level*10);}relocate(h,result.expelled,result.destroyed?withdrawDwellingVeteran(h):0,summary);if(result.destroyed)houses.splice(houses.indexOf(h),1);}return summary;}
  function describeSettlementChange(result){if(!result)return"";const parts=[];if(result.downgraded)parts.push(`${result.downgraded} downgraded`);if(result.destroyed)parts.push(`${result.destroyed} collapsed`);if(result.evacuated)parts.push(`${result.evacuated} residents emerged`);if(result.lost)parts.push(`${result.lost} residents died with no safe land`);return parts.length?` ${parts.join(" · ")}.`:"";}
  function landmarkFeedback(){if(!landmarkChange)return"";if(landmarkChange.cleared)return` ${landmarkChange.cleared} landscape obstacle${landmarkChange.cleared===1?"":"s"} cleared.`;if(landmarkChange.primed)return` ${landmarkChange.primed} light stone${landmarkChange.primed===1?" is":"s are"} ready; lower the same ground to clear.`;return"";}

  function spatialBuckets(items,size=1){const buckets=new Map();for(const item of items){const key=`${Math.floor(item.x/size)},${Math.floor(item.y/size)}`;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(item);}return buckets;}
  function nearbyFrom(buckets,p,r,size=1){const found=[];for(let y=Math.floor((p.y-r)/size);y<=Math.floor((p.y+r)/size);y++)for(let x=Math.floor((p.x-r)/size);x<=Math.floor((p.x+r)/size);x++)for(const item of buckets.get(`${x},${y}`)||[])if(dist(p,item)<=r)found.push(item);return found;}
  function nearestTo(origin,items){let best=null,bestDistance=Infinity;for(const item of items){const distance=dist(origin,item);if(distance<bestDistance){best=item;bestDistance=distance;}}return best;}
  const activeBandLimit=()=>N>=74?120:N===54?90:60;
  function mergeCandidates(faction){const active=people.filter(p=>p.faction===faction&&!p.leader&&!p.champion),buckets=spatialBuckets(active,1.5);return active.some(source=>nearbyFrom(buckets,source,1.5,1.5).some(target=>target!==source&&bandSize(target)<4));}
  function consolidateFaction(faction,limit=0){let active=people.filter(p=>p.faction===faction),operations=0,souls=0,effects=0,promotions=0;const beforeBands=active.length,buckets=spatialBuckets(active,1.5),sources=active.filter(p=>!p.leader&&!p.champion).sort((a,b)=>bandSize(a)-bandSize(b));for(const source of sources){if(limit&&active.length<=limit||!people.includes(source))break;const target=nearbyFrom(buckets,source,1.5,1.5).filter(p=>p!==source&&p.faction===faction&&!p.leader&&!p.champion&&people.includes(p)&&bandSize(p)<4).sort((a,b)=>dist(a,source)-dist(b,source))[0];if(!target)continue;const previousTier=bandTier(target),moved=mergeFollowerBands(target,source);if(!moved)continue;operations++;souls+=moved;if(bandTier(target)>previousTier){promotions++;addRankEffect(target);}if(effects++<4)addBattleFx(target.x,target.y,"merge",colors[faction]);if(bandSize(source)<=0||source.members===0){people.splice(people.indexOf(source),1);active=active.filter(p=>p!==source);}}return{operations,souls,promotions,beforeBands,afterBands:people.filter(p=>p.faction===faction).length};}
  function consolidateFollowerBands(){if(match)return;const limit=activeBandLimit();for(const faction of activeFactionDefs().map(def=>def.id).filter(id=>id!=="player"))if(people.filter(p=>p.faction===faction).length>limit)consolidateFaction(faction,limit);}
  function addRankEffect(p){const label=bandTier(p)===3?"WARRIOR":"FIGHTER";addBattleFx(p.x,p.y,"rank",colors[p.faction],label);}
  function grantVeteranExperience(p,amount){const previousTier=bandTier(p),rank=awardBandExperience(p,amount);if(rank>previousTier)addRankEffect(p);return rank;}
  function loseBandMember(p){const casualty=applyFollowerCasualty(p);p.lastHarmAt=simElapsed;addBattleFx(p.x,p.y,"fall",colors[p.faction]);if(casualty.dead){const index=people.indexOf(p);if(index>=0)people.splice(index,1);}return casualty;}
  function updatePeople(dt){
    if(order==="reckoning"){
      if(people.some(p=>p.rankWidth===undefined))formRanks();
      for(const p of people){p.age+=dt;movePerson(p,dt)}
      return;
    }
    occupied=null;
    if(simElapsed>=nextBandMergeAt){consolidateFollowerBands();nextBandMergeAt=simElapsed+1;}const peopleBuckets=spatialBuckets(people),houseBuckets=spatialBuckets(houses),farmBuckets=spatialBuckets(frontierEconomy?.farms||[]),nodeBuckets=spatialBuckets((frontierEconomy?.nodes||[]).filter(node=>node.amount>0)),alivePeople=new Set(people),starvingFactions=new Set(frontierEconomy?activeFactionDefs().map(def=>def.id).filter(id=>frontierEconomy.stock[id].food<=0):[]);pathBudget=N>34?Math.max(2,Math.floor(120*dt/Math.max(1,speed))):Infinity;
    if(frontierEconomy){for(const farm of frontierEconomy.farms)farm.workerLoad=0;for(const person of people)if(person.job==="food"){const current=nearbyFrom(farmBuckets,person,.75),target=nearbyFrom(farmBuckets,{x:person.tx,y:person.ty},.75),farm=[...current,...target].find(item=>item.active===true&&item.faction===person.faction);if(farm)farm.workerLoad++;}}
    for(const p of [...people]){if(!alivePeople.has(p))continue;p.age+=dt;p.retarget-=dt;p.settle-=dt;const ix=clamp(Math.floor(p.x),0,N-1),iy=clamp(Math.floor(p.y),0,N-1),bogged=bogs.has(`${ix},${iy}`),flooded=tileHeight(ix,iy)<=water,hazard=terrainHazardDamage(order,flooded,bogged,dt)*(flooded?worldRule(currentWorld).waterDamage:1)+(starvingFactions.has(p.faction)?dt*.12:0);p.hp-=hazard;if(hazard>0)p.lastHarmAt=simElapsed;if(p.hp<=0){const casualty=loseBandMember(p);if(casualty.dead){alivePeople.delete(p);continue;}}else if(!hazard&&order!=="reckoning"&&(p.combatUntil||0)<=elapsed)recoverFollowerHealth(p,dt,simElapsed);
      if(frontierEconomy&&p.job==="food"){const farm=nearbyFrom(farmBuckets,p,.75).find(item=>item.faction===p.faction&&item.active===true);if(farm){p.retarget=0;continue;}}
      if(frontierEconomy&&p.job&&p.job!=="food"&&p.job!=="build"){const node=nearbyFrom(nodeBuckets,p,.7).find(item=>item.type===resourceForJob(p.job)&&item.amount>0);if(node){harvest(node,frontierEconomy.stock[p.faction],dt,p.job==="wood"?1.1:.8);p.retarget=0;continue;}}
      const enemyHouse=nearbyFrom(houseBuckets,p,.9).find(h=>h.faction!==p.faction);if(p.champion&&enemyHouse){assaultHouse(p,enemyHouse,dt);continue;}
      const enemy=order==="reckoning"?null:nearbyFrom(peopleBuckets,p,.55).find(q=>q!==p&&q.faction!==p.faction&&alivePeople.has(q));if(enemy){faceToward(p,enemy);faceToward(enemy,p);const attackerRank=1+(bandTier(p)-1)*.12,defenderRank=1+(bandTier(enemy)-1)*.12,deaths=resolveCombatTick(p,enemy,dt*(p.champion?8:p.leader?4:2.2)*Math.sqrt(bandSize(p))*attackerRank*combatScale(enemy)*(elevation(enemy.x,enemy.y)>elevation(p.x,p.y)+.1?.8:1),dt*(enemy.champion?8:enemy.leader?4:2.2)*Math.sqrt(bandSize(enemy))*defenderRank*combatScale(p)*(elevation(p.x,p.y)>elevation(enemy.x,enemy.y)+.1?.8:1));p.lastHarmAt=enemy.lastHarmAt=simElapsed;p.combatUntil=enemy.combatUntil=elapsed+.3;if((Math.floor(elapsed*10)+p.id)%4===0)addBattleFx((p.x+enemy.x)/2,(p.y+enemy.y)/2);if(deaths.defenderDead){if(p.faction==="player")stats.defeated++;const casualty=loseBandMember(enemy);grantVeteranExperience(p,casualty.lost);if(casualty.dead)alivePeople.delete(enemy);}if(deaths.attackerDead){if(enemy.faction==="player")stats.defeated++;const casualty=loseBandMember(p);grantVeteranExperience(enemy,casualty.lost);if(casualty.dead)alivePeople.delete(p);}continue;}
      if(enemyHouse){assaultHouse(p,enemyHouse,dt);continue;}
      const ally=!match&&p.faction!=="player"&&nearbyFrom(peopleBuckets,p,.25).find(q=>q!==p&&q.faction===p.faction&&!q.leader&&!p.leader&&p.hp<6&&bandSize(q)<4&&alivePeople.has(q));if(ally){mergeFollowerBands(ally,p);addBattleFx(ally.x,ally.y,"merge",colors[p.faction]);if(p.members===0){alivePeople.delete(p);people.splice(people.indexOf(p),1);}continue;}
      const atGoal=Math.hypot(p.x-p.tx,p.y-p.ty)<.19;
      if(p.scouting&&atGoal){p.scouting=false;p.retarget=0}
      const arrived=!p.scouting&&(!p.surveying||atGoal);
      if(arrived&&!p.leader&&!p.champion&&p.settle<=0){
        const cmd=teamCommand(p.faction);
        const local=(match||p.faction==="player")&&cmd.order==="fightsettle"&&findLocalFightTarget(p);
        if(local){
          p.surveying=false;p.tx=local.target.x;p.ty=local.target.y;
          p.path=local.path;p.retarget=p.settle=1.5;
        }else if((match||p.faction==="player")?cmd.order==="settle"||cmd.order==="fightsettle"||cmd.marchIndex!==null&&!onExpedition(p):!p.raiding){
          if(trySettle(p)){alivePeople.delete(p);continue}
        }
      }
      if(p.retarget<=0)chooseTarget(p);
      if(p.surveying && Math.hypot(p.x-p.tx,p.y-p.ty)<.19){
        p.settle=Math.min(p.settle,.95);
        p.working=true;
        if(p.settle>0)continue;
      }
      p.working=false;
      movePerson(p,dt);}
  }

  function killPerson(p){const index=people.indexOf(p);if(index<0)return;addBattleFx(p.x,p.y,"fall",colors[p.faction]);people.splice(index,1);}

  function assaultHouse(p,house,dt){house.threat=simElapsed+5;faceToward(p,house);house.hp-=dt*combatScale(house)*(p.champion?21:p.leader?10:6)*Math.sqrt(bandSize(p));p.hp-=dt*combatScale(p)*(p.champion?.5:.75+house.level*.28);p.lastHarmAt=simElapsed;p.combatUntil=elapsed+.3;if((Math.floor(elapsed*10)+p.id)%4===0)addBattleFx((p.x+house.x)/2,(p.y+house.y)/2,"hit",colors[p.faction]);if(house.hp<=0){const houseWasOurs=house.faction==="player";if(houseWasOurs)stats.lost++;conquests[p.faction]+=1;captureDwelling(house,p.faction,bandSize(p),p.experience);const captured=p.faction==="player";
    addBattleFx(house.x,house.y,"rank",colors[p.faction],captured?"CAPTURED":factionName(p.faction));
    if(captured||houseWasOurs)playCue(captured?"capture":"lost");const index=people.indexOf(p);if(index>=0)people.splice(index,1);updateWorldState();say(p.faction==="player"?"Your people seize a dwelling.":`${factionName(p.faction)}'s people seize a dwelling.`);}}

  function movePerson(p,dt){let target=p.path.length?p.path[0]:{x:p.tx,y:p.ty};let dx=target.x-p.x,dy=target.y-p.y,d=Math.hypot(dx,dy);if(d<.16&&p.path.length){p.path.shift();target=p.path.length?p.path[0]:{x:p.tx,y:p.ty};dx=target.x-p.x;dy=target.y-p.y;d=Math.hypot(dx,dy);}if(d<.15)return;const formationScale=1-(bandSize(p)-1)*.06,rate=Math.min(d,order==="reckoning"
      ?Math.max(dt*1.45,d*dt/Math.max(.08,battleClock.march-.2))
      :(p.champion?1.25:p.leader?1.05:.72)*formationScale*travelScale()*dt),nx=clamp(p.x+dx/d*rate,.2,N-.2),ny=clamp(p.y+dy/d*rate,.2,N-.2);const fromX=clamp(Math.floor(p.x),0,N-1),fromY=clamp(Math.floor(p.y),0,N-1),toX=clamp(Math.floor(nx),0,N-1),toY=clamp(Math.floor(ny),0,N-1),from=tileHeight(fromX,fromY),to=tileHeight(toX,toY),obstacle=order==="reckoning"||(fromX===toX&&fromY===toY)?null:landmarks.find(item=>Math.floor(item.x)===toX&&Math.floor(item.y)===toY);if(order!=="reckoning"&&(to<=water||Math.abs(to-from)>(p.champion?3:1.6)||(obstacle&&landmarkBlocksPath(obstacle)&&(toX!==fromX||toY!==fromY)))){p.retarget=.4;p.scouting=p.surveying=false;p.path=[];p.tx=p.x;p.ty=p.y;p.blocked="Route interrupted · searching again";return;}const before=rotated(p.x,p.y),after=rotated(nx,ny);const horizontal=(after.x-after.y)-(before.x-before.y);
    if(Math.abs(horizontal)>.0001){
      if(p.facing!==Math.sign(horizontal))p.turned=elapsed;
      p.facing=Math.sign(horizontal);
    }p.stride=(p.stride||0)+Math.hypot(nx-p.x,ny-p.y);
    p.movingUntil=elapsed+.08;p.x=nx;p.y=ny;}

  function faceToward(person,target){const from=rotated(person.x,person.y),to=rotated(target.x,target.y);person.facing=(to.x-to.y)-(from.x-from.y)<0?-1:1;}
  function setDestination(p,x,y){p.blocked=null;p.tx=clamp(x,.5,N-.5);p.ty=clamp(y,.5,N-.5);p.path=order==="reckoning"?[]:findPath(p.x,p.y,p.tx,p.ty);
    if(!p.path.length&&order!=="reckoning"&&dist(p,{x:p.tx,y:p.ty})>1){
      p.tx=p.x;p.ty=p.y;p.retarget=1.2;p.blocked="Route blocked · raise a crossing or clear stone";
    }
  }

  function targetReachableHouse(p,faction=""){const targets=houses.filter(h=>h.faction!==p.faction&&(!faction||h.faction===faction)).sort((a,b)=>dist(p,a)-dist(p,b));for(const target of targets){const path=findPath(p.x,p.y,target.x,target.y,p.champion?3:1.6);if(path.length||dist(p,target)<1.2){p.tx=target.x;p.ty=target.y;p.path=path;return true;}}return false;}

  function terrainNavigation(){
    if(!navigation||navigation.grid!==heights||navigation.water!==water||
       navigation.bogs!==bogs.size||navigation.objects!==landmarks.length){
      navigation={support:new Int8Array(N*N).fill(-1),grid:heights,water,bogs:bogs.size,objects:landmarks.length,
        route:navigatorFor(heights,water,landmarks.filter(landmarkBlocksPath),bogs)};
    }
    return navigation;
  }
  function findPath(sx,sy,gx,gy,maxSlope=1.6){
    return terrainNavigation().route(sx,sy,gx,gy,maxSlope);
  }

  function findLocalFightTarget(p,radius=6,maxPathSteps=8){const nearby=[...people.filter(q=>q.faction!==p.faction),...houses.filter(h=>h.faction!==p.faction)].map(target=>({target,distance:dist(p,target)})).filter(candidate=>candidate.distance<=radius).sort((a,b)=>a.distance-b.distance).slice(0,6),candidates=[];for(const candidate of nearby){if(pathBudget<=0)break;pathBudget-=1;const path=findPath(p.x,p.y,candidate.target.x,candidate.target.y,p.champion?3:1.6);candidates.push({...candidate,path,pathLength:path.length,reachable:path.length>0});if(path.length&&path.length<=maxPathSteps)break;}const selected=chooseLocalFightTarget(candidates,radius,maxPathSteps);return selected?{target:selected.target,path:selected.path}:null;}

  // Rebuild the exclusion grid only when a walker needs it. Reservations
  // last until arrival, a new order, or a replan. Recheck legality on arrival.
  let occupied=null;
  function reservePlot(x,y){
    if(!occupied)return;
    const cx=Math.floor(x),cy=Math.floor(y);
    for(let row=Math.max(0,cy-2);row<=Math.min(N-1,cy+2);row++)
      occupied.fill(1,row*N+Math.max(0,cx-2),row*N+Math.min(N,cx+3));
  }
  function surveyPlot(p){
    const {route,support}=terrainNavigation();
    if(!occupied){
      occupied=new Uint8Array(N*N);
      for(const h of houses)reservePlot(h.x,h.y);
      for(const q of people)if(q.surveying)reservePlot(q.tx,q.ty);
    }
    const site=route.survey(p.x,p.y,(x,y)=>{
      const i=y*N+x;
      if(occupied[i])return 0;
      if(support[i]<0){
        const area=flatArea(x,y);
        const plot={x:x+.5,y:y+.5,level:settlementStageForSupport(area).level};
        support[i]=area&&!landmarks.some(item=>landmarkBlocksSettlementSite(plot,item))?area:0;
      }
      return support[i];
    });
    if(!site)return false;
    p.tx=site.x;p.ty=site.y;p.path=site.path;
    p.retarget=5+site.path.length*3;
    if(site.scouting){
      p.scouting=true;
      return true;
    }
    p.surveying=true;
    reservePlot(site.x,site.y);
    return true;
  }
  function chooseTarget(p){
    const human=match||p.faction==="player";
    const {order,marchIndex,beacon,priority}=teamCommand(p.faction);
    if(pathBudget<=0){p.retarget=.2;return;}pathBudget-=1;
    p.siteProblem=p.blocked=null;p.scouting=p.surveying=p.raiding=false;p.retarget=rand(frontierEconomy?4:1.5,frontierEconomy?8:4);
    if(frontierEconomy&&p.job==="food"){const farm=chooseFarmForWorker(p,frontierEconomy.farms.filter(item=>item.faction===p.faction&&item.active===true),dist);if(farm){setDestination(p,farm.x,farm.y);return;}}
    if(frontierEconomy&&p.job&&p.job!=="food"&&p.job!=="build"){const type=resourceForJob(p.job),candidates=frontierEconomy.nodes.filter(node=>node.type===type&&node.amount>0).sort((a,b)=>dist(p,a)-dist(p,b)).slice(0,4);for(const node of candidates){const path=findPath(p.x,p.y,node.x,node.y);if(path.length||dist(p,node)<1){p.tx=node.x;p.ty=node.y;p.path=path;return;}}}
    if(!human&&!p.leader&&!p.champion&&p.id%difficulties[difficulty].patrol===0){
      const homes=houses.filter(h=>h.faction===p.faction);
      if(homes.length>=4){
        const home=homes.find(h=>h.threat>simElapsed)||homes[p.id%homes.length];
        const intruder=nearestTo(home,people.filter(q=>q.faction!==p.faction&&dist(q,home)<6));
        p.raiding=true;
        setDestination(p,intruder?.x??home.x+rand(-1,1),intruder?.y??home.y+rand(-1,1));
        return;
      }
    }
    const site=strategicTarget(p);
    if(site){p.raiding=true;setDestination(p,site.x+rand(-.65,.65),site.y+rand(-.65,.65));return}
    if(human&&order==="gather"&&marchIndex===null){const leader=people.find(q=>q.faction===p.faction&&q.leader);const guide=p.leader||!leader?beacon:leader;setDestination(p,guide.x+rand(-.6,.6),guide.y+rand(-.6,.6));return;}
    if(human&&order==="fightsettle"){const local=findLocalFightTarget(p);if(local){p.tx=local.target.x;p.ty=local.target.y;p.path=local.path;return;}if(p.champion){setDestination(p,beacon.x+rand(-1.5,1.5),beacon.y+rand(-1.5,1.5));return;}}
    if(human&&order==="roam"&&priority){
      if(targetReachableHouse(p,priority))return;
      const enemy=nearestTo(p,people.filter(q=>q.faction===priority));
      if(enemy){setDestination(p,enemy.x,enemy.y);if(!p.blocked)return}
    }
    const foe=nearestTo(p,people.filter(q=>q.faction!==p.faction)),foeHouse=nearestTo(p,houses.filter(h=>h.faction!==p.faction));if(p.champion&&targetReachableHouse(p))return;if((human&&order==="roam"||!human&&(houses.some(h=>h.faction===p.faction)||p.leader)&&simElapsed>=difficulties[difficulty].grace&&worldRandom()<Math.min(.72,(WORLDS[currentWorld].aggression+RIVAL_PLANS[p.faction].raid)*difficulties[difficulty].raid))&&(foe||foeHouse)){p.raiding=true;if(foeHouse&&worldRandom()<.65&&targetReachableHouse(p))return;const target=foe||foeHouse;setDestination(p,target.x,target.y);return;}
    if(!frontierEconomy&&!p.leader&&!p.champion){
      if(surveyPlot(p))return;
      if(p.faction==="player")p.siteProblem="No free plot nearby · level land or open a crossing";
    }
    const home=human?beacon:(factionStarts[p.faction]||people.find(q=>q.faction===p.faction&&q.leader)||factionStarts[firstRival().id]);setDestination(p,(p.x+rand(-5,5)+home.x*.15)/1.15,(p.y+rand(-5,5)+home.y*.15)/1.15);
  }

  function trySettle(p){
    const x=clamp(Math.floor(p.x),0,N-1),y=clamp(Math.floor(p.y),0,N-1);p.surveying=false;p.retarget=0;p.settle=rand(3,6);if(!isFlat(x,y)||!dry(x,y)||bogs.has(x+","+y))return false;
    if(control.sites.some(s=>dist(s,p)<2)||currentWorld===0&&simElapsed<45&&Object.values(factionStarts).some(a=>Math.max(Math.abs(a.x-x),Math.abs(a.y-y))<=1))return false;const area=flatArea(x,y),supportedStage=settlementStageForSupport(area),stage=frontierEconomy?SETTLEMENT_STAGES[1]:supportedStage,site={x:x+.5,y:y+.5,level:stage.level},stock=frontierEconomy?.stock[p.faction];if(area<1||stock&&(stock.food<20||stock.wood<12)||!settlementSiteClear(site,houses)||landmarks.some(item=>landmarkBlocksSettlementSite(site,item))||(frontierEconomy?.nodes||[]).some(node=>node.amount>0&&dist(site,node)<1.2))return false;if(stock){stock.food-=20;stock.wood-=12;}
    if(p.faction==="player")stats.founded++;houses.push({builtAt:simElapsed,faction:p.faction,x:x+.5,y:y+.5,level:stage.level,cap:stage.cap,pop:bandSize(p),veteranExperience:Math.max(0,Number(p.experience)||0),hp:20+stage.level*10,grow:0,support:area});people.splice(people.indexOf(p),1);reservePlot(site.x,site.y);if(frontierEconomy)reconcileSettlements();if(p.faction==="player")playCue("settle");if(p.faction==="player")setStatus(frontierEconomy?`A walker raises a hut. Flat land permits ${supportedStage.name}; wood and stone govern upgrades.`:`A band of ${bandSize(p)} raises the largest dwelling this land supports: ${stage.name}. Its veteran lineage will return with a later emigrant.`);return true;
  }

  function realmSector(target){if(!target)return"the wilderness";const vertical=target.y<N*.4?"north":target.y>N*.6?"south":"central",horizontal=target.x<N*.4?"west":target.x>N*.6?"east":"";return`${vertical}${horizontal?`-${horizontal}`:""} realm`;}
  function rivalAct({id,name,color},index){
    const own=people.filter(p=>p.faction===id),court=courts[id];
    if(!own.length||over)return;
    // Keep one settler active when the last dwelling has fallen.
    if(!houses.some(h=>h.faction===id)&&!own.some(p=>!p.leader&&!p.champion)){
      const survivor=own.find(p=>!p.champion)||own[0];
      survivor.leader=survivor.champion=survivor.raiding=false;
      survivor.retarget=0;
    }
    const homes=houses.filter(h=>h.faction===id);
    const scout=own.find(p=>p.champion)||own.find(p=>p.leader)||own[0];
    const plan=RIVAL_PLANS[id],doctrine=simElapsed<difficulties[difficulty].grace?0:rivalDoctrineAt(simElapsed+index*13);
    const enemies=houses.filter(h=>h.faction!==id);
    // Distance, size and recent pressure apply equally to human and CPU plots.
    const score=h=>dist(scout,h)-h.level*2-h.pop*.23+(simElapsed-(h.lastTargetedAt??-100)<30?N:0);
    enemies.sort((a,b)=>score(a)-score(b));
    const target=enemies.find(h=>findPath(scout.x,scout.y,h.x,h.y).length||dist(h,scout)<1.2);
    // Try the same paid recovery tools as the player after a failed route.
    if(simElapsed>=(court.recoverAt||0)){
      const stranded=own.find(p=>p.blocked);
      const home=homes.find(h=>h.threat>simElapsed);
      const refuge=home||stranded||scout;
      const tile={x:Math.floor(refuge.x),y:Math.floor(refuge.y)};
      const repair=miraclePlan("renew",tile);
      if(repair&&!repair.error&&court.mana>=COST.renew&&(stranded||repair.mud.length+repair.rubble.length>=3)){
        court.mana-=COST.renew;castMiracle("renew",tile,repair,id);court.recoverAt=simElapsed+20;
      }else if(home&&difficulty!=="relaxed"&&court.mana>=COST.ward&&!warded(home,control.wards,simElapsed)){
        court.mana-=COST.ward;castMiracle("ward",tile,miraclePlan("ward",tile),id);court.recoverAt=simElapsed+30;
      }else if(!target&&court.mana>=80&&simElapsed>=difficulties[difficulty].send){
        const destination=strategicTarget(scout)||enemies[0]||nearestTo(scout,people.filter(p=>p.faction!==id));
        if(destination)roadTo(destination,id,scout);
        court.recoverAt=simElapsed+25;
      }
    }
    const author=target?.faction==="player"?"your people":factionName(target?.faction);
    court.intent=!doctrine?"Reinforcing":!target?"Scouting":(doctrine===1?"Marching on ":"Threatening ")+author;
    if(court.phase!==doctrine){
      court.phase=doctrine;
      rivalIntent=name+" · "+court.intent;
      if(target?.faction==="player"){setStatus(rivalIntent);playCue("doctrine")}
    }
    if(difficulty==="ruthless"&&doctrine===1&&target&&homes.length>=3){
      for(const p of own.filter(p=>!p.surveying&&!strategicTarget(p)).slice(0,8)){
        p.raiding=true;setDestination(p,target.x,target.y);p.retarget=9;
      }
    }
    if(difficulty==="ruthless"&&doctrine===2&&target&&court.mana>=8){
      if(shape({x:Math.floor(target.x),y:Math.floor(target.y)},-1,id))court.mana-=8;
    }
    if(id==="rival3"&&doctrine===2&&water<3&&court.mana>=360&&difficulty!=="relaxed"&&!court.flooded){
      const risk=h=>tileHeight(Math.floor(h.x),Math.floor(h.y))<=water+1;
      if(enemies.filter(risk).length>homes.filter(risk).length+1){
        court.mana-=360;court.flooded=true;water+=1;reconcileSettlements();
        say("Ilyra floods the lowlands",true);return;
      }
    }
    if((doctrine===0||id==="rival2"&&doctrine===1)&&court.mana>=8){
      const home=homes.sort((a,b)=>a.support-b.support)[0]||scout;
      const level=at(Math.floor(home.x),Math.floor(home.y)),rim=[];
      for(let y=Math.max(0,Math.floor(home.y)-2);y<=Math.min(N,home.y+3);y++)
        for(let x=Math.max(0,Math.floor(home.x)-2);x<=Math.min(N,home.x+3);x++)
          if(at(x,y)!==level&&!homes.some(h=>Math.max(Math.abs(x-h.x),Math.abs(y-h.y))<=(h.level===4?1.5:.5)))rim.push({x,y});
      const joint=nearestTo(home,rim);
      if(joint&&shape(joint,Math.sign(level-at(joint.x,joint.y)),id))court.mana-=8;
    }
    if(doctrine===1&&simElapsed>=difficulties[difficulty].grace){
      if(simElapsed>plan.champion-currentWorld*14&&court.mana>=300&&!own.some(q=>q.champion)){
        scout.champion=true;scout.hp=Math.max(scout.hp,110);court.mana-=300;
        say(name+" crowns a champion.",true,scout);
      }
      if(target)for(const q of own.filter(q=>q.leader||q.champion)){
        setDestination(q,target.x,target.y);q.retarget=5;
      }
    }
    if(doctrine!==2||!target||simElapsed<difficulties[difficulty].grace)return;
    const h=target;
    if(court.mana>=210&&worldRandom()<plan.bog){
      for(const cell of powerAffectedCells("bog",{x:Math.floor(h.x),y:Math.floor(h.y)},N))
        if(worldRandom()<.45)bogs.add(cell.x+","+cell.y);
      court.mana-=210;
    }else if(court.mana>=140&&worldRandom()<WORLDS[currentWorld].quake*plan.quake){
      battleFx.push({type:"quake",x:h.x,y:h.y,age:0,life:2.2,color});
      clearLandmarksNear(h.x,h.y,2.4,"tree");
      for(let i=0;i<10;i++){
        const x=clamp(Math.round(h.x+rand(-2,2)),0,N),y=clamp(Math.round(h.y+rand(-2,2)),0,N);
        heights[y][x]=clamp(heights[y][x]+(worldRandom()<.5?-1:1),0,7);
      }
      boundRelief();addBoulderField(Math.floor(h.x),Math.floor(h.y),2.3,worldRule(currentWorld).quakeRocks,true);
      reconcileSettlements();court.mana-=140;
    }else return;
    h.lastTargetedAt=simElapsed;
    rivalIntent=name+" struck "+author+" in the "+realmSector(h)+".";
    say(rivalIntent,h.faction==="player",h);
  }

  function population(f){return populationOf(people,houses,f);}
  function updateBandState(){
    if(order==="reckoning"){
      // The standing army limit does not apply to residents called to battle.
      const groups=id=>people.reduce((n,p)=>n+(p.faction===id),0);
      $("#player-homes").textContent=groups("player")+" bands in battle";
      $("#player-homes").title="All residents have joined the army.";
      $("#rival-homes").textContent=groups(firstRival().id)+" bands in battle";
      $("#consolidate-bands").disabled=true;
      $("#consolidate-bands").title="Battle ranks form automatically.";
      return;
    }
    const ph=houses.filter(h=>h.faction==="player").length,pb=people.filter(p=>p.faction==="player").length,rh=houses.filter(h=>h.faction===firstRival().id).length,rb=people.filter(p=>p.faction===firstRival().id).length,limit=activeBandLimit(),doctrine=match?"human":["shaping land","mustering","sabotaging"][rivalDoctrineAt(simElapsed)],playerState=$("#player-homes"),canMerge=mergeCandidates("player");playerState.textContent=`${ph} dwelling${ph===1?"":"s"} · ${pb}/${limit} active bands`;playerState.title=`At ${limit} active bands, new emigrants join an existing band or remain sheltered. Consolidate nearby to open room.`;const button=$("#consolidate-bands");button.disabled=!canMerge;button.title=canMerge?"Combine nearby ordinary followers while conserving every soul.":"Move ordinary followers closer together before consolidating.";if(!frontierTestMode)$("#rival-homes").textContent=`${rh} dwelling${rh===1?"":"s"} · ${rb}/${limit} bands · ${doctrine}`;}
  function powerAvailability(name){if(name==="champion"&&!people.some(p=>p.faction==="player"&&!p.champion))return{available:false,reason:"Wait for a free walker"};if(order==="reckoning")return{available:false,reason:"The final battle has begun"};if(name==="armageddon"&&!matchVariantRule(matchVariant).reckoning)return{available:false,reason:"Classic only"};if(name==="armageddon"&&!control.earned&&!reckoningTestMode)return{available:false,reason:"Hold Crown alone for 15s"};return operationAvailability({paused,mana,cost:COST[name]});}
  function rulesDescription(){if(match)return "Private Dominion · You are "+match.net.display(match.slots[match.index])+" · Hold two shrines for 45 seconds";const world=worldRule(currentWorld),variant=matchVariantRule(matchVariant);return`${modes[mode]} · ${difficulty} · ${world.name} · ${world.summary} ${rivals+1} players · You vs ${rivals} CPU · ${variant.name} · ${variant.summary}`;}
  function updateUI(){
    updateBandState();refreshOrders(realmPopulations());
    for(const button of $$(".order"))button.disabled=order==="reckoning";
    const stranded=order==="reckoning"?[]:people.filter(p=>p.faction==="player"&&(p.blocked||p.siteProblem));
    const note=$("#advice");
    note.textContent=power?POWER_INFO[power].area:order==="reckoning"?"The last surviving army wins.":stranded.length>=Math.max(1,people.filter(p=>p.faction==="player").length*.25)?(stranded[0].blocked||stranded[0].siteProblem):order==="settle"?"Level connected plots to grow homes":$("#order-help").textContent;
    const totals=realmPopulations(),enemies=council();
    $("#player-pop").textContent=totals.player;
    $("#rival-label").textContent=match?(rivals===1?factionName(firstRival().id):rivals+" rivals"):rivals===1?firstRival().name:rivals+" CPUs";
    $("#rival-label").title=match?"Human opponents":rivals===1?"Scout · "+RIVAL_PLANS[firstRival().id].summary:"Select a rival name to scout";
    $("#rival-pop").textContent=enemies.reduce((n,d)=>n+totals[d.id],0);
    $("#rival-intent").textContent=rivalIntent;
    if(rivals>1)$("#rival-homes").textContent=enemies.filter(d=>totals[d.id]>0).length+" armies remaining";
    const list=$("#realms");
    list.hidden=rivals<2;
    const select=$("#priority");
    select.parentElement.hidden=rivals<2;
    select.disabled=order==="reckoning";
    if(priority&&!totals[priority])priority="";
    for(const option of select.options){
      if(!option.value)continue;
      option.hidden=!enemies.some(d=>d.id===option.value);
      option.disabled=!totals[option.value];
    }
    if(select.value!==priority)select.value=priority;
    for(const button of list.children){
      const id=button.dataset.realm;
      button.hidden=!enemies.some(d=>d.id===id);
      button.disabled=!totals[id];
      const text=factionName(id)+" "+(totals[id]||"×");
      if(button.textContent!==text){
        const count=document.createElement("b");
        count.textContent=totals[id]||"×";
        button.replaceChildren(factionName(id)+" ",count);
      }
      button.title=factionName(id)+" · "+houses.filter(h=>h.faction===id).length+" homes · "+(courts[id]?.intent||"");
    }
    if(frontierEconomy){const stock=frontierEconomy.stock.player,shortage=stock.food<20?" · FOOD SHORTAGE":stock.wood<28?" · wood needed":"";$("#frontier-stock").textContent=`Food ${Math.floor(stock.food)} · Wood ${Math.floor(stock.wood)} · Stone ${Math.floor(stock.stone)}${shortage}`;}$("#mana-value").textContent=Math.floor(mana);$("#mana-fill").style.width=`${Math.min(100,mana/9.99)}%`;$$(`[data-power]`).forEach(b=>{const name=b.dataset.power,state=powerAvailability(name);b.disabled=!state.available;if(name==="armageddon")b.querySelector("small").textContent=matchVariant!=="classic"?"Classic":control.earned||reckoningTestMode?"580":"Hold 15s";b.title=`${POWER_INFO[name].name}: ${COST[name]} influence · ${POWER_INFO[name].summary||POWER_INFO[name].area}. ${state.reason}.`;b.setAttribute("aria-label",b.title);});}
  function setTool(v){touchPrimedCorner=null;tool=v;power=null;$$('.tool').forEach(b=>b.classList.toggle("active",b.dataset.tool===v));$("#beacon").classList.toggle("active",v==="beacon");if(v!=="inspect"&&$("#inspect-readout"))$("#inspect-readout").textContent="";const copy={raise:"Raise a terrain corner. Cyan frontier marks the exact reach of your influence.",lower:"Lower a terrain corner. Cyan frontier marks the exact reach of your influence.",inspect:"Inspect land, people, and dwellings. Click again to cycle overlapping targets.",beacon:"Choose dry land for the beacon. Your followers can be ordered to gather there."};$("#tool-hint").textContent=copy[v];}
  function selectPower(v){setTool("inspect");power=v;$$('[data-power]').forEach(b=>b.classList.toggle("selected",b.dataset.power===v));if(v){const info=POWER_INFO[v];showFocusCue(info.name+" · choose a target");$("#tool-hint").textContent=`${info.name} · ${COST[v]} influence · hover to preview ${info.area}, then click to cast. Select again to cancel.`;}}
  function setOrderIndicator(label){$("#order-state").textContent=`Current will · ${label}`;const help={settle:"Walkers seek open flat land and build.",gather:"The leader follows the beacon; the tribe follows the leader.",roam:"Walkers pursue reachable enemies across the world.",fightsettle:"Local leash: six tiles and at most eight route steps. Ordinary walkers settle when clear; champions patrol the beacon."};if($("#order-help"))$("#order-help").textContent=marchIndex!==null?"Marchers hold the shrine. Reserves build. Settle recalls the march.":help[order]||"";$$('.order').forEach(b=>b.classList.toggle("active",b.dataset.order===order));}
  function updateWorldState(){
    if(!paused)backgroundPause=false;
    const resume=$("#resume-battle");
    resume.hidden=!sessionStarted||!paused||over;
    if(!resume.hidden){
      $("#pause-reason").textContent=frameFault?"Play interrupted":backgroundPause?"Paused while away":order==="reckoning"?"Battle paused":"Game paused";
    }
    const el=$("#world-state");if(!el)return;$("#world-rule").textContent=testModeLabel()?"Controlled test world":`${mapSizeDescription(N)} · ${rulesDescription()}`;if(!testModeLabel()){const label=`${mode==="campaign"?"World "+WORLD_NUMERALS[currentWorld]:matchVariantRule(matchVariant).name} · ${WORLDS[currentWorld].name} · ${N}×${N}${populousTerrainMode?originalGeometryStudy?" · Original geometry study":" · Terrain prototype":""}`;$("#world-name").textContent=label;$("#world-name").setAttribute("aria-label",`${label}. View world rules and seed.`);}const still=paused||match?.remotePaused||!!match?.wait;el.classList.toggle("paused",still);el.innerHTML=`<i></i> ${still?"Paused":"Active"} · ${speed}×${conquests.player?` · ${conquests.player} captured`:""}`;}
  function setSpeed(value){if(match)value=1;speed=value;if(people)refreshOrders(realmPopulations());$$('[data-speed]').forEach(b=>b.classList.toggle("active",Number(b.dataset.speed)===value));updateWorldState();}
  function setStatus(s,force=false){if(!force&&elapsed<statusLockUntil)return;$("#status").textContent=s;}
  function showInspection(s){setStatus(s,true);const readout=$("#inspect-readout");if(readout)readout.textContent=s;}
  function focusEvent(event){if(!Number.isFinite(event?.x)||!Number.isFinite(event?.y))return false;camera.x=event.x;camera.y=event.y;clampCamera();hoverCorner=null;pointerView.inside=false;updateCameraReadout();if($("#events-dialog").open){$("#events-dialog").close();paused=eventsWasPaused;$("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();}showFocusCue("Focused · reported event");return true;}
  function eventHistoryItems(limit=12){if(!eventHistory.length){const empty=document.createElement("li");empty.className="event-empty";empty.textContent="No major events recorded yet.";return[empty];}return eventHistory.slice(-limit).map(event=>{const item=document.createElement("li"),time=document.createElement("time"),copy=document.createElement("span"),minutes=Math.floor(event.at/60),seconds=Math.floor(event.at%60);time.textContent=`${minutes}:${String(seconds).padStart(2,"0")}`;copy.textContent=event.text;item.append(time,copy);if(Number.isFinite(event.x)&&Number.isFinite(event.y)){const focus=document.createElement("button");focus.type="button";focus.className="event-focus";focus.textContent="Focus";focus.setAttribute("aria-label",`Focus world view on event at ${time.textContent}: ${event.text}`);focus.addEventListener("click",()=>focusEvent(event));item.append(focus);}return item;});}
  function updateEventHistory(){for(const [selector,limit] of [["#event-history",5],["#modal-event-history",12]]){const list=$(selector);if(!list)continue;list.replaceChildren(...eventHistoryItems(limit));list.scrollTop=list.scrollHeight;}}
  function recordImportantEvent(text,target=null){if(eventHistory.at(-1)?.text===text)return;const event={at:Math.max(0,simElapsed),text};if(Number.isFinite(target?.x)&&Number.isFinite(target?.y)){event.x=clamp(target.x,0,N);event.y=clamp(target.y,0,N);}eventHistory.push(event);if(eventHistory.length>12)eventHistory.shift();updateEventHistory();}
  function say(s,priority=false,target=null){const level=priority==="notice"?1:priority?2:0,locked=elapsed<statusLockUntil;if(level)recordImportantEvent(s,target);if(alertAction(statusPriority,level,locked)==="queue"){if(statusQueue.at(-1)?.message!==s){statusQueue.push({message:s,priority,target});if(statusQueue.length>4)statusQueue.shift();}return;}if(locked&&level>statusPriority&&statusPriority===1&&currentStatusMessage)statusQueue.unshift({message:currentStatusMessage,priority:"notice",target:null});if(level===2)statusQueue=statusQueue.filter(item=>item.priority==="notice");statusPriority=level;currentStatusMessage=s;statusLockUntil=elapsed+(level?6:4);setStatus(s,true);const t=$("#toast"),focusable=Number.isFinite(target?.x)&&Number.isFinite(target?.y);t.textContent=s;t.dataset.focusX=focusable?String(target.x):"";t.dataset.focusY=focusable?String(target.y):"";t.classList.toggle("focusable",focusable);t.title=focusable?"Focus the reported location":"";t.setAttribute("aria-label",focusable?`${s} Focus the reported location.`:s);t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.classList.remove("show","focusable");t.dataset.focusX="";t.dataset.focusY="";},level?3600:2300);playTone(330,.06,"sine",.025);}
  function playTone(frequency,duration,type="sine",volume=.03){if(document.hidden||!soundEnabled||soundVolume<=0)return;try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume().catch(()=>{});const oscillator=audioCtx.createOscillator(),gain=audioCtx.createGain(),now=audioCtx.currentTime;oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,now);gain.gain.setValueAtTime(Math.max(.0001,volume*soundVolume),now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);oscillator.connect(gain).connect(audioCtx.destination);oscillator.start(now);oscillator.stop(now+duration);}catch{soundEnabled=false;$("#sound").textContent="Sound unavailable";$("#sound").setAttribute("aria-pressed","false");}}
  function playNoise(duration=1,volume=.012,frequency=620){if(!soundEnabled||!audioCtx||audioCtx.state!=="running"||soundVolume<=0)return;const length=Math.ceil(audioCtx.sampleRate*duration),buffer=audioCtx.createBuffer(1,length,audioCtx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<length;i++)data[i]=(Math.random()*2-1)*(1-i/length);const source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain(),now=audioCtx.currentTime;source.buffer=buffer;filter.type="lowpass";filter.frequency.value=frequency;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(volume*soundVolume,now+.12);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);source.connect(filter).connect(gain).connect(audioCtx.destination);source.start(now);}
  function musicStatus(message){const status=$("#music-status");if(status)status.textContent=message;}
  function syncMusicControls(){const label=musicEnabled?"Music on":"Music off";[$("#music"),$("#launch-music")].forEach(button=>{if(!button)return;button.textContent=label;button.setAttribute("aria-pressed",String(musicEnabled));});[$("#music-volume"),$("#launch-music-volume")].forEach(input=>{if(input)input.value=String(Math.round(musicVolume*100));});musicPlayer.volume=effectiveMusicVolume(musicEnabled,musicVolume,musicDuckFactor);}
  function nextGameplayTrack(){if(GAMEPLAY_MUSIC.length<2)return 0;let next=Math.floor(Math.random()*GAMEPLAY_MUSIC.length);if(next===musicTrack)next=(next+1+Math.floor(Math.random()*(GAMEPLAY_MUSIC.length-1)))%GAMEPLAY_MUSIC.length;return next;}
  function primeReckoningMusic(){if(reckoningPreload)return;reckoningPreload=new Audio(RECKONING_MUSIC);reckoningPreload.preload="auto";reckoningPreload.load();}
  function loadMusic(scene,force=false){musicScene=scene;if(scene==="title"){musicTrack=-1;if(force||!musicPlayer.src.endsWith(TITLE_MUSIC))musicPlayer.src=TITLE_MUSIC;musicPlayer.loop=true;}else if(scene==="reckoning"){musicTrack=-1;if(force||!musicPlayer.src.endsWith(RECKONING_MUSIC))musicPlayer.src=RECKONING_MUSIC;musicPlayer.loop=true;}else{const next=nextGameplayTrack();musicTrack=next;musicPlayer.src=GAMEPLAY_MUSIC[next];musicPlayer.loop=false;primeReckoningMusic();}syncMusicControls();}
  async function playMusic(){if(!musicEnabled||musicVolume<=0||document.hidden)return false;const request=++musicRequest;if(!musicPlayer.src)loadMusic(sessionStarted?"gameplay":"title");try{await musicPlayer.play();if(!musicRequestCurrent(request,musicRequest,musicEnabled,musicVolume,document.hidden)){musicPlayer.pause();return false;}musicStarted=true;return true;}catch{if(musicRequestCurrent(request,musicRequest,musicEnabled,musicVolume,document.hidden)){musicStarted=false;musicStatus("Music ready · starts after a click");}return false;}}
  function setMusicScene(scene){if(scene===musicScene&&musicPlayer.src)return;if(!musicPlayer.paused)musicPlayer.pause();loadMusic(scene,true);playMusic();}
  function toggleMusic(){musicEnabled=!musicEnabled;saveProfile({music:musicEnabled});syncMusicControls();if(musicEnabled)playMusic();else{musicRequest+=1;musicStarted=false;musicPlayer.pause();musicStatus("Music muted");}}
  function setMusicVolume(value){musicVolume=clamp(value,0,1);saveProfile({musicVolume});syncMusicControls();if(musicEnabled&&musicVolume>0)playMusic();else if(musicVolume<=0){musicRequest+=1;musicStarted=false;musicPlayer.pause();musicStatus("Music volume is zero");}}
  musicPlayer.addEventListener("ended",()=>{if(musicScene==="gameplay"&&musicEnabled){loadMusic("gameplay",true);playMusic();}});musicPlayer.addEventListener("error",()=>{if(musicEnabled)musicStatus("Music could not be loaded");});
  function duckMusic(duration,factor=.28){musicDuckFactor=Math.min(musicDuckFactor,factor);syncMusicControls();clearTimeout(musicDuckTimer);musicDuckTimer=setTimeout(()=>{musicDuckFactor=1;syncMusicControls();},duration*1000);}
  function sfxPool(name){let pool=sfxPools.get(name);if(pool)return pool;const config=SFX[name];pool=Array.from({length:name.startsWith("sword")?4:2},()=>{const audio=new Audio(config.src);audio.preload="auto";audio.addEventListener("ended",()=>activeSfx.delete(audio));audio.addEventListener("pause",()=>activeSfx.delete(audio));return audio;});sfxPools.set(name,pool);return pool;}
  function reportBlockedSfx(error){if(error?.name==="AbortError")return;soundEnabled=false;saveProfile({sound:false});const button=$("#sound");button.textContent="Sound blocked · tap";button.setAttribute("aria-pressed","false");}
  function unlockCombatSfx(){if(!soundEnabled||soundVolume<=0)return;for(const name of ["sword1","sword2"])for(const audio of sfxPool(name)){audio.volume=0;audio.play().then(()=>{audio.pause();audio.currentTime=0;audio.volume=Math.min(1,soundVolume*SFX[name].gain);}).catch(reportBlockedSfx);}}
  function playSfx(name){const config=SFX[name];if(document.hidden||!config||!soundEnabled||soundVolume<=0)return false;const pool=sfxPool(name),audio=pool.find(item=>item.paused||item.ended)||pool[0];audio.pause();audio.currentTime=0;audio.volume=Math.min(1,soundVolume*config.gain);activeSfx.add(audio);audio.play().catch(error=>{activeSfx.delete(audio);reportBlockedSfx(error);});if(config.duck)duckMusic(config.duck,config.duckFactor);return true;}
  function stopSfx(){for(const audio of activeSfx){audio.pause();audio.currentTime=0;}activeSfx.clear();clearTimeout(musicDuckTimer);musicDuckFactor=1;syncMusicControls();}
  const cueReady=new Map();
  function playCue(name){if(SFX[name]){playSfx(name);return;}if(name==="catastrophe"){playSfx("impact");return;}if(!soundEnabled||document.hidden)return;
    const now=performance.now();
    if(now<(cueReady.get(name)||0))return;
    cueReady.set(name,now+(name==="settle"?1600:650));
    const cues={renew:[[392,0],[588,.12],[784,.24]],ward:[[294,0],[440,.09],[587,.19]],rift:[[147,0],[98,.12],[65,.26]],lost:[[294,0],[196,.16],[147,.32]],warning:[[196,0],[147,.13]],doctrine:[[247,0],[196,.16]],settle:[[392,0],[523,.12]],capture:[[165,0],[220,.12],[330,.26]],victory:[[330,0],[440,.14],[660,.3]],defeat:[[220,0],[165,.16],[110,.34]]};for(const [frequency,delay] of cues[name]||[])setTimeout(()=>playTone(frequency,.25,"triangle",name==="settle"?.015:.035),delay*1000);}
  function updateSoundscape(realTime){if(!soundEnabled||!audioCtx||audioCtx.state!=="running"||paused||over||realTime<nextAmbientReal)return;nextAmbientReal=realTime+5+Math.random()*5;playNoise(2.6,.008,520+Math.random()*260);const root=[82.4,98,110,92.5][currentWorld];playTone(root,2.2,"sine",.009);setTimeout(()=>playTone(root*1.5,1.5,"sine",.006),260);}
  function showSaveWarning(message=""){if(populousTerrainMode)message="Terrain prototype is temporary. Your existing Meddle save remains untouched.";saveIssue=message;const warning=$("#save-warning");if(warning){warning.hidden=!message;warning.textContent=message;}const introWarning=$("#intro-save-warning");if(introWarning&&$("#intro")?.open){introWarning.hidden=!message;introWarning.textContent=message;}}
  function saveIdentity(snapshot){return snapshot?.revision||snapshot?.savedAt||null;}
  function readGameSave(){if(storageTestMode==="failure"){saveIssue="Saving is unavailable. Allow site storage to enable Resume Game.";return null;}if(storageTestMode==="invalidSave"){invalidSaveRaw="{unreadable-world";saveIssue="The saved world could not be read. It will be preserved before a new game starts.";return null;}try{const raw=localStorage.getItem(SAVE_KEY);if(!raw)return null;let value;try{value=JSON.parse(raw);}catch{invalidSaveRaw=raw;saveIssue="The saved world could not be read. It will be preserved before a new game starts.";return null;}const size=snapshotMapSize(value);if(!validSnapshot(value,size)){invalidSaveRaw=raw;saveIssue="The saved world is incomplete or from an incompatible version. It will be preserved before replacement.";return null;}baseSaveStamp=saveIdentity(value);return value;}catch{saveIssue="Saving is unavailable. Allow site storage to enable Resume Game.";return null;}}
  function gameSnapshot(){return{version:1,complete:false,savedAt:new Date().toISOString(),revision:globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`,sessionId:saveSessionId,mode,difficulty,stats,control,marchIndex,mapSize:N,rivals,duelOpponent:rivals===1?firstRival().id:undefined,priority,courts,currentWorld,worldSeed,season,matchVariant,heights,bogs:[...bogs],houses,people,landmarks,frontierEconomy:null,mana,rivalMana:courts[firstRival().id]?.mana??0,water,worldTideStage,worldTideWarningStage,beacon,tool,order,speed,elapsed,simElapsed,nextRivalAct,nextId,battleClock,camera,conquests,factionStarts,rivalIntent,eventHistory};}
  function saveGame(){if(match)return true;if(frameFault||!sessionStarted||over||storageTestMode&&!['failure','transitionFailure'].includes(storageTestMode)||settlementTestMode||reckoningTestMode||combatTestMode||artTestMode||landmarkTestMode||previewTestMode)return false;if(externalSaveRemoved){showSaveWarning("The save slot was removed in another tab. Reload before continuing; this tab will not recreate it.");return false;}if(replacementSaveFailed){showSaveWarning("The replacement could not be saved. Your previous terminal world remains recoverable after reload; this new world is temporary and autosave is paused.");return false;}if(storageTestMode==="failure"){showSaveWarning("Autosave unavailable. Allow site storage before leaving this world.");return false;}if(failNextReplacementSave){failNextReplacementSave=false;replacementSaveFailed=true;showSaveWarning("The replacement could not be saved. Your previous terminal world remains recoverable after reload; this new world is temporary and autosave is paused.");return false;}try{const raw=localStorage.getItem(SAVE_KEY);if(raw){let current=null;try{current=JSON.parse(raw);}catch{}if(current&&validSnapshot(current)&&current.sessionId!==saveSessionId&&saveIdentity(current)!==baseSaveStamp){paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();showSaveWarning("Autosave paused: this world changed in another tab. Reload to resume the newer save.");return false;}}const snapshot=gameSnapshot();localStorage.setItem(SAVE_KEY,JSON.stringify(snapshot));resumableSave=snapshot;baseSaveStamp=saveIdentity(snapshot);showSaveWarning("");return true;}catch{showSaveWarning("Autosave failed. Check browser storage permissions or available space before leaving.");return false;}}
  function clearGameSave(){try{const raw=invalidSaveRaw||localStorage.getItem(SAVE_KEY);if(!invalidSaveRaw&&raw){let current=null;try{current=JSON.parse(raw);}catch{}if(current&&validSnapshot(current)&&current.sessionId!==saveSessionId&&saveIdentity(current)!==baseSaveStamp){showSaveWarning("A newer world exists in another tab. Reload this page before replacing or advancing it.");return false;}}if(invalidSaveRaw&&raw){const backupKey=`${SAVE_KEY}InvalidBackup.${Date.now()}`;localStorage.setItem(backupKey,raw);}invalidSaveRaw=null;}catch{showSaveWarning("The previous save could not be preserved for replacement. Check browser storage permissions.");return false;}resumableSave=null;return true;}
  function restoreGame(snapshot){const restoredSize=snapshotMapSize(snapshot);if(!validSnapshot(snapshot,restoredSize))return false;N=restoredSize;setRoster(savedRoster(snapshot));
    difficulty=Object.hasOwn(difficulties,snapshot.difficulty)?snapshot.difficulty:"standard";
    season=resolveSeason(snapshot.season,snapshot.worldSeed);seasonTheme=SEASON_THEMES[season];
    stats={...freshStats(),...snapshot.stats};control=snapshot.control||objectives(N,matchVariant);
    control.reignId??=snapshot.sessionId+"-"+snapshot.worldSeed;
    if(snapshot.stats?.souls===undefined)stats.souls=Math.max(9,stats.peak);
    marchIndex=Number.isInteger(snapshot.marchIndex)&&control.sites[snapshot.marchIndex]?snapshot.marchIndex:null;scoutIndex=marchIndex??0;inspected=null;
    priority=council().some(d=>d.id===snapshot.priority)?snapshot.priority:"";landKey="";navigation=null;
    resetWorldRefresh();
    courts=Object.fromEntries(council().map(({id})=>[id,{mana:snapshot.courts?.[id]?.mana??snapshot.rivalMana,recoverAt:snapshot.courts?.[id]?.recoverAt||0,flooded:!!snapshot.courts?.[id]?.flooded,intent:"Regrouping",phase:-1}]));
    currentWorld=snapshot.currentWorld;worldSeed=snapshot.worldSeed>>>0;worldRandom=seededRandom(worldSeed^(Math.floor(snapshot.simElapsed*1000)>>>0));heights=normalizePopulousTerrain(snapshot.heights);bogs=new Set(snapshot.bogs);houses=snapshot.houses.map(h=>({...h,veteranExperience:dwellingVeteranExperience(h)}));people=snapshot.people.map(p=>({...p,lastHarmAt:Number.isFinite(p.lastHarmAt)?p.lastHarmAt:snapshot.simElapsed,path:Array.isArray(p.path)?p.path.map(point=>({...point})):[]}));landmarks=Array.isArray(snapshot.landmarks)?snapshot.landmarks.filter(item=>item&&["tree","rock"].includes(item.type)&&Number.isFinite(item.x)&&Number.isFinite(item.y)).map(item=>({...item})):[];frontierEconomy=null;frontierOceanWorld=false;mana=snapshot.mana;water=snapshot.water;worldTideStage=Math.max(0,Math.min(2,Number(snapshot.worldTideStage)||0));beacon={...snapshot.beacon};tool=snapshot.tool||"raise";power=null;order=["settle","gather","roam","fightsettle","reckoning"].includes(snapshot.order)?snapshot.order:"settle";speed=[.5,1,2,4].includes(snapshot.speed)?snapshot.speed:1;elapsed=snapshot.elapsed;simElapsed=snapshot.simElapsed;nextRivalAct=Number.isFinite(snapshot.nextRivalAct)?snapshot.nextRivalAct:simElapsed+5;nextId=snapshot.nextId;battleClock=order==="reckoning"?reckoningClock(realmPopulations(),snapshot.battleClock,Number.isFinite(snapshot.reckoningAt)?7-(elapsed-snapshot.reckoningAt):0):null;camera={...snapshot.camera};conquests={...Object.fromEntries(activeIds().map(id=>[id,0])),...snapshot.conquests};factionStarts=structuredClone(snapshot.factionStarts);eventHistory=Array.isArray(snapshot.eventHistory)?snapshot.eventHistory.filter(event=>event&&Number.isFinite(event.at)&&typeof event.text==="string").slice(-12).map(event=>({at:Math.max(0,event.at),text:event.text.slice(0,240)})):[];pointerView={x:-1,y:-1,inside:false};dragView=null;keys=new Set();hoverCorner=null;over=false;wonLast=false;settlementChange=null;battleFx=[];reckoningPhase=battleClock?(battleClock.march?"march":"clash"):"";lastRivalDoctrine=-1;nextAmbientReal=0;statusQueue=[];statusLockUntil=0;paused=false;sessionStarted=true;reconcileSettlements();setTool(tool);setSpeed(speed);setOrderIndicator(order==="fightsettle"?"Fight + settle":order==="roam"?"Roam":order==="gather"?"Gather":order==="reckoning"?"Reckoning":"Settle");$("#pause").textContent="Pause";resize();updateCameraReadout();updateWorldState();updateUI();updateEventHistory();setStatus(`Resumed ${WORLDS[currentWorld].name} on a ${N}×${N} map from ${new Date(snapshot.savedAt||Date.now()).toLocaleString()}.`);return true;}
  function saveProfile(patch){if(storageTestMode==="failure")return;try{let existing={},raw=storageTestMode==="corrupt"?"{broken":localStorage.getItem("meddleProfile");if(raw!==null){try{const parsed=JSON.parse(raw);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("invalid profile");existing=parsed;}catch{const backupKey=localStorage.getItem("meddleProfileCorruptBackup")===null?"meddleProfileCorruptBackup":`meddleProfileCorruptBackup.${Date.now()}`;localStorage.setItem(backupKey,raw);existing={recoveredFromCorruptProfile:true};}}localStorage.setItem("meddleProfile",JSON.stringify({...existing,version:1,...patch}));}catch{}}
  function completeOnboarding(){onboarding.showTutorial=false;saveProfile({played:true,tutorial:"completed",lastPlayedAt:new Date().toISOString()});}
  function showOnboarding(recordStart=true,resumePaused=false){if(recordStart)saveProfile({tutorial:"started"});introResumePaused=resumePaused;paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();const warning=$("#intro-save-warning");warning.hidden=!saveIssue;warning.textContent=saveIssue;if(!$("#intro").open)$("#intro").showModal();}
  function showOutcomeConflict(message="A newer saved world exists in another tab. Reload to protect and continue from that world."){if(!$("#outcome").open)return;$("#outcome-save-warning").hidden=false;$("#outcome-save-warning").textContent=message;$("#rematch").disabled=true;$("#play-again").disabled=true;$("#outcome-continue-unsaved").hidden=true;$("#outcome-reload").hidden=false;}
  function finish(win){const final=mode==="campaign"&&currentWorld===WORLDS.length-1,wasReckoning=order==="reckoning",survivors=win?population("player"):activeFactionDefs().filter(def=>def.id!=="player").reduce((sum,def)=>sum+population(def.id),0),resultText=wasReckoning?`${win?"Your":"The enemy"} host won the Reckoning with ${survivors} ${survivors===1?"survivor":"survivors"}.`:win?`${WORLDS[currentWorld].name} was won with ${population("player")} souls.`:`${rivals>1?"The rival pantheon":firstRival().name} claimed ${WORLDS[currentWorld].name}.`,expectsSave=!(storageTestMode&&storageTestMode!=="failure")&&!settlementTestMode&&!reckoningTestMode&&!combatTestMode&&!artTestMode&&!landmarkTestMode&&!previewTestMode;recordImportantEvent(resultText);const alreadyFinished=typeof control.finished==="boolean";control.finished=win;const terminalSaved=alreadyFinished||saveGame(),conflict=!terminalSaved&&/newer|another tab/i.test(saveIssue),storageBlocked=expectsSave&&!terminalSaved&&!conflict;over=true;paused=true;wonLast=win;duckMusic(1.2,.35);playCue(win?"victory":"defeat");$("#outcome-title").textContent=win?(final?"The four worlds endure":"Your people endure"):rivals>1?"The rival pantheon claims the world":firstRival().name+" claims the world";const warning=$("#outcome-save-warning"),advance=$("#play-again"),unsaved=$("#outcome-continue-unsaved"),reload=$("#outcome-reload");warning.hidden=!(conflict||storageBlocked);warning.textContent=conflict?"A newer saved world exists in another tab. This result was not saved, and advancing here is blocked to protect that world.":storageBlocked?"This result could not be saved. Reloading or closing now will lose it.":"";advance.disabled=conflict||storageBlocked;unsaved.hidden=!storageBlocked;reload.hidden=!conflict;$("#tally").textContent=Math.floor(simElapsed/60)+"m "+Math.floor(simElapsed%60)+"s  ·  "+conquests.player+" captured  ·  "+survivors+" survivors";
    showRecord(win);if(!conflict&&!testMode)remember(win);$("#outcome").showModal();}
  function togglePause(){if(over||guest()&&!paused)return;paused=!paused;
    if(paused){saveGame();resetGesture();stopSfx();musicRequest++;musicPlayer.pause();audioCtx?.suspend().catch(()=>{});}
    else {playMusic();audioCtx?.resume().catch(()=>{});}
    $("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();say(paused?"The world is still.":"Time flows again.");}
  function updateCameraReadout(){touchPrimedCorner=null;if($("#camera-readout"))$("#camera-readout").textContent=`View ${Math.round(camera.x)}, ${Math.round(camera.y)} · ${Math.round(camera.zoom*100)}% · ${["North","East","South","West"][camera.rotation]}`;}
  function clampCamera(){camera.x=clamp(camera.x,1,N-1);camera.y=clamp(camera.y,1,N-1);}
  function panWorld(dx,dy){touchPrimedCorner=null;camera.x+=dx;camera.y+=dy;clampCamera();updateCameraReadout();}
  function showFocusCue(message){const cue=$("#focus-cue");cue.textContent=message;cue.classList.add("show");clearTimeout(focusCueTimer);focusCueTimer=setTimeout(()=>cue.classList.remove("show"),1800);}
  function focusCameraOn(group,label){if(!group.length){const message=`No ${label.toLowerCase()} to focus.`;say(message);showFocusCue(message);return false;}camera.x=group.reduce((sum,item)=>sum+item.x,0)/group.length;camera.y=group.reduce((sum,item)=>sum+item.y,0)/group.length;clampCamera();hoverCorner=null;pointerView.inside=false;updateCameraReadout();showFocusCue(`Focused · ${label}`);return true;}
  function focusPeople(){const followers=people.filter(person=>person.faction==="player");if(followers.length){const group=clusterFollowerGroups(followers,3).sort((a,b)=>b.length-a.length)[0];return focusCameraOn(group,"your largest group");}const homes=houses.filter(house=>house.faction==="player").sort((a,b)=>b.pop-a.pop);return focusCameraOn(homes.slice(0,1),"your settlement");}
  function focusBattle(){const fighters=people.filter(person=>(person.combatUntil||0)>elapsed);if(!fighters.length){say("No active battle to focus.");showFocusCue("No active battle to focus.");return false;}const group=clusterFollowerGroups(fighters,3).sort((a,b)=>b.length-a.length)[0];return focusCameraOn(group,"the largest active battle");}
  function worldDelta(du,dv){return camera.rotation===0?{x:du,y:dv}:camera.rotation===1?{x:-dv,y:du}:camera.rotation===2?{x:-du,y:-dv}:{x:dv,y:-du};}
  function panScreen(direction,amount=.8){let du=0,dv=0;if(direction==="left"){du=-amount;dv=amount;}if(direction==="right"){du=amount;dv=-amount;}if(direction==="up"){du=-amount;dv=-amount;}if(direction==="down"){du=amount;dv=amount;}const d=worldDelta(du,dv);panWorld(d.x,d.y);}
  function rotateCamera(delta){camera.rotation=(camera.rotation+delta+4)%4;hoverCorner=null;touchPrimedCorner=null;updateCameraReadout();}
  function zoomCamera(delta){touchPrimedCorner=null;camera.zoom=clamp(camera.zoom+delta,.9,2.2);applyZoom();updateCameraReadout();}
  function updateCamera(dt){const rate=6*dt;if(keys.has("arrowleft")||keys.has("a"))panScreen("left",rate);if(keys.has("arrowright")||keys.has("d"))panScreen("right",rate);if(keys.has("arrowup")||keys.has("w"))panScreen("up",rate);if(keys.has("arrowdown")||keys.has("s"))panScreen("down",rate);if(prefs.edges&&!paused&&pointerView.inside&&!dragView){const edge=28;if(pointerView.x<edge)panScreen("left",rate*.7);else if(pointerView.x>view.w-edge)panScreen("right",rate*.7);if(pointerView.y<edge)panScreen("up",rate*.7);else if(pointerView.y>view.h-edge)panScreen("down",rate*.7);}}
  // Keep the animation callback alive after a failed frame. Leave the last
  // good save untouched until the player resumes and a frame completes.
  function frame(t){
    requestAnimationFrame(frame);
    if(frameFault&&paused){lastTime=t;return}
    try{
      if(frameFault)ctx.reset?.();
      runFrame(t);
      frameFault=false;
    }catch(error){
      console.error("Meddle frame interrupted",error);
      frameFault=paused=true;
      $("#pause").textContent="Resume";
      updateWorldState();
      resetGesture();
      stopSfx();
      musicRequest++;
      musicPlayer.pause();
      audioCtx?.suspend().catch(()=>{});
    }
  }
  function runFrame(t){const raw=t-lastTime,dt=Math.min(.05,raw/1000||0);lastTime=t;const updateAt=performance.now();updateCamera(dt);update(dt);updateSoundscape(t/1000);const updateCost=performance.now()-updateAt;const drawAt=performance.now();draw();const drawCost=performance.now()-drawAt;let saveCost=0;if(sessionStarted&&!paused&&!over&&t>=nextAutoSaveAt){const saveAt=performance.now();saveGame();saveCost=performance.now()-saveAt;nextAutoSaveAt=t+5000;}if(perfTestMode&&raw>0){for(const [list,value] of [[perfFrames,raw],[perfUpdate,updateCost],[perfDraw,drawCost]]){list.push(value);if(list.length>240)list.shift();}if(saveCost){perfSave.push(saveCost);if(perfSave.length>24)perfSave.shift();}const sorted=[...perfFrames].sort((a,b)=>a-b),mean=perfFrames.reduce((sum,value)=>sum+value,0)/perfFrames.length,p95=sorted[Math.floor(sorted.length*.95)]||0,p99=sorted[Math.floor(sorted.length*.99)]||0,max=sorted.at(-1)||0,avg=list=>list.length?list.reduce((sum,value)=>sum+value,0)/list.length:0;$("#perf-readout").textContent=`Frame ${mean.toFixed(1)} ms mean · ${p95.toFixed(1)} p95 · ${p99.toFixed(1)} p99 · ${max.toFixed(1)} max · update ${avg(perfUpdate).toFixed(1)} · draw ${avg(perfDraw).toFixed(1)} · save ${avg(perfSave).toFixed(1)} ms · ${people.length} walkers · ${houses.length} dwellings`;$("#perf-readout").hidden=false;}}

  for(const button of $$("[data-show]"))button.addEventListener("click",()=>{
    $(".sidebar").dataset.panel=button.dataset.show;
    $(".sidebar").scrollTop=0;
    for(const other of $$("[data-show]"))other.setAttribute("aria-pressed",String(other===button));
  });
  function resetGesture(){
    dragView=touchPrimedCorner=hoverCorner=null;
    pointerView.inside=false;keys.clear();
  }
  window.addEventListener("blur",resetGesture);
  canvas.addEventListener("lostpointercapture",e=>{if(dragView?.id===e.pointerId)resetGesture()});
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0||!e.isPrimary||dragView){resetGesture();return;}
    const r=canvas.getBoundingClientRect(),corner=nearestCorner(e.clientX-r.left,e.clientY-r.top);canvas.setPointerCapture(e.pointerId);dragView={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,corner,pointerType:e.pointerType};pointerView={x:e.clientX-r.left,y:e.clientY-r.top,inside:true};hoverCorner=corner;});
  canvas.addEventListener("pointermove",e=>{const r=canvas.getBoundingClientRect();pointerView={x:e.clientX-r.left,y:e.clientY-r.top,inside:true};if(!dragView){hoverCorner=nearestCorner(pointerView.x,pointerView.y);return;}if(dragView.id!==e.pointerId)return;const dx=e.clientX-dragView.x,dy=e.clientY-dragView.y,dragThreshold=terrainDragThreshold(dragView.pointerType);if(Math.hypot(dx,dy)>dragThreshold)dragView.moved=true;if(dragView.moved){hoverCorner=null;const a=-2*dx/view.tw,b=-2*dy/view.th,d=worldDelta((a+b)/2,(b-a)/2);panWorld(d.x,d.y);dragView.x=e.clientX;dragView.y=e.clientY;}});
  canvas.addEventListener("pointerup",e=>{if(!dragView||dragView.id!==e.pointerId)return;const moved=dragView.moved,committedCorner=dragView.corner,pointerType=e.pointerType;dragView=null;if(moved){touchPrimedCorner=null;return;}hoverCorner=committedCorner;if(power&&pointerType==="touch"){
      const tile=nearestTile(pointerView.x,pointerView.y);
      if(!tile||tile.x!==touchPrimedCorner?.x||tile.y!==touchPrimedCorner?.y){
        touchPrimedCorner=tile;
        showFocusCue("Tap the same plot again to cast");
        return;
      }
    }
    if(!power&&pointerType==="touch"&&(tool==="raise"||tool==="lower")){const decision=touchTerrainCommit(touchPrimedCorner,committedCorner);touchPrimedCorner=decision.next;if(!decision.commit){if(committedCorner)say(`Joint ${committedCorner.x},${committedCorner.y} selected. Tap it again to ${tool}.`);else say("Aim closer to a terrain joint.");return;}}handleWorld(e,committedCorner);});
  canvas.addEventListener("pointercancel",()=>{dragView=null;touchPrimedCorner=null;});canvas.addEventListener("pointerleave",()=>{if(!touchPrimedCorner){pointerView.inside=false;hoverCorner=null;}});
  canvas.addEventListener("wheel",e=>{e.preventDefault();zoomCamera(e.deltaY<0?.1:-.1);},{passive:false});
  overview.addEventListener("click",e=>centerFromOverview(e.clientX,e.clientY));overview.addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(k==="home"){const home=people.find(p=>p.faction==="player"&&p.leader)||factionStarts.player;camera.x=home.x;camera.y=home.y;e.preventDefault();e.stopPropagation();updateCameraReadout();return;}const delta={arrowleft:[-2,0],arrowright:[2,0],arrowup:[0,-2],arrowdown:[0,2]}[k];if(delta){panWorld(delta[0],delta[1]);e.preventDefault();e.stopPropagation();}});
  $$('[data-priority]').forEach(input=>input.addEventListener("input",()=>{if(!frontierEconomy)return;input.nextElementSibling.textContent=input.value;const priorities=frontierEconomy.stock.player.priorities;priorities[input.dataset.priority]=Number(input.value);for(const person of people)if(person.faction==="player"&&!person.leader){person.job=workerJob(person.id,priorities);person.retarget=0;}updateUI();}));
  window.addEventListener("keydown",e=>{if(document.querySelector("dialog[open]")||e.target.closest?.("input, select, textarea"))return;const k=e.key.toLowerCase();if(k===" "&&e.target===document.body&&!e.repeat){togglePause();e.preventDefault();return;}if(k==="escape"&&power){selectPower(null);say("Power target cancelled.");e.preventDefault();return;}if(e.repeat)return;if(k==="h"||k==="b"){(k==="h"?focusPeople:focusBattle)();e.preventDefault();return;}if(["arrowleft","arrowright","arrowup","arrowdown","w","a","s","d"].includes(k)){keys.add(k);e.preventDefault();return;}if(k==="z"||k==="x"){rotateCamera(k==="z"?-1:1);e.preventDefault();return;}if(k==="r"||k==="f"){e.preventDefault();if(power){say("Cancel the armed power before shaping terrain.");return;}if(paused){say("Resume the world before shaping terrain.");return;}if(!hoverCorner){say("Hover a terrain joint first.");return;}const delta=k==="r"?1:-1;if(shape(hoverCorner,delta)){setStatus(`${k==="r"?"Raised":"Lowered"} joint ${hoverCorner.x},${hoverCorner.y} with the ${k.toUpperCase()} key.${landmarkFeedback()}${describeSettlementChange(settlementChange)}`);updateUI();}return;}});window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
  $$('.tool').forEach(b=>b.addEventListener("click",()=>{touchPrimedCorner=null;setTool(b.dataset.tool);}));
  const geometryWireframeButton=$("#geometry-wireframe"),mapNavigation=$("#map-navigation"),navigationPositionInput=$("#navigation-position"),applyNavigationPosition=position=>{navigationPosition=["top-right","top-left","bottom-right","bottom-left"].includes(position)?position:"top-right";mapNavigation.className=`map-navigation ${navigationPosition}`;navigationPositionInput.value=navigationPosition;};geometryWireframeButton.hidden=!originalGeometryStudy;geometryWireframeButton.setAttribute("aria-pressed",String(geometryWireframe));geometryWireframeButton.querySelector("small").textContent=geometryWireframe?"On":"Off";geometryWireframeButton.addEventListener("click",()=>{geometryWireframe=!geometryWireframe;geometryWireframeButton.setAttribute("aria-pressed",String(geometryWireframe));geometryWireframeButton.querySelector("small").textContent=geometryWireframe?"On":"Off";saveProfile({geometryWireframe});});applyNavigationPosition(navigationPosition);navigationPositionInput.addEventListener("change",event=>{applyNavigationPosition(event.target.value);saveProfile({navigationPosition});});
  $$('.order').forEach(b=>b.addEventListener("click",()=>{if(order==="reckoning")return;
      if(guest()){requestMove(0,match.api.orders.indexOf(b.dataset.order),-1,indexOfTeam(priority));return}
      marchIndex=null;order=b.dataset.order;for(const p of people)if(p.faction==="player"){p.retarget=0;p.working=p.scouting=p.surveying=false;}setOrderIndicator({settle:"Settle",gather:"Gather",roam:"Roam",fightsettle:"Fight + settle"}[order]);setStatus({settle:"Your people seek broad, level ground.",gather:"Your leader follows the beacon and the tribe follows the leader.",roam:"Your people roam outward and confront rivals.",fightsettle:"Your people fight reachable enemies nearby, then settle when the area is clear."}[order]);}));
  $("#consolidate-bands").addEventListener("click",()=>{if(requestMove(1))return;const before=population("player"),result=consolidateFaction("player");if(!result.operations){setStatus("No nearby ordinary followers can consolidate yet.");return;}const after=population("player"),folded=result.beforeBands-result.afterBands,message=`Consolidated ${folded} nearby band${folded===1?"":"s"}: ${result.beforeBands} → ${result.afterBands} active bands. ${after} souls remain.${result.promotions?` ${result.promotions} veteran promotion${result.promotions===1?"":"s"}.`:""}`;say(message,true,people.find(p=>p.faction==="player"));if(after!==before)console.error("Follower consolidation changed population",{before,after});updateUI();});
  $$('[data-speed]').forEach(b=>b.addEventListener("click",()=>setSpeed(Number(b.dataset.speed))));
  $$('[data-power]').forEach(b=>b.addEventListener("click",()=>{const name=b.dataset.power;if(name==="champion"||name==="flood"||name==="armageddon")confirmPower(name);else selectPower(power===name?null:name);}));
  $$('[data-pan]').forEach(b=>b.addEventListener("click",()=>panScreen(b.dataset.pan,1.35)));$("#home-view").addEventListener("click",()=>{const home=people.find(p=>p.faction==="player"&&p.leader)||factionStarts.player;camera.x=home.x;camera.y=home.y;camera.zoom=1.8;camera.rotation=0;applyZoom();updateCameraReadout();});$("#focus-people").addEventListener("click",focusPeople);$("#focus-battle").addEventListener("click",focusBattle);$("#zoom-in").addEventListener("click",()=>zoomCamera(.12));$("#zoom-out").addEventListener("click",()=>zoomCamera(-.12));$("#rotate-left").addEventListener("click",()=>rotateCamera(-1));$("#rotate-right").addEventListener("click",()=>rotateCamera(1));
  $("#beacon").addEventListener("click",()=>setTool("beacon"));$("#pause").addEventListener("click",togglePause);
  $("#resume-battle").addEventListener("click",()=>{if(paused)togglePause()});
  $("#toast").addEventListener("click",()=>{const x=Number($("#toast").dataset.focusX),y=Number($("#toast").dataset.focusY);if($("#toast").classList.contains("focusable")&&Number.isFinite(x)&&Number.isFinite(y))focusEvent({x,y});});
  $("#sound").addEventListener("click",()=>{soundEnabled=!soundEnabled;saveProfile({sound:soundEnabled});$("#sound").textContent=soundEnabled?"Sound on":"Sound off";$("#sound").setAttribute("aria-pressed",String(soundEnabled));if(soundEnabled){playSfx("sword1");nextAmbientReal=0;}else{stopSfx();if(audioCtx?.state==="running")audioCtx.suspend().catch(()=>{});}});
  $("#volume").addEventListener("input",e=>{soundVolume=Number(e.target.value)/100;saveProfile({volume:soundVolume});for(const audio of activeSfx)audio.volume=Math.min(1,soundVolume*1.25);if(soundEnabled&&soundVolume>0)playSfx("sword1");else if(soundVolume<=0)stopSfx();});
  $("#music").addEventListener("click",toggleMusic);$("#launch-music").addEventListener("click",toggleMusic);$("#music-volume").addEventListener("input",e=>setMusicVolume(Number(e.target.value)/100));$("#launch-music-volume").addEventListener("input",e=>setMusicVolume(Number(e.target.value)/100));
  function enterRoom(roomAction){
    rooms(roomAction).catch(()=>{
      const dialog=$("#room-dialog");
      $("#room-title").textContent="Rooms unavailable";
      $("#room-note").textContent="Unable to load multiplayer. Solo Play is still available.";
      $("#room-exit").onclick=()=>location.replace("../../");
      if(!dialog.open)dialog.showModal();
    });
  }
  $("#studio-continue").addEventListener("click",()=>{
    unlockCombatSfx();
    $("#studio-intro").close();
    const roomAction=roomIntent();
    if(roomAction&&!testMode){
      playMusic();
      enterRoom(roomAction);
      return;
    }
    if($("#launch").open)return;
    $("#launch").showModal();
    $(resumableSave?"#launch-resume":"#launch-new").focus({preventScroll:true});
    playMusic();
  });
  $("#studio-intro").addEventListener("cancel",event=>event.preventDefault());
  $("#help").addEventListener("click",()=>{helpWasPaused=paused;paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();$("#help-dialog").showModal();$("#close-help").focus();});$("#close-help").addEventListener("click",()=>{$("#help-dialog").close();paused=helpWasPaused;$("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();});$("#help-dialog").addEventListener("cancel",event=>{event.preventDefault();$("#close-help").click();});$("#replay-intro").addEventListener("click",()=>{$("#help-dialog").close();showOnboarding(false,helpWasPaused);});
  $("#events").addEventListener("click",()=>{eventsWasPaused=paused;paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();updateEventHistory();$("#events-dialog").showModal();});$("#close-events").addEventListener("click",()=>{$("#events-dialog").close();paused=eventsWasPaused;$("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();});$("#events-dialog").addEventListener("cancel",e=>{e.preventDefault();$("#close-events").click();});
  $("#settings").addEventListener("click",()=>{settingsWasPaused=paused;paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();$("#settings-dialog").showModal();$("#close-settings").focus();});$("#close-settings").addEventListener("click",()=>{$("#settings-dialog").close();paused=settingsWasPaused;$("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();});$("#settings-dialog").addEventListener("cancel",event=>{event.preventDefault();$("#close-settings").click();});
  $("#world-name").addEventListener("click",()=>{worldDetailsWasPaused=paused;paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();const world=WORLDS[currentWorld];$("#world-details-title").textContent=`World ${WORLD_NUMERALS[currentWorld]} · ${world.name}`;$("#world-details-meta").textContent=`${world.code} · seed ${worldSeed} · ${seasonTheme.label} · ${matchVariantRule(matchVariant).name} · ${N}×${N}`;$("#world-details-copy").textContent=`${mapSizeDescription(N)}. ${rulesDescription()} ${match?"The host controls pausing. Your own faction always appears cyan.":council().map(d=>d.name+" · "+RIVAL_PLANS[d.id].summary).join(" ")}`;$("#world-dialog").showModal();});$("#close-world-details").addEventListener("click",()=>{$("#world-dialog").close();paused=worldDetailsWasPaused;$("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();});$("#world-dialog").addEventListener("cancel",e=>{e.preventDefault();$("#close-world-details").click();});
  $("#begin").addEventListener("click",()=>{completeOnboarding();$("#intro").close();paused=introResumePaused;$("#pause").textContent=paused?"Resume":"Pause";updateWorldState();updateUI();});$("#intro").addEventListener("cancel",e=>e.preventDefault());
  function restart(forced=null){if($("#outcome").open)$("#outcome").close();
    const randomDuel=rivals===1&&!testModeLabel()&&!championTestMode&&!frontierTestMode;
    setRoster(rosterIds(rivals,forced||(randomDuel?drawDuelOpponent():"rival")));
    generateWorld();resize();paused=false;sessionStarted=true;nextAutoSaveAt=performance.now()+1000;$("#pause").textContent="Pause";}
  function selectedMatchVariant(){return document.querySelector('input[name="match-variant"]:checked')?.value||"classic"}
  $("#cpu-count").addEventListener("change",e=>{
    const large=Number(e.target.value)>1;
    for(const radio of $$('[name="map-size"]'))radio.disabled=large&&Number(radio.value)<74;
    if(large&&selectedMapSize()<74)document.querySelector('[name="map-size"][value="74"]').checked=true;
  });
  $("#priority").addEventListener("change",e=>{
    priority=e.target.value;
    $('[data-order="roam"]').click();
    if(priority)showFocusCue("March on "+factionName(priority));
  });
  for(const {id} of FACTION_DEFS.slice(1)){
    const button=document.createElement("button");
    button.dataset.realm=id;
    button.addEventListener("click",()=>{
      const empire=houses.filter(h=>h.faction===id).sort((a,b)=>b.pop-a.pop);
      const target=empire[0]||people.find(p=>p.faction===id);
      if(!target)return;
      camera.x=target.x;camera.y=target.y;updateCameraReadout();
      showFocusCue(factionName(id)+" · "+RIVAL_PLANS[id].style+" · "+courts[id].intent);
    });
    $("#realms").append(button);
  }
  function selectedMapSize(){const value=Number(document.querySelector('input[name="map-size"]:checked')?.value);return SUPPORTED_MAP_SIZES.includes(value)?value:34;}
  function landscapeFor(N,currentWorld,ids,worldRandom,variant){
    const world=WORLDS[currentWorld],factionStarts=realmStarts(N,ids,worldRandom);
    let heights=rollingHills(N,factionStarts,worldRandom,world.relief);
    const viableRouteTiles=new Set(),starts=Object.values(factionStarts);
    const sites=objectives(N,variant).sites;
    if(currentWorld===3&&starts.length>1)for(let y=0;y<=N;y++)for(let x=0;x<=N;x++)
      heights[y][x]=windscarHeight(heights[y][x],x,y,starts[0],starts[1]);
    function connect(a,b){
      for(const key of viableRouteCells(a,b,N))viableRouteTiles.add(key);
      carveViableRoute(a,b,Math.floor(world.water)+1);
    }
    for(let i=0;i<starts.length;i++){
      if(starts.length>1)connect(starts[i],starts[(i+1)%starts.length]);
      if(sites.length)connect(starts[i],sites[0]);
    }
    for(const site of sites){
      if(site!==sites[0])connect(sites[0],site);smoothPatch(site.x,site.y,2.5,4);
    }
    if(currentWorld===1){
      // A ford at each end keeps an overland alternative to raising the cut.
      for(let x=5;x<N-5;x++)if(Math.abs(x-N/2)>3&&starts.every(a=>Math.abs(a.x-x)>5||Math.abs(a.y-N/2)>6))
        for(let y=N/2;y<=N/2+1;y++)heights[y][x]=1;
    }
    for(const a of starts){
      smoothPatch(a.x,a.y,2.75,4);
      if(currentWorld===0){
        // Limit the surrounding shoulder so normalization cannot lift the training field.
        for(let y=Math.max(0,a.y-4);y<=Math.min(N,a.y+5);y++)
          for(let x=Math.max(0,a.x-4);x<=Math.min(N,a.x+5);x++){
            const d=Math.max(0,a.y-2-y,y-a.y-3,a.x-2-x,x-a.x-3);
            heights[y][x]=d?Math.min(4+d,heights[y][x]):4;
          }
        heights[a.y+3][a.x+3]=5;
      }
    }
    heights=normalizePopulousTerrain(heights.map(row=>row.map(h=>7-h))).map(row=>row.map(h=>7-h));
    return {grid:heights,starts:factionStarts,reserved:viableRouteTiles};
      function carveViableRoute(a,b,h){const steps=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*2);for(let i=0;i<=steps;i++){const t=i/steps,x=clamp(Math.round(a.x+(b.x-a.x)*t),1,N-1),y=clamp(Math.round(a.y+(b.y-a.y)*t),1,N-1);for(const [dx,dy] of [[0,0],[1,0],[0,1]])heights[y+dy][x+dx]=Math.max(h,heights[y+dy][x+dx]);}}

  function smoothPatch(cx, cy, r, h) {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) if (x >= 0 && y >= 0 && x <= N && y <= N && Math.hypot(x - cx, y - cy) < r) heights[y][x] = h;
  }


  }

  function paintChart(g,n,grid,sea){
    const dx=g.canvas.width/n,dy=g.canvas.height/n;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const z=grid[y][x];
      g.fillStyle=z<=sea?"#22576c":["","#749357","#84a356","#73984b","#628242","#465d38","#454934","#77694c"][Math.round(z)];
      g.fillRect(x*dx,y*dy,dx+1,dy+1);
    }
  }
  function pin(g,x,y,color){
    g.save();g.translate(x,y);g.rotate(Math.PI/4);g.fillStyle=color;g.strokeStyle="#201b22";g.lineWidth=2;
    g.fillRect(-5,-5,10,10);g.strokeRect(-5,-5,10,10);g.restore();
  }
  function siteMarks(g){
    if(order==="reckoning")return;
    for(const site of control.sites)pin(g,site.x*g.canvas.width/N,site.y*g.canvas.height/N,colors[site.owner]||"#ffe99a");
  }
  function shrines(){
    if(order==="reckoning")return;
    for(const site of control.sites){
      const q=iso(site.x,site.y,Math.max(water,elevation(site.x,site.y))),color=colors[site.claim||site.owner]||"#ffe99a";
      ctx.save();ctx.translate(q.x,q.y);
      ctx.strokeStyle=color;ctx.setLineDash([6,5]);ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,view.tw*1.62,view.th*1.62,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
      ctx.scale(view.tw/90,view.tw/90);
      for(let i=0;i<3;i++){
        const w=34-i*6,y=-i*5;
        ctx.fillStyle="#463d42";ctx.beginPath();ctx.moveTo(-w,y);ctx.lineTo(0,y+16);ctx.lineTo(w,y);ctx.lineTo(w,y+5);ctx.lineTo(0,y+21);ctx.lineTo(-w,y+5);ctx.fill();
        ctx.fillStyle=i===2?color:"#e1ca98";ctx.beginPath();ctx.moveTo(-w,y);ctx.lineTo(0,y-13);ctx.lineTo(w,y);ctx.lineTo(0,y+16);ctx.fill();
      }
      for(const sign of [-1,1]){
        ctx.fillStyle=sign===1?"#756370":"#efdbad";ctx.beginPath();ctx.moveTo(0,-65);ctx.lineTo(sign*7,-50);ctx.lineTo(sign*11,-10);ctx.lineTo(0,-5);ctx.fill();
      }
      pin(ctx,0,-76,color);ctx.restore();
    }
  }
  function tickWar(step,totals){
    stats.peak=Math.max(stats.peak,totals.player);
    for(const [id,n] of Object.entries(totals))if(n>stats.size){stats.size=n;stats.largest=id}
    if(mode==="sandbox"){mana=999;return}
    if(order==="reckoning")return;
    for(const id of match?activeIds():["player"]){
      const command=teamCommand(id);
      if(command.order!=="settle"||command.marchIndex!==null||houses.some(h=>h.faction===id))continue;
      const own=people.filter(p=>p.faction===id);
      if(own.length&&own.every(p=>p.leader||p.champion)){
        const founder=own.find(p=>!p.champion)||own[0];
        founder.leader=founder.champion=false;
        founder.retarget=founder.settle=0;
        if(id==="player")say("Last settler · rebuilding your realm",true,founder);
      }
    }
    let engaged=0;
    for(const p of people)if(p.combatUntil>elapsed)engaged+=bandSize(p);
    stats.battle=Math.max(stats.battle,engaged);
    if(currentWorld===2&&simElapsed>=63&&!control.warned){control.warned=true;say("Eruption in 12 seconds · watch the inner slopes",true,factionStarts.player)}
    if(currentWorld===2&&simElapsed>=75&&!control.erupted){
      control.erupted=true;
      for(const a of Object.values(factionStarts)){
        const x=a.x+Math.sign(N/2-a.x)*3,y=a.y;
        heights[y][x]=7;addBattleFx(x,y,"volcano","#f8864c");addBoulderField(x,y,2,3,true);
      }
      boundRelief(true);reconcileSettlements();say("Cinder Crown erupts · level broken fields to rebuild",true,factionStarts.player);
    }
    const armies=control.sites.map(site=>{
      if(site.owner&&!totals[site.owner])site.owner=null;
      const present=new Set();
      for(const p of people)if(dist(p,site)<2.3&&dry(Math.floor(p.x),Math.floor(p.y)))present.add(p.faction);
      return present;
    });
    const earned=control.earned;
    const winner=contest(control,armies,step);
    if(!earned&&control.earned){playCue("ward");say("Crown secured · Ward it before Reckoning for protection",true,control.sites[0])}
    return winner;
  }

  // Assign by persistent band ID so a marcher never switches jobs mid-route.
  function onExpedition(p){return p.leader||p.champion||p.id%3===0}
  function strategicTarget(p){
    if(match||p.faction==="player"){
      const index=teamCommand(p.faction).marchIndex;
      return index!==null&&onExpedition(p)?control.sites[index]:null;
    }
    const plan=difficulties[difficulty],sites=control.sites;
    if(!sites.length||simElapsed<plan.send||!houses.some(h=>h.faction===p.faction))return null;
    if(!p.leader&&p.id%plan.formation!==0)return null;
    if(sites.length===1)return control.earned&&difficulty!=="ruthless"?null:sites[0];
    const goals=sites.filter(s=>s.owner!==p.faction||s.contested);
    return goals[p.id%goals.length]||sites[0];
  }
  function focusPoint(p,msg){
    if(!p)return;
    camera.x=p.x;camera.y=p.y;clampCamera();updateCameraReadout();showFocusCue(msg);
  }
  function findCrossing(a,b){
    if(!a||!b||dist(a,b)<2||findPath(a.x,a.y,b.x,b.y).length)return null;
    const steps=Math.ceil(dist(a,b)*2);
    for(let i=1;i<=steps;i++){
      const x=Math.floor(a.x+(b.x-a.x)*i/steps),y=Math.floor(a.y+(b.y-a.y)*i/steps);
      if(!dry(x,y))return {x,y};
    }
    return null;
  }
  function roadTo(site,id="player",origin=null){
    const start=origin||nearestTo(site,people.filter(p=>p.faction===id))||houses.find(h=>h.faction===id);
    if(!start||dist(start,site)<2||findPath(start.x,start.y,site.x,site.y).length)return;
    // A paid public causeway prevents an isolated last army or shrine.
    if(id==="player"){if(!spend(80))return}
    else{if(courts[id].mana<80)return;courts[id].mana-=80}
    const floor=Math.floor(water)+1;
    carveViableRoute(start,site,floor);
    for(const key of viableRouteCells(start,site,N)){
      const [x,y]=key.split(",").map(Number);
      if(x<0||y<0||x>=N||y>=N)continue;
      for(const dx of [0,1])for(const dy of [0,1])heights[y+dy][x+dx]=Math.max(floor,heights[y+dy][x+dx]);
      bogs.delete(key);
    }
    landmarks=landmarks.filter(l=>!landmarkBlocksPath(l)||!onSegment(l,start,site));
    boundRelief(true);navigation=null;reconcileSettlements();say(factionName(id)+" raised a crossing · 80 influence",true,site);
  }
  function onSegment(p,a,b){return dist(p,a)+dist(p,b)-dist(a,b)<.2}
  function refreshOrders(totals){
    $("#objective").title=mode==="sandbox"?"Restore the starting plateau and add five walkers":matchVariant==="dominion"?"Scout the next shrine. Hold any two for 45 seconds.":matchVariant==="classic"?"Scout the Crown. Hold it alone for 15 seconds to unlock Reckoning.":"Find a surviving enemy.";
    $("#pace").title=match?"Room speed · 1×":"Change world speed";
    if(order!=="gather")marchIndex=null;
    $(".game-shell").classList.toggle("solo",mode==="sandbox");
    $("#field-orders").hidden=order==="reckoning";
    const solo=mode==="sandbox",s=control.sites[scoutIndex],classic=matchVariant==="classic";
    const left=council().filter(d=>totals[d.id]>0);
    const target=priority||left[0]?.id||firstRival().id;
    $("#pace").textContent=(speed===.5?"½":speed)+"× · "+(marchIndex!==null?"March "+control.sites[marchIndex].name:order==="fightsettle"?"Fight + settle":order==="roam"&&priority?"Raid "+factionName(priority):order);
    const owner=s?.contested?"Contested":s?.claim||s?.owner?factionName(s.claim||s.owner):"Open";
    $("#objective").textContent=solo?"Sandbox · Restore":!s?(left.length===1?"Last rival · ":"Scout · ")+factionName(target):
      classic?(control.earned?(crownGuard()?"Crown ✓ · Guarded":"Crown ✓ · "+(s.owner==="player"?"Held":owner)):owner+" · Crown "+Math.floor(s.time)+"/15s"):
      s.name+" · "+owner+" · "+(control.majority?factionName(control.majority)+" "+Math.floor(control.seconds)+"/45s":"Hold 2/3");
    $("#march").hidden=solo;
    $("#march").textContent=s?"March · "+s.name:order==="roam"?"Attacking "+(priority?factionName(priority):"nearest"):"Attack "+factionName(target);
    const threat=houses.find(h=>h.faction==="player"&&h.threat>simElapsed);
    $("#danger").hidden=!threat;$("#danger").onclick=()=>focusPoint(threat,"Home under attack");$("#danger").textContent="⚔ Home under attack";
    $(".faction.rival").hidden=solo;
    $("#rival-intent").hidden=solo;
  }
  $("#pace").onclick=()=>{setSpeed(speed===4?.5:speed*2);updateUI()};
  function lastPocket(){
    const id=priority||council().find(d=>population(d.id)>0)?.id;
    return houses.find(h=>h.faction===id)||people.find(p=>p.faction===id);
  }
  $("#objective").onclick=()=>{
    if(paused&&mode==="sandbox")return;
    if(mode==="sandbox"){
      const a=factionStarts.player;smoothPatch(a.x,a.y,3,Math.max(4,water+1));boundRelief(true);reconcileSettlements();
      for(let i=0;i<5;i++)spawn("player",a.x,a.y,!i&&!people.some(p=>p.leader));
      focusPoint(a,"Five new walkers");return;
    }
    if(control.sites.length>1)scoutIndex=(scoutIndex+1)%control.sites.length;
    const s=control.sites[scoutIndex]||lastPocket();
    if(!s)return;
    if(!s.name){
      const start=nearestTo(s,people.filter(p=>p.faction==="player"));
      const cut=findCrossing(start,s);
      if(cut){focusPoint(cut,"Raise a crossing here · Attack offers a causeway");return}
    }
    focusPoint(s,s.name?(control.sites.length>1?"March to claim · tap again to cycle":control.earned?"Reckoning unlocked · Ward a held Crown for protection":"March and hold alone for 15s"):"Enemy pocket");
    refreshOrders(realmPopulations());
  };
  $("#march").onclick=()=>{
    if(paused||order==="reckoning"||match&&(match.wait||!population("player")))return;
    const s=control.sites[scoutIndex],goal=s||lastPocket();
    if(!goal)return;
    const start=nearestTo(goal,people.filter(p=>p.faction==="player"));
    if(start&&dist(start,goal)>2&&!findPath(start.x,start.y,goal.x,goal.y).length){
      const cut=findCrossing(start,goal);focusPoint(cut||goal,"Route blocked · raise a crossing");
      confirmAction("Open a crossing?","Spend 80 influence to raise a public route. Enemies can cross too.",()=>{if(!requestMove(2,scoutIndex))roadTo(goal)});return;
    }
    if(guest()){requestMove(0,1,scoutIndex,-1);focusPoint(s,"Marching to "+s.name);return}
    if(!s){priority=goal.faction;$('[data-order="roam"]').click();return}
    $('[data-order="gather"]').click();marchIndex=scoutIndex;
    setOrderIndicator("March · "+s.name);focusPoint(s,"Marching to "+s.name);updateUI();
  };
  let action=null;
  function confirmAction(title,detail,fn){
    if(paused||over)return;
    action=fn;paused=true;resetGesture();
    $("#invoke-title").textContent=title;$("#impact").textContent=detail;
    $("#invoke").showModal();$("#dismiss").focus();
  }
  function closeAction(yes){
    $("#invoke").close();paused=false;const fn=action;action=null;
    if(yes&&fn)fn();updateUI();updateWorldState();
  }
  $("#cast").onclick=()=>closeAction(true);$("#dismiss").onclick=()=>closeAction(false);
  $("#invoke").oncancel=e=>{e.preventDefault();closeAction(false)};
  function crownGuard(){
    const crown=control.sites[0];
    if(matchVariant!=="classic"||!crown?.owner||crown.contested)return null;
    return warded({...crown,faction:crown.owner},control.wards,simElapsed)?crown.owner:null;
  }
  function confirmPower(name){
    const flooded=houses.filter(h=>tileHeight(Math.floor(h.x),Math.floor(h.y))<=Math.min(4,water+1)+.05);
    const detail=name==="armageddon"?(crownGuard()?(crownGuard()==="player"?"Your army":factionName(crownGuard()))+" holds the warded Crown and has a defensive advantage. ":"A Ward over a held Crown protects its army in the final battle. ")+"All "+houses.length+" dwellings will be abandoned. No turning back. "+activeFactionDefs().map(d=>d.name+" "+population(d.id)).join(" · "):
      name==="flood"?"Raise water everywhere. "+flooded.length+" homes will flood, including "+flooded.filter(h=>h.faction==="player").length+" of yours.": "Crown a walker and order your people to attack.";
    confirmAction(POWER_INFO[name].name+" · "+COST[name],detail,()=>usePower(name,null));
  }
  const symbols={player:"◆",rival:"▲",rival2:"●",rival3:"✦"};
  let inspected=null,lessonActive=false;
  function preferences(){
    const fields={labels:["Building labels","Always","Contextual","Off"],units:["Unit counters","Always","Grouped","Off"],quality:["Graphics","Auto","Low","High"],edges:["Edge scrolling"],shake:["Screen shake"],motion:["Reduced motion"],symbols:["Team symbols"]};
    const stored=onboarding.profile?.display||{};
    for(const [key,[title,...choices]] of Object.entries(fields)){
      const l=document.createElement("label"),input=document.createElement(choices.length?"select":"input");
      input.id="pref-"+key;
      if(choices.length){
        for(const text of choices)input.add(new Option(text,text));
        if(choices.includes(stored[key]))prefs[key]=stored[key];
        input.value=prefs[key];l.append(title,input);
      }else{
        input.type="checkbox";input.checked=prefs[key]=stored[key]??prefs[key];l.append(input," "+title);
      }
      input.onchange=()=>{
        prefs[key]=choices.length?input.value:input.checked;
        saveProfile({display:prefs});document.body.classList.toggle("calm",prefs.motion);
        if(key==="quality"){landKey="";resize()}
      };
      $("#preferences").append(l);
    }
    document.body.classList.toggle("calm",prefs.motion);
  }
  function forecast(plan){
    if(!plan.length)return "";
    const changes=new Map(plan.map(c=>[c.y*(N+1)+c.x,c.to]));
    const after=(x,y)=>changes.get(y*(N+1)+x)??at(x,y);
    const plots=houses.map(h=>({...h})),effects=[];
    for(const h of plots){
      if(!plan.some(e=>Math.abs(e.x-h.x)<=3&&Math.abs(e.y-h.y)<=3))continue;
      const raw=supportField(Math.floor(h.x),Math.floor(h.y),N,water,after).inside.length;
      const support=raw===25&&plots.some(o=>o!==h&&o.level&&settlementPlotsOverlap(h,o,4,o.level))?24:raw;
      const stage=settlementStageForSupport(support);
      if(stage.level===h.level)continue;
      const diff=stage.cap-h.cap;
      effects.push(HOUSE_NAMES[h.level]+" → "+stage.name+" "+(diff>0?"+":"")+diff+" room"+(diff>0?" · +influence":""));
      h.level=stage.level;
    }
    return effects.length?effects[0]+(effects.length>1?" · "+(effects.length-1)+" more":""):"";
  }
  function fieldOverlay(){
    if(lessonActive&&!power&&simElapsed<45&&!stats.terrain&&order==="settle"&&houses.some(h=>h.faction==="player"&&h.level===3)){
      const a=factionStarts.player,x=a.x+3,y=a.y+3,q=iso(x,y,at(x,y));
      ctx.save();ctx.strokeStyle="#ffda69";ctx.lineWidth=3;ctx.beginPath();ctx.arc(q.x,q.y,11,0,Math.PI*2);ctx.stroke();
      if(tool==="lower"&&hoverCorner?.x===x&&hoverCorner.y===y){ctx.restore();return}ctx.fillStyle="#161722ef";ctx.fillRect(q.x-80,q.y+15,160,22);ctx.textAlign="center";ctx.font="bold 11px system-ui";ctx.fillStyle="#ffdf8f";
      ctx.fillText("Lower · Castle +3 room",q.x,q.y+30);ctx.restore();
    }
    if(tool!=="inspect"||power||!houses.includes(inspected))return;
    const h=inspected,field=supportField(Math.floor(h.x),Math.floor(h.y),N,water,at);
    for(const plots of [field.inside,field.missing]){
      ctx.fillStyle=plots===field.inside?"#69ffd155":"#fabc4b80";
      for(const [x,y] of plots){
        ctx.beginPath();
        for(const [i,j] of [[x,y],[x+1,y],[x+1,y+1],[x,y+1]]){
          const q=iso(i,j,Math.max(water,at(i,j)));ctx.lineTo(q.x,q.y);
        }
        ctx.closePath();ctx.fill();
      }
    }
  }
  function remember(win){
    if(mode==="sandbox"||testModeLabel()||storageTestMode||flowTestMode||previewTestMode)return;
    try{
      recordResult(localStorage,{
        id:control.reignId,at:Date.now(),day:control.day,world:currentWorld,mode,win,
        level:difficulty,seconds:simElapsed,peak:stats.peak,towns:stats.founded,
        battle:stats.battle||0,souls:stats.souls??stats.peak
      });
    }catch{$("#outcome-copy").textContent+=" · Records unavailable"}
  }
  $("#hall-open").onclick=()=>{
    const root=$("#hall-body");
    try{renderRecords(root,localStorage,WORLDS,progress())}
    catch{root.textContent="Records are unavailable. Allow browser storage to keep your results."}
    $("#hall").showModal();$("#hall").scrollTop=0;
  };
  $("#hall-close").onclick=()=>$("#hall").close();
  function showRecord(win){
    const decision=control.seconds>=45?"Dominion · "+factionName(control.majority):order==="reckoning"?"Reckoning":"Conquest";
    $("#outcome-kicker").textContent="Chronicle of your reign · "+decision;
    $("#outcome-copy").textContent=(win?"Victory in ":"Defeat in ")+WORLDS[currentWorld].name+" · "+difficulty+" · Seed "+worldSeed;
    $("#figures").textContent=[
      "Peak population "+stats.peak+" · Largest "+factionName(stats.largest)+" ("+stats.size+")",
      stats.founded+" founded · "+conquests.player+" captured · "+stats.lost+" lost",
      stats.destroyed+" homes destroyed worldwide",
      stats.champions+" champions · "+stats.defeated+" foes defeated",
      stats.terrain+" joints shaped · "+stats.powers+" powers"
    ].join("\n");
    drawOverview();$("#final-map").getContext("2d").drawImage(overview,0,0,240,128);
    $("#rematch").disabled=$("#play-again").disabled;
    $("#play-again").textContent=mode==="campaign"&&win&&currentWorld<3?"Next world":"Play again";
    if(win&&mode==="campaign"&&!flowTestMode){
      const book=progress(),best=book[currentWorld]?.time??Infinity;
      if(simElapsed<best){
        book[currentWorld]={time:simElapsed,difficulty};
        $("#outcome-copy").textContent+=" · ★ Personal best";
        try{localStorage.setItem("meddleMedals",JSON.stringify(book))}catch{$("#outcome-copy").textContent+=" · Record unavailable"}
      }
    }
  }
  const slots={campaign:"meddleGameSave",skirmish:"meddleSkirmish",sandbox:"meddleSandbox",daily:"meddleDaily"};
  const readLocal=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
  const progress=()=>readLocal("meddleMedals")||{};
  let today;
  const savedMode=Object.keys(slots).map(id=>({id,time:Date.parse(readLocal(slots[id])?.savedAt)||0}))
    .sort((a,b)=>b.time-a.time)[0].id;
  let selection=params.has("map")?"skirmish":savedMode,chosenWorld=currentWorld,menuSeed=worldSeed,lockedOpponent=null;
  if(params.has("map")&&params.has("seed"))menuSeed=requestedSeed>>>0;
  const selectRadio=(key,value)=>{for(const e of $$('input[name="'+key+'"]'))if(e.value===String(value))e.checked=true};
  for(const [i,w] of WORLDS.entries())$("#landscape").add(new Option(w.name,i));
  $("#landscape").value=String(chosenWorld);
  $("#cpu-count").value="2";
  if(params.has("map")){
    const count=Number(params.get("cpus"));
    $("#cpu-count").value=String([1,2,3].includes(count)?count:2);
    selectRadio("map-size",params.get("map"));
    selectRadio("match-variant",params.get("rule"));
    if(Object.hasOwn(difficulties,params.get("level")))$("#difficulty").value=params.get("level");
    if(Object.hasOwn(RIVAL_PLANS,params.get("vs")))lockedOpponent=params.get("vs");
    if(params.get("cpus")==="0")selection="sandbox";
  }
  $("#cpu-count").dispatchEvent(new Event("change"));
  function switchSlot(mode){
    if(SAVE_KEY!==slots[mode]){externalSaveRemoved=false;replacementSaveFailed=false}
    SAVE_KEY=slots[mode];baseSaveStamp=null;invalidSaveRaw=null;saveIssue="";
    resumableSave=readGameSave();
  }
  function setup(){
    const dailyMode=selection==="daily",story=selection==="campaign",solo=selection==="sandbox";
    const world=dailyMode?today.world:story?chosenWorld:Number($("#landscape").value);
    const [size,count]=story?campaign[world]:dailyMode?[74,2]:[selectedMapSize(),solo?0:Number($("#cpu-count").value)];
    const rule=solo?"sandbox":story?"classic":dailyMode?today.rule:selectedMatchVariant();
    return {world,size,count,rule,level:solo||dailyMode?"standard":$("#difficulty").value,seed:dailyMode?today.seed:menuSeed};
  }
  function mapPreview(config){
    const {size,world,count,seed,rule}=config;
    const ids=rosterIds(count),rng=seededRandom(seed);
    const {grid,starts}=landscapeFor(size,world,ids,rng,rule);
    const c=$("#preview-map"),g=c.getContext("2d");
    paintChart(g,size,grid,WORLDS[world].water);
    for(const [id,p] of Object.entries(starts)){
      g.fillStyle=count===1&&id!=="player"?"#fff":colors[id];g.strokeStyle="#0f1821";
      g.beginPath();g.arc(p.x*c.width/size,p.y*c.height/size,7,0,Math.PI*2);g.fill();g.stroke();
    }
    for(const p of objectives(size,rule).sites)pin(g,p.x*c.width/size,p.y*c.height/size,"#ffd477");
  }
  function updateLaunch(){
    today=daily();const story=selection==="campaign",solo=selection==="sandbox",event=selection==="daily";
    const saved=resumableSave,book=progress();
    const unlocked=Math.max(Number(readLocal("meddleCampaignWorld"))||0,...[0,1,2].map(i=>book[i]?i+1:0),saved?.currentWorld||0,requestedWorld-1||0);
    if(story&&chosenWorld>unlocked)chosenWorld=0;
    for(const b of $$("[data-mode]"))b.setAttribute("aria-pressed",b.dataset.mode===selection);
    $("#journey").hidden=!story;$("#options").hidden=story||event;
    $("#challenge").hidden=solo||event;$("#victory").hidden=$("#players").hidden=solo;
    $("#journey").replaceChildren();
    if(story)for(const [i,w] of WORLDS.entries()){
      const b=document.createElement("button"),img=new Image(),small=document.createElement("small");
      img.src="assets/building-"+(i+1)+"-0"+(i===3?"-winter":"")+".png";img.alt="";
      b.disabled=i>unlocked;b.setAttribute("aria-pressed",i===chosenWorld);
      small.textContent=b.disabled?"Locked":book[i]?"★ "+clock(book[i].time):WORLD_NUMERALS[i];
      b.append(img,w.name,small);b.onclick=()=>{chosenWorld=i;updateLaunch()};$("#journey").append(b);
    }
    $("#continue-card").hidden=!saved&&!saveIssue;$("#launch-resume").disabled=!saved;$("#launch-resume").textContent=typeof saved?.control?.finished==="boolean"?"Results":"Continue";
    $("#resume-detail").textContent=saved?[modes[selection],WORLDS[saved.currentWorld].name,matchVariantRule(saved.matchVariant).name,(saved.rivals??1)===1?factionName(saved.duelOpponent||"rival"):(saved.rivals||0)+" CPUs",clock(saved.simElapsed),saved.difficulty||"standard"].join(" · "):saveIssue;
    const config=setup(),{size,count,rule,world,level}=config;
    const title=matchVariantRule(rule);
    $("#promise").textContent=[event?today.day+" UTC":title.name,size+"×"+size,(count+1)+"P"].join(" · ");
    const scale={34:"Close starts.",54:"Longer approaches.",74:"Room for flanking.",170:"Vast distances, faster marches."};
    $("#mission").textContent=(story?campaign[world][2]:event?WORLDS[world].name+" · "+title.name:scale[size])+" "+title.summary;
    $("#traits").textContent=solo?"Unlimited influence · Restore your people at any time.":(count===1?(lockedOpponent&&selection==="skirmish"?factionName(lockedOpponent):"Random rival")+" · ":"")+"Veyra raids early. Orun builds."+(count!==2?" Ilyra disrupts.":"")+" "+({relaxed:"Infrequent raids.",standard:"Steady pressure.",ruthless:"Coordinated assaults."})[level];
    $("#launch-new").textContent=event?"Play daily challenge":story?"Enter "+WORLDS[world].name:"Start "+modes[selection];
    mapPreview(config);
  }
  for(const b of $$("[data-mode]"))b.onclick=()=>{
    selection=b.dataset.mode;switchSlot(selection);
    if(selection==="sandbox"||selection==="skirmish"){
      $("#cpu-count").value=selection==="sandbox"?"1":"2";selectRadio("match-variant","mortal");
      $("#cpu-count").dispatchEvent(new Event("change"));
      selectRadio("map-size",selection==="sandbox"?34:74);lockedOpponent=null;
    }
    updateLaunch();
  };
  $("#options").onchange=()=>{lockedOpponent=null;updateLaunch()};
  $("#difficulty").onchange=updateLaunch;
  function openMenu(){
    if(sessionStarted&&!over&&!saveGame()&&saveIssue){showFocusCue(saveIssue);return}
    sessionStarted=false;paused=true;selection=mode;chosenWorld=mode==="campaign"?currentWorld:Math.min(3,Number(readLocal("meddleCampaignWorld"))||0);lockedOpponent=null;
    menuSeed=(Math.imul(worldSeed,1664525)+1013904223)>>>0;
    $("#difficulty").value=difficulty;$("#landscape").value=String(currentWorld);
    $("#cpu-count").value=String(rivals||1);$("#cpu-count").dispatchEvent(new Event("change"));
    selectRadio("map-size",N);selectRadio("match-variant",matchVariant);
    if($("#outcome").open)$("#outcome").close();
    switchSlot(selection);updateLaunch();$("#launch").showModal();setMusicScene("title");
  }
  function playConfig(config,replay=false){
    const {world,size,count,rule,level,seed}=config;
    currentWorld=world;N=size;rivals=count;matchVariant=rule;difficulty=level;worldSeed=seed;
    const forced=replay?firstRival().id:mode==="skirmish"?lockedOpponent:null;
    restart(forced);
    setMusicScene("gameplay");
  }
  function beginFresh(){
    if(!clearGameSave()){$("#confirm-new-copy").textContent=saveIssue;return}
    $("#confirm-new").close();$("#launch").close();mode=selection;
    playConfig(setup());saveGame();
    lessonActive=!currentWorld&&onboarding.showTutorial;
    $("#lesson").textContent=matchVariantRule(matchVariant).summary+(lessonActive?" Lower the gold joint to upgrade your Town to a Castle.":"");
    if(onboarding.showTutorial)showOnboarding();
  }
  function requestFreshStart(){
    unlockCombatSfx();
    if(!resumableSave&&!invalidSaveRaw){beginFresh();return}
    $("#confirm-new-title").textContent="Replace "+modes[selection]+" save?";
    $("#confirm-new-copy").textContent=invalidSaveRaw?"Unreadable data will be backed up first.":"This replaces only the "+modes[selection]+" world. Other modes and campaign medals are safe.";
    $("#confirm-new-rules").textContent=$("#promise").textContent+" · "+$("#mission").textContent;
    $("#confirm-new").showModal();
  }
  function cancelFreshStart(){$("#confirm-new").close()}
  $("#studio-info").onclick=()=>{
    $("#studio-continue").textContent="Back to Meddle";
    $("#studio-intro").showModal();
  };
  $("#home-menu").onclick=openMenu;
  $("#rematch").onclick=()=>continueAfterOutcome(true,true);
  function copyMap(button){
    const u=new URL(location.href);
    u.search=new URLSearchParams({seed:worldSeed,world:currentWorld+1,season,map:N,cpus:rivals,vs:rivals===1?firstRival().id:"",rule:matchVariant,level:difficulty});
    const fallback=()=>{const input=$("#map-link");button.after(input);input.hidden=false;input.value=u.href;input.select()};
    if(!navigator.clipboard)return fallback();
    navigator.clipboard.writeText(u.href).then(()=>{button.textContent="Copied · "+worldSeed},fallback);
  }
  for(const b of [$("#share"),$("#copy-map")])b.onclick=()=>copyMap(b);
  $("#launch-new").addEventListener("click",requestFreshStart);$("#launch-resume").addEventListener("click",()=>{if(!resumableSave)return;unlockCombatSfx();mode=selection;matchVariant=resumableSave.matchVariant||"classic";if(restoreGame(resumableSave)){const tideTimes=worldRule(currentWorld).tideTimes||[];worldTideWarningStage=Number.isFinite(resumableSave.worldTideWarningStage)?clamp(resumableSave.worldTideWarningStage,0,tideTimes.length):tideTimes.filter(time=>simElapsed>=time-12).length;eventHistory=restoreEventHistory(resumableSave.eventHistory,N);updateEventHistory();$("#launch").close();if(typeof control.finished==="boolean"){finish(control.finished);return}setMusicScene(order==="reckoning"?"reckoning":"gameplay");nextAutoSaveAt=performance.now()+5000;if(onboarding.showTutorial)showOnboarding(false,false);}});$("#cancel-new").addEventListener("click",cancelFreshStart);$("#confirm-new-game").addEventListener("click",beginFresh);$("#launch").addEventListener("cancel",e=>e.preventDefault());$("#confirm-new").addEventListener("cancel",e=>{e.preventDefault();cancelFreshStart();});
  function continueAfterOutcome(clearSavedWorld=true,replay=false){if(clearSavedWorld&&!clearGameSave()){const conflict=/newer|another tab/i.test(saveIssue);$("#outcome-save-warning").hidden=false;$("#outcome-save-warning").textContent=conflict?"A newer saved world exists in another tab. Reload to protect and continue from that world.":"The saved world could not be preserved for replacement. Check storage permissions or continue explicitly without saving.";$("#play-again").disabled=conflict;$("#outcome-reload").hidden=!conflict;$("#outcome-continue-unsaved").hidden=conflict;return false;}const advancing=mode==="campaign"&&wonLast&&!replay&&currentWorld<3,targetWorld=advancing?currentWorld+1:currentWorld;
    if(clearSavedWorld&&storageTestMode==="transitionFailure")failNextReplacementSave=true;
    const [size,count]=advancing?campaign[targetWorld]:[N,rivals];
    lockedOpponent=null;
    playConfig({world:targetWorld,size,count,rule:advancing?"classic":matchVariant,level:difficulty,seed:replay||mode==="daily"?worldSeed:(Math.imul(worldSeed,1664525)+1013904223)>>>0},replay);
    if(clearSavedWorld){if(saveGame()){if(advancing&&!frontierTestMode&&!longRealmTestMode)try{localStorage.setItem("meddleCampaignWorld",String(targetWorld));}catch{showSaveWarning("The new world is saved, but campaign progress could not be recorded.");}}else showSaveWarning("The replacement could not be saved. Your previous terminal world remains recoverable after reload; this new world is temporary and autosave is paused.");}return true;}
  $("#new-world").addEventListener("click",openMenu);
  $("#rival-label").onclick=()=>{if(rivals===1)$('[data-realm="'+firstRival().id+'"]').click()};
  $("#launch").addEventListener("click",()=>{if(musicEnabled&&!musicStarted&&$("#launch").open)playMusic()});$("#play-again").addEventListener("click",()=>continueAfterOutcome(true));$("#outcome-continue-unsaved").addEventListener("click",()=>continueAfterOutcome(false));$("#outcome-reload").addEventListener("click",()=>location.reload());
  window.addEventListener("resize",resize);window.addEventListener("beforeunload",saveGame);window.addEventListener("storage",event=>{if(match||event.key!==SAVE_KEY||!sessionStarted)return;if(!event.newValue){externalSaveRemoved=true;paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();showSaveWarning("The save slot was removed in another tab. Reload before continuing; this tab will not recreate it.");showOutcomeConflict("The saved world was removed in another tab. Reload to return safely; this tab will not recreate it.");return;}try{const incoming=JSON.parse(event.newValue);if(validSnapshot(incoming)&&incoming.sessionId!==saveSessionId&&saveIdentity(incoming)!==baseSaveStamp){paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();showSaveWarning("This world changed in another tab. Reload to resume the newer save; this tab will not overwrite it.");showOutcomeConflict();}}catch{}});document.addEventListener("visibilitychange",()=>{if(document.hidden){if($("#invoke").open)closeAction(false);resetGesture();stopSfx();audioCtx?.suspend().catch(()=>{});musicRequest+=1;musicStarted=false;musicPlayer.pause();if(!over){if(!paused)backgroundPause=true;saveGame();paused=true;$("#pause").textContent="Resume";updateWorldState();}}else if(guest()&&backgroundPause&&!over)togglePause();else if(musicEnabled&&!paused)playMusic();});
  preferences();generateWorld();resize();$("#sound").textContent=soundEnabled?"Sound on":"Sound off";$("#sound").setAttribute("aria-pressed",String(soundEnabled));$("#volume").value=String(Math.round(soundVolume*100));syncMusicControls();showSaveWarning(saveIssue);const testMode=settlementTestMode||reckoningTestMode||combatTestMode||artTestMode||landmarkTestMode||terrainFixtureMode;if(testMode){sessionStarted=true;loadMusic("gameplay");}else{paused=true;$("#pause").textContent="Resume";updateWorldState();updateUI();switchSlot(selection);updateLaunch();
    const actionName=roomIntent();
    if(actionName==="host"||actionName==="join"){
      $("#studio-continue").textContent=actionName==="host"?"Start Room":"Join Room";
      $("#studio-note").textContent="Meddle · Private Dominion · 2–4 players";
    }
    if(actionName==="join"&&location.hash.startsWith("#invite=")||actionName&&location.hash==="#resume"){
      // A direct invitation requests approval immediately. Unlock audio on
      // the first lobby interaction, since there was no splash-screen tap.
      $("#room-dialog").addEventListener("click",()=>{unlockCombatSfx();playMusic()},{once:true});
      enterRoom(actionName);
    }else{
      loadMusic("title");
      $("#studio-intro").showModal();
      $("#studio-continue").focus();
    }
  }if(landmarkTestMode)sessionStarted=false;if(previewTestMode){sessionStarted=true;paused=previewTestState==="paused";mana=previewTestState==="insufficient"?120:999;$("#pause").textContent=paused?"Resume":"Pause";pointerView={x:view.w*.48,y:view.h*.48,inside:true};if(previewTestMode==="terrain"){power=null;setTool("raise");hoverCorner=previewTestState==="outside"?{x:24,y:24}:{x:10,y:16};const p=iso(hoverCorner.x,hoverCorner.y,at(hoverCorner.x,hoverCorner.y));pointerView={x:p.x,y:p.y,inside:true};}else{setTool("inspect");selectPower(previewTestMode);}updateUI();updateWorldState();}lastTime=performance.now();requestAnimationFrame(frame);
})();
