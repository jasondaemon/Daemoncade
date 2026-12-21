import {contract,completeContract,recordKey,sampleTrial,loadGhost,saveTrial} from './records.js?v=50';
import {gearbox} from './dynamics.js?v=51';
import { Run, safeSpeed, curveAt, clamp } from "./rules.js?v=51";
import { resultPresentation } from './results.js?v=39';
import { RoadScene } from "./view.js?v=54";
import { FrameDiagnostics } from './performance.js?v=39';
import { captureMotion, interpolateMotion } from './render-motion.js?v=39';
import { Sound } from "./sound.js?v=50";
import {TouchDrive} from './touch-drive.js?v=41';
const touchDrive=new TouchDrive();
import {SecretCode} from './secret-code.js?v=39';
const secretCode=new SecretCode();
import { CAREER_KEY, CIRCUITS, restoreCareers, profile, series, tunedCar, settle, configureCareerRivals } from './career.js?v=50';
import { renderCareerGarage, animateGarage } from './career-ui.js?v=50';
import { careerTrack } from './career-tracks.js?v=39';

const $ = (id) => document.getElementById(id),
  KEY = "racecar_career_preferences_v1";
import {isRoomOrigin} from '../../arcade/rooms/environment.mjs?v=multiplayer-1';
const action=new URLSearchParams(location.search).get('room');
const online=['host','join'].includes(action);
let room,careers;
try { careers=restoreCareers(JSON.parse(localStorage.getItem(CAREER_KEY)||'{}')); }
catch { careers=restoreCareers(); }
let storage;
try{storage=localStorage}catch{}
let previousMotion = null;
let renderedRun=null,renderedScreen=null;
const profiling=new URLSearchParams(location.search).has('profile');
let diagnostics=new FrameDiagnostics(),diagnosticUpdate=0;
let stored = {};
try {
  const raw = localStorage.getItem(KEY);
  stored = JSON.parse(raw || "{}") || {};
} catch {}
const progress = {guidance:!!stored.guidance,weather:['rain','day','sunset','night'].includes(stored.weather)?stored.weather:'auto',lens:[1,2].includes(stored.lens)?stored.lens:0,assist:stored.assist!==false,mode:'race',difficulty:careers.active,sound:stored.sound!==false,reduced:typeof stored.reduced==='boolean'?stored.reduced:null},
  sound = new Sound(progress.sound),
  keys = new Set(),
  touch = {};
let run = new Run(),
  view,
  screen = "loading",
  last = performance.now(),
  accumulator = 0,
  drag = null,
  outcome = null,
  loadFailed = false;
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
    if(!online)localStorage.setItem(CAREER_KEY,JSON.stringify(careers));
    $('save-status').textContent='Saved on this device.';
  } catch { $('save-status').textContent='Storage is unavailable. Back up your careers before closing this page.'; }
};
const reduced =
  progress.reduced ?? matchMedia("(prefers-reduced-motion: reduce)").matches;
$("reduced").checked = reduced;
$('assist').checked=progress.assist;
$('assist').onchange=()=>{progress.assist=$('assist').checked;if(screen==='paused')run.assist=progress.assist;save()};
$('online').hidden=!isRoomOrigin(location.origin)||window!==top;
$('guidance').checked=progress.guidance;
$('guidance').onchange=()=>{progress.guidance=$('guidance').checked;if(screen==='paused')run.guidance=progress.guidance;save()};
function changeView(){
 if(screen!=='playing')return;
 progress.lens=(progress.lens+1)%3;
 view.cameraReady=false;save();$('host').focus({preventScroll:true});
}
$('camera').onclick=changeView;
function clearInput() {
  touchDrive.reset();
  $('steering-stick').hidden=true;
  keys.clear();
  for (const name of Object.keys(touch)) touch[name] = false;
  drag = null;
  document
    .querySelectorAll(".touch button")
    .forEach((b) => b.classList.remove("down"));
}
function overlay(title, subtitle = "") {
  view?.stopPodium();
  document.querySelector('.menu-card').classList.toggle('is-paused',screen==='paused');
  document.querySelector('.eyebrow').textContent=screen==='splash'?'Daemoncade   /   Racing':screen==='paused'?run.route.name:'Racecar';
  $('splits').hidden=true;
  $('overlay').scrollTop=0;
  $('splash').hidden=true;
  $('title-screen').hidden=true;
  document.querySelector('.menu-card').classList.remove('is-splash');
  document.querySelector('.menu-card').classList.remove('is-career');
  document.querySelector('.menu-card').classList.remove('is-results');
  $("overlay").hidden = false;
  $("title").textContent = title;
  $("subtitle").textContent = subtitle;
  $("subtitle").hidden = !subtitle;
  $("options").hidden = true;
  $("stage").hidden = true;
  $("result").hidden = true;
  $("menu").hidden = false;
  $("settings").open = false;
  $('career-tabs').hidden=true;
}
function menuPanel(panel) {
  $('options').scrollTop=0;
  document.querySelector('.menu-card').dataset.panel=panel;
  $('show-map').setAttribute('aria-pressed',String(panel==='map'));
  $('show-garage').setAttribute('aria-pressed',String(panel==='garage'));
  $('show-upgrades').setAttribute('aria-pressed',String(panel==='upgrades'));
}
$('show-map').onclick=()=>menuPanel('map');
$('show-garage').onclick=()=>{menuPanel('garage');$('garage').open=true;renderGarage();};
$('show-upgrades').onclick=()=>{menuPanel('upgrades');$('garage').open=true;renderGarage();};
function renderGarage() {
  renderCareerGarage(profile(careers),view,()=>{save();menu();});
}
$("garage").ontoggle=()=>{if($("garage").open&&screen==='menu')renderGarage();};
function splash() {
  secretCode.reset();
  sound.pauseMusic();
  screen='splash';sound.stop();clearInput();
  run=new Run({mode:'race',stage:0,difficulty:careers.active});
  overlay('RACECAR');
  document.querySelector('.menu-card').classList.add('is-splash');
  $('splash').hidden=false;$('menu').hidden=true;
  document.querySelectorAll('[data-difficulty]').forEach(b=>{
    const difficulty=b.dataset.difficulty,p=careers.profiles[difficulty];
    b.replaceChildren();
    const name=document.createElement('strong');name.textContent=difficulty.toUpperCase();
    const status=document.createElement('span');status.textContent=p?`${CIRCUITS[p.circuit].name} · $${p.wallet.toLocaleString()}`:'New career';
    const detail=document.createElement('small');detail.textContent=p?`${p.races} races · ${p.owned.length} cars · ${p.admitted.length} / ${CIRCUITS.length} circuits`:({easy:'Relaxed competition',normal:'Balanced competition',hard:'Demanding competition'})[difficulty];
    b.append(name,status,detail);b.setAttribute('aria-pressed',String(difficulty===careers.active));
  });
  $('start').disabled=false;$('start').textContent='START';
  updateHUD();
}
$('title-screen').onclick=splash;
function menu() {
  sound.track('lobby');
  const p=profile(careers), circuit=CIRCUITS[p.circuit], round=series(p).round;
  progress.mode='race';progress.difficulty=p.difficulty;
  screen = "menu";
  sound.stop();
  clearInput();
  outcome = null;
  const stage = round;
  run = new Run({
    mode: progress.mode,
    stage,
    difficulty: progress.difficulty,
  });
  overlay("RACECAR");
  document.querySelector('.menu-card').classList.add('is-career');
  $('title-screen').hidden=false;
  $("options").hidden = false;
  $('career-tabs').hidden=false;
  configureCareer(run);
  renderGarage();
  $("stage").hidden = false;
  $("menu").hidden = true;
  $("start").disabled = false;
  document
    .querySelectorAll("[data-difficulty]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.difficulty === progress.difficulty),
      ),
    );
  updateHUD();
  $('stage-label').textContent=`${p.difficulty.toUpperCase()} CAREER · RACE ${round+1} / 4`;
  $('stage-name').textContent=circuit.tracks[round];
  $('mode-note').textContent=`${circuit.name} · $${p.wallet.toLocaleString()} · Championship points ${series(p).points[0]}`;
  $('start').textContent='RACE';
}
function configureCareer(target) {
  const p=profile(careers), c=CIRCUITS[p.circuit];
  target.assist=progress.assist;target.car=tunedCar(p);
  target.route=careerTrack(p.circuit,series(p).round);
  // Aim for roughly 2–3 minutes using actual corner speeds, not engine speed.
  let lapSeconds=0;
  for(let s=0;s<target.route.length;s+=20)lapSeconds+=Math.min(20,target.route.length-s)/Math.max(12,Math.min(48+p.circuit*6,safeSpeed(target.route,s)*.8));
  target.route.laps=Math.max(1,Math.min(3,Math.round(150/lapSeconds)));
  target.goal=target.route.length*target.route.laps;
  configureCareerRivals(target,p);
  target.championship={name:c.name};
  delete target.eventIndex;
  target.careerId=crypto.randomUUID();
  target.cashCollected=0;
}
function showLab(){
 const p=profile(careers),c=tunedCar(p),key=recordKey(p);
 $('lab-title').textContent=c.name+' / Setup';
 $('contract').textContent=(p.contracts.includes(c.id)?'✓ Completed · ':'')+contract(c).label;
 $('tuning').value=p.tuning[p.car]||0;$('number').value=p.number[p.car]||0;
 $('livery').value=p.livery[p.car]||0;
 $('livery').options[1].disabled=!p.races;
 $('livery').options[2].disabled=!p.contracts.length;
 $('livery').options[3].disabled=!p.podiums.length;
 $('pilot').checked=progress.guidance;$('lens').value=progress.lens;$('weather').value=progress.weather;
 $('tuning').onchange=()=>{
 const car=tunedCar({...p,tuning:{[p.car]:Number($('tuning').value)}});
 $('tune-note').textContent=Math.round(237.6*car.speed)+' km/h · 0–100 in '+(100/86.4/car.accel).toFixed(2)+'s. Number 0 removes decals. Unlock stripes by racing, Sunset with a works challenge and Champion with a podium.';
 };
 $('tuning').onchange();
 $('best').textContent=run.route.name+' · '+(p.bests[key]?'Personal best '+time(p.bests[key]):'Set a one-lap best to create a ghost.')+' Clear weather. No cash or career points.';
 const previous={record:key,goal:run.route.length};
 if(p.bests[key])loadGhost(p,previous,storage);
 $('trial').textContent=c.id==='ufo'?'Visitor · Unranked':previous.replay?'Race my ghost':p.bests[key]?'Beat my best':'Set a time';
 $('cups').replaceChildren(...CIRCUITS.map((region,i)=>{
 const li=document.createElement('li');li.textContent=region.name+' · '+(['','Gold','Silver','Bronze'][p.trophies[i]]||(p.podiums.includes(i)?'Podium':'No podium'));return li;
 }));
 $('trophy-title').textContent=p.podiums.length===5?'Career complete · '+p.owned.length+' / 25 cars':'Trophies · '+p.podiums.length+' / 5';
 $('lab').showModal();
}
$('workshop').onclick=showLab;
function applyLab(){
 const p=profile(careers);
 p.tuning[p.car]=Number($('tuning').value);
 p.livery[p.car]=Number($('livery').value);
 p.number[p.car]=clamp(Math.floor(Number($('number').value)||0),0,99);
 progress.weather=$('weather').value;progress.lens=Number($('lens').value);progress.guidance=$('pilot').checked;
 $('guidance').checked=progress.guidance;$('lab').close();save();renderGarage();
}
$('apply-lab').onclick=applyLab;
$('trial').onclick=()=>{applyLab();start({trial:true})};
document.addEventListener('testcar',e=>{if(screen==='menu')start({test:e.detail})});
function start(options={}) {
  if(screen==='splash') {menuPanel('garage');$('garage').open=true;menu();save();return;}
  if (screen === "error" || screen === 'stale') {
    location.reload();
    return;
  }
  if (screen === "paused") {
    resume();
    return;
  }
  if(screen==='results' && outcome?.qualified) {
    menu();menuPanel('garage');$("garage").open=true;renderGarage();
    $("garage").scrollIntoView({block:'nearest'});
    return;
  }
  if (!view || screen === "loading") return;
  const stage = series(profile(careers)).round;
  run = new Run({
    mode: progress.mode,
    stage,
    difficulty: progress.difficulty,
  });
  screen = "playing";
  view.clearPreviews();
  diagnostics=new FrameDiagnostics();diagnosticUpdate=0;
  configureCareer(run);
  run.guidance=progress.guidance;
  run.weather=progress.weather==='auto'?(['day','sunset','day','rain','night'][profile(careers).circuit]):progress.weather;
  if(options.test||options.trial){
    const p=profile(careers);
    delete run.careerId;run.practice=true;run.trial=!!options.trial;
    run.car=tunedCar(p,options.test||p.car);run.rivals=[];run.goal=run.route.length;run.route.laps=1;
    run.championship={name:options.test?'Test · '+run.car.name:'Time trial'};
    if(run.trial){run.weather='day';run.record=recordKey(p);run.trace=[];if(p.car!=='ufo')loadGhost(p,run,storage)}
  }
  outcome = null;
  clearInput();
  save();
  accumulator = 0;
  last = performance.now();
  $("overlay").hidden = true;
  $("notice").textContent = "";
  $("host").focus({ preventScroll: true });
  sound.unlock();
  sound.raceMusic(profile(careers).circuit);
}
function pause() {
  if (screen !== "playing") return;
  if(room){clearInput();room.pause();return}
  screen = "paused";
  run.paused = true;
  clearInput();
  sound.stop();
  sound.pauseMusic();
  overlay("PAUSED");
  const splits=$('splits');
  splits.hidden=false;
  splits.replaceChildren();
  for(const [label,value] of [['Position',run.position+' / '+(run.rivals.length+1)],['Lap',run.lap+' / '+run.route.laps],['Time',time(run.time)]]){
    const cell=document.createElement('div'),stat=document.createElement('strong');
    stat.textContent=value;cell.append(label,stat);splits.append(cell);
  }
  $("start").textContent = "RESUME";
  $("menu").textContent = "EXIT RACE";
  $("start").focus({ preventScroll: true });
}
function resume() {
  sound.resumeMusic();
  screen = "playing";
  run.paused = false;
  clearInput();
  last = performance.now();
  accumulator = 0;
  $("overlay").hidden = true;
  $("host").focus({ preventScroll: true });
  sound.unlock();
}
const time = (value) => {
  if (!Number.isFinite(value)) return "—";
  const m = Math.floor(value / 60),
    s = (value % 60).toFixed(2).padStart(5, "0");
  return m + ":" + s;
};
function finish() {
  screen = "results";
  sound.stop();
  clearInput();
  if(run.practice){
    const best=saveTrial(profile(careers),run,storage);
    if(best)save();
    outcome={qualified:true};
    overlay(best?'PERSONAL BEST':run.trial?'TIME TRIAL':'TEST DRIVE',run.car.name+' · '+(run.player.finish==null?'Time expired':time(run.player.finish))+(run.noReplay?' · Ghost storage unavailable':'')+' · Career standings unchanged');
    sound.track(best?'win':'lobby',!best);$('start').textContent='RETURN TO GARAGE';$('menu').hidden=true;updateHUD();return;
  }
  const wonContract=completeContract(profile(careers),run);
  const championshipPoints=series(profile(careers)).points;
  const reward=settle(profile(careers),run);
  outcome = {qualified:run.phase==='finished',stars:Math.max(0,4-run.position),unlocked:[]};
  save();
  try {
    if(!profile(careers).ufoDiscount&&run.car?.id!=='ufo')window.GameScores?.record({
      game: "racecar",
      mode: run.mode,
      difficulty: run.difficulty,
      metric: "score",
      value: Math.floor(run.score),
      meta: {
        stage: run.stage + 1,
        completed: run.phase === "finished",
        position: run.mode === "race" ? run.position : undefined,
      },
    });
  } catch {}
  const presentation=resultPresentation(run,outcome);
  if(reward?.championshipPlace) {
    presentation.title=reward.championshipPlace===1?'CHAMPIONSHIP WINNER!':reward.championshipPlace<=3?'CHAMPIONSHIP PODIUM':'CHAMPIONSHIP COMPLETE';
    presentation.subtitle=reward.championshipPlace<=3?'Podium earned. Replay for cash or purchase the next circuit.':'Series complete. Return to the garage and try again.';
  } else if(run.phase==='finished') {
    presentation.subtitle='Earnings saved. Your next race is ready in the garage.';
    if(run.position>1)presentation.title='RACE COMPLETE';
  }
  if(reward?.championshipPlace&&profile(careers).podiums.length===5){
    presentation.title='CAREER COMPLETE';
    presentation.subtitle='All five podiums earned · '+profile(careers).owned.length+' of 25 cars collected · View trophies in Race lab.';
  }
  overlay(presentation.title,presentation.subtitle);
  document.querySelector('.menu-card').classList.add('is-results');
  sound.track(outcome.qualified&&(reward?.championshipPlace||run.position)<=3?'win':'lose',false);
  $("result").hidden = false;
  $("result").replaceChildren();
  if(outcome.qualified) {
    const standings=reward?.championshipPlace?[run.player,...run.rivals].map((actor,index)=>({actor,index})).sort((a,b)=>championshipPoints[b.index]-championshipPoints[a.index]||a.index-b.index).map(item=>item.actor):run.standings();
    const canvas=document.createElement('canvas');canvas.width=1100;canvas.height=510;canvas.className='podium-scene';
    canvas.setAttribute('aria-label',(reward?.championshipPlace?'Championship':'Race')+' podium: '+standings.slice(0,3).map((r,i)=>`${i+1}. ${r.name}`).join(', '));
    view.podium(canvas,standings.slice(0,3).map(r=>({...(r.id==='you'?run.car:{}),carId:r.id==='you'?run.car.id:r.carId,paint:r.id==='you'?profile(careers).paint[run.car.id]:undefined})));
    const names=document.createElement('div');names.className='podium-names';
    for(const place of [2,1,3]){const label=document.createElement('span');label.textContent=`${place} · ${standings[place-1]?.name||'—'}`;names.append(label);}
    $('result').append(canvas,names);
    if(!reward?.championshipPlace) $('title').textContent=run.position===1?'VICTORY!':run.position<=3?'PODIUM FINISH!':'RACE COMPLETE';
    $('subtitle').textContent=reward?.championshipPlace?`${CIRCUITS[profile(careers).circuit].name} championship · Overall #${reward.championshipPlace} · Race #${run.position}`:run.position===1?'First across the line. Congratulations!':`You finished #${run.position}. Your earnings are saved.`;
  }
  if(presentation.title==='CAREER COMPLETE')$('subtitle').textContent=presentation.subtitle;
  if(wonContract)$('subtitle').textContent+=profile(careers).contracts.length===1?' · Works challenge complete. Sunset livery unlocked.':' · Works challenge complete.';
  const highlights=document.createElement('div');highlights.className='result-highlights';
  for(const [label,value] of [['EARNED',`$${(reward?.total||0).toLocaleString()}`],['WALLET',`$${profile(careers).wallet.toLocaleString()}`],['BEST LAP',run.lapTimes.length?time(Math.min(...run.lapTimes)):'—']]) {
    const cell=document.createElement('div'),name=document.createElement('span'),amount=document.createElement('strong');name.textContent=label;amount.textContent=value;cell.append(name,amount);highlights.append(cell);
  }
  const breakdown=document.createElement('details');breakdown.className='result-breakdown';
  const summary=document.createElement('summary');summary.textContent='Race results & payout breakdown';breakdown.append(summary);$('result').append(highlights,breakdown);
  const rows =
    run.mode === "race" && run.phase === "finished"
      ? run.standings().map((r, i) => [`${i + 1}. ${r.name}`, r.finish===null?'Behind':time(r.finish)])
      : [
          ["SCORE", Math.floor(run.score).toLocaleString()],
          ["DISTANCE", Math.floor(run.player.z) + " m"],
          ["CLEAN PASSES", run.nearMisses],
          ["CONDITION", run.health + "%"],
        ];
  if (outcome.qualified)
    rows.push([
      "STARS",
      "★".repeat(outcome.stars) + "☆".repeat(3 - outcome.stars),
    ]);
  if (run.mode === "race" && run.lapTimes.length)
    rows.push(["BEST LAP", time(Math.min(...run.lapTimes))]);
  if(reward) {
    rows.push(['RACE PAYOUT','$'+reward.placement],['CLEAN RACE','$'+reward.clean],['TRACK CASH','$'+reward.pickups]);
    if(reward.championshipPlace) rows.push(['CHAMPIONSHIP',`#${reward.championshipPlace}`],['SERIES PRIZE','$'+reward.championship]);
    rows.push(['EARNED','$'+reward.total],['WALLET','$'+profile(careers).wallet.toLocaleString()]);
  }
  for (const [label, value] of rows) {
    const row = document.createElement("div"),
      name = document.createElement("span"),
      number = document.createElement("strong");
    name.textContent = label;
    number.textContent = value;
    row.append(name, number);
    breakdown.append(row);
  }
  $("start").textContent = presentation.primary;
  $("menu").textContent = "GARAGE & EVENTS";
  if(outcome.qualified){$('menu').hidden=true;$('start').textContent='CONTINUE TO GARAGE';}
  $("start").focus({ preventScroll: true });
}
function updateHUD() {
  const racing = run.mode === "race";
  $("route").textContent = run.championship ? `${run.championship.name} · ${run.route.name}` : run.route.name;
  const box=gearbox(run.player.speed,66*(run.car?.speed||1));
  $('gear').textContent=run.car?.hover?'HOVER':('G'+box.gear+' · '+Math.round(box.rpm/100)*100+' RPM');
  $("speed").textContent = Math.round(run.player.speed * 3.6);
  $("speed-unit").textContent = "KM/H";
  $("main-label").textContent = racing
    ? "POSITION"
    : run.shield
      ? "SHIELDED"
      : "CONDITION";
  $("main-value").textContent = racing
    ? run.position + " / " + (1+run.rivals.length)
    : run.health + "%";
  $("sub-label").textContent = racing ? "LAP" : "FUEL";
  $("sub-value").textContent = racing
    ? Math.min(run.lap, run.route.laps) + " / " + run.route.laps
    : Math.ceil(run.fuel) + "%";
  $("score").textContent = racing
    ? time(run.player.finish ?? run.time)
    : Math.floor(run.score).toLocaleString();
  $("score-label").textContent = racing ? "TIME" : "SCORE";
  $("route-progress").value = (run.player.z / run.goal) * 100;
  $("boost").value = run.car?.boost===0?0:run.boost;
  $('boost-title').textContent=run.car?.unlimitedNitro?'NITROUS · ∞':run.car?.boost===0?'NITROUS · LOCKED':run.charge>=3?'DRIFT +'+Math.floor(run.charge):matchMedia('(pointer:coarse)').matches?'NITROUS':'NITROUS · SPACE' ;
  document.querySelector('[data-drive="boost"]').disabled=run.car?.boost===0;
  $("draft").hidden = run.draft < 15;
  $("throttle").hidden = !racing;
  $("countdown").textContent =
    screen === "playing" && run.phase === "countdown"
      ? Math.ceil(run.countdown)
      : screen === "playing" && run.phase === "finishing"
        ? "FINISHED"
        : "";
  const advisory=safeSpeed(run.route,run.player.z)*Math.sqrt(run.rules.grip*(run.car?.grip||1)*(run.weather==='rain'?.85:1));
  const warn=screen==='playing'&&advisory<Math.min(66*(run.car?.speed||1)+5,75)&&!run.car?.perfectGrip;
  if(warn){
    const bend=[0,15,35,65].map(d=>curveAt(run.route,run.player.z+d)).reduce((a,b)=>Math.abs(a)>Math.abs(b)?a:b);
    $('corner').textContent=(bend<0?'◀ ':'▶ ')+Math.round(advisory*3.6)+' KM/H';
    $('corner').classList.toggle('hot',run.player.speed>advisory);
  }else $('corner').textContent='';
  if(!room&&screen==='playing'){
    const best=run.lapTimes.length?time(Math.min(...run.lapTimes)):'';
    $('race-gap').textContent=best?'BEST LAP  '+best:'';
  }
  const cash=$('track-cash');
  cash.hidden=!run.careerId;
  if(!cash.hidden){
    const total='TRACK $'+run.cashCollected;
    if(cash.textContent!==total)cash.textContent=total;
  }
  document.body.classList.toggle("in-game", screen === "playing");
  $("pause").disabled = screen !== "playing";
}
function frame(now) {
  if (!view||document.hidden) return;
  drawSteeringStick(now);
  const frameStart=performance.now(), interval=now-last;
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  if (screen === "playing") {
    accumulator += dt;
    while (accumulator + 1e-9 >= 1 / 60 && screen === "playing") {
      previousMotion = captureMotion(run);
      const gesture=touchDrive.read(now);
      const controls={
        steer: gesture.enabled?gesture.steer:drag?.target ?? ((keys.has("arrowright") || keys.has("d") || touch.right ? 1 : 0) -
          (keys.has("arrowleft") || keys.has("a") || touch.left ? 1 : 0)),
        throttle: gesture.throttle || keys.has("arrowup") || keys.has("w") || touch.throttle,
        brake: gesture.brake || keys.has("arrowdown") || keys.has("s") || touch.brake,
        boost: gesture.boost || keys.has(" ") || touch.boost,
        drift: gesture.drift || keys.has("shift") || touch.drift,
      };
      if(room)room.step(controls,now);else run.update(1/60,controls);
      if(run.trial)sampleTrial(run);
      if(run.careerId)run.peak=Math.max(run.peak||0,run.player.speed*3.6);
      accumulator -= 1 / 60;
      for (const event of run.drain()) {
        sound.effect(event.type,event);
        if(event.type==='hit'&&event.kind==='rail'&&!view.reduced&&matchMedia('(pointer:coarse)').matches)navigator.vibrate?.(Math.round(12+event.power*40));
        const message = {
          'drift-bank':'DRIFT · NITRO +',
          hit: "CONTACT",
          "shield-hit": "SHIELD USED",
          shield: "SHIELD READY",
          card: "CARD +250",
          cash: "Track cash $"+run.cashCollected,
          near: "CLEAN PASS",
          fuel: "FUEL +25",
          overtake: "OVERTAKE",
          lap: "LAP COMPLETE",
        }[event.type];
        // Routine events stay audible and accessible without obscuring the track.
        if (message) $("notice").textContent = message;
        if (!room&&event.type === "end") finish();
      }
    }
  }
  sound.drive(
    run.player.speed,
    screen === "playing" && run.phase === "playing",run,
  );
  sound.drift(run.player.speed,!run.car?.hover&&run.player.slipping?Math.max(.25,Math.abs(run.player.steering||0))*(run.player.drifting?1:.5):0,screen==='playing'&&run.phase==='playing');
  if(screen==='playing')view.adapt(interval);
  const displayRun = screen === 'playing'
    ? interpolateMotion(run, previousMotion, accumulator * 60) : run;
  const redraw=screen==='playing'||renderedRun!==run||renderedScreen!==screen||view.needsRender;
  view.lens=progress.lens;
  if(redraw) {view.draw(room?room.display(displayRun):displayRun,dt,screen==='playing');renderedRun=run;renderedScreen=screen;view.needsRender=false;}
  if(screen==='menu'&&document.querySelector('.menu-card').dataset.panel!=='map')animateGarage(view,now,dt);
  if(screen==='results')view.animatePodium(now,dt);
  if(profiling && screen==='playing' && run.phase==='playing' && run.time>2) {
    diagnostics.add(interval,performance.now()-frameStart);
    if(now-diagnosticUpdate>1000) {
      const d=diagnostics.summary(),info=view.renderer.info.render;
      $("performance").hidden=false;
      $("performance").textContent=`Frames ${d.frames} · p50 ${d.p50.toFixed(1)} / p95 ${d.p95.toFixed(1)} / p99 ${d.p99.toFixed(1)} ms · CPU p95 ${d.work95.toFixed(1)} ms · >50ms ${d.longFrames} · worst ${d.worst.toFixed(1)} ms · draws ${info.calls} · triangles ${info.triangles}`;
      diagnosticUpdate=now;
    }
  }
  if(redraw)updateHUD();
}
function fail(message) {
  loadFailed = true;
  screen = "error";
  sound.stop();
  overlay("UNABLE TO LOAD", message);
  $("start").textContent = "RETRY";
  $("start").disabled = false;
  $("menu").hidden = true;
}
const host = $("host");
try {
  new RoadScene(host, {
    frame,
    progress: (p) =>
      ($("start").textContent = "LOADING " + Math.round(p * 100) + "%"),
    error: fail,
    ready: (v) => {
      view = v;
      view.reduced = reduced;
      if(loadFailed)return;
      if(!online){splash();return}
      $('overlay').hidden=true;
      import('./rooms.js?v=52').then(({connect})=>{
        room=connect(action,{time,resetCamera:()=>view.cameraReady=false,unlock:()=>sound.unlock(),
          preview(id,paint){view.previewCar($('grid-preview'),id,paint,false,.24)},
          play(r){
            view.clearPreviews();
            if(screen==='playing'&&run===r)return;
            run=r;screen='playing';previousMotion=null;accumulator=0;last=performance.now();
            $('notice').textContent='';clearInput();host.focus({preventScroll:true});
            sound.raceMusic(CIRCUITS.findIndex(c=>c.id===r.route.theme));
          },
          stop(){screen='room';clearInput();sound.stop();sound.pauseMusic();updateHUD()}
        });
      }).catch(()=>fail('Unable to load private racing.'));
    },
  });
} catch {
  fail("Graphics could not start. Reload to retry.");
}
$("start").onclick = start;
$("menu").onclick = ()=>{const fromResults=screen==='results';menu();if(fromResults){$("garage").open=true;renderGarage();}};
$("pause").onclick = pause;
document.querySelectorAll("[data-difficulty]").forEach(
  (b) =>
    (b.onclick = () => {
      if(screen!=='splash')return;
      careers.active=b.dataset.difficulty;
      save();
      splash();
    }),
);
function soundLabel() {
  $("sound").textContent = sound.enabled ? "♪" : "♪̸";
  $("sound").setAttribute(
    "aria-label",
    sound.enabled ? "Mute sound" : "Enable sound",
  );
}
$("sound").onclick = () => {
  sound.enabled = !sound.enabled;
  progress.sound = sound.enabled;
  sound.unlock();
  if(sound.enabled)sound.resumeMusic();else sound.pauseMusic();
  save();
  soundLabel();
};
soundLabel();
$("reduced").onchange = () => {
  progress.reduced = $("reduced").checked;
  if (view) view.reduced = progress.reduced;
  save();
};
$('export-career').onclick=()=>{
  const blob=new Blob([JSON.stringify({format:'racecar-careers',version:1,...careers},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='racecar-careers.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('import-career').onchange=async event=>{
  const file=event.target.files[0];if(!file)return;
  try {
    if(file.size>250000)throw new Error('Backup is too large.');
    const data=JSON.parse(await file.text());
    if(data.format!=='racecar-careers'||data.version!==1||!data.profiles||typeof data.profiles!=='object'||Array.isArray(data.profiles))throw new Error('Choose a Racecar career backup.');
    if(!confirm('Replace the careers on this device with this backup? Export your current careers first if you want to keep them.'))return;
    careers=restoreCareers(data);save();splash();
  } catch(error) { $('save-status').textContent=error.message; }
  finally {event.target.value='';}
};
addEventListener('storage',event=>{
  if(online||event.key!==CAREER_KEY||!event.newValue)return;
  if(screen==='playing'||screen==='paused') {
    clearInput();sound.stop();screen='stale';run.paused=true;
    overlay('CAREER UPDATED','Another tab saved your career. Reload before racing so its progress is not overwritten.');
    $('start').textContent='RELOAD';$('menu').hidden=true;
  } else {try {careers=restoreCareers(JSON.parse(event.newValue));if(screen==='menu')menu();else if(screen==='splash')splash();}catch{}}
});
$("fullscreen").onclick = () => {
  const action = document.fullscreenElement
    ? document.exitFullscreen?.()
    : $("cabinet").requestFullscreen?.();
  action?.catch(() => {});
};
addEventListener("keydown", (e) => {
  if(screen==='splash'&&!e.repeat){
    const key=e.key.toLowerCase();
    if(key.startsWith('arrow'))e.preventDefault();
    if(secretCode.feed(key,performance.now())){
      profile(careers).ufoDiscount=true;save();sound.unlock();sound.effect('go');
      $('start').textContent='START · VISITOR UNLOCKED · $1';
    }
    return;
  }
  if (["INPUT", "SELECT", "SUMMARY"].includes(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if($('lab').open)return;
  if(k==='c'&&!e.repeat){changeView();return}
  if (k === "p"  || k === "escape") {
    e.preventDefault();
    if (!e.repeat) screen === "paused" ? resume() : pause();
    return;
  }
  if (screen !== "playing") return;
  if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k))touchDrive.reset();
  if (k === " " && e.target.tagName === "BUTTON") return;
  if ([" ", "shift", "arrowleft", "arrowright", "arrowup", "arrowdown"].includes(k))
    e.preventDefault();
  keys.add(k);
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
host.addEventListener('playcancel',clearInput);
addEventListener('pagehide',clearInput);
addEventListener('orientationchange',clearInput);
addEventListener("blur", pause);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {pause();sound.pauseMusic();}
  else if(screen==='menu'||screen==='results')sound.resumeMusic();
});
function drawSteeringStick(now=performance.now()) {
  const stick=$('steering-stick'),p=touchDrive.primary;
  stick.hidden=screen!=='playing'||!p;
  if(stick.hidden)return;
  const state=touchDrive.read(now),radius=p.range+16;
  stick.style.left=`${p.start}px`;stick.style.top=`${p.startY}px`;
  stick.style.width=stick.style.height=`${radius*2}px`;
  stick.style.setProperty('--thumb-x',`${clamp(p.x-p.start,-p.range,p.range)}px`);
  stick.classList.toggle('is-neutral',state.steer===0);
  stick.classList.toggle('is-drifting',state.drift);
  stick.classList.toggle('is-boosting',Boolean(run.boosting));
  stick.classList.toggle('is-reduced',reduced);
}
host.addEventListener("pointerdown", (e) => {
  if(screen==='playing'&&e.pointerType==='touch'){
    e.preventDefault();touchDrive.down(e.pointerId,e.clientX,e.clientY,performance.now(),host.clientWidth);drawSteeringStick();host.setPointerCapture(e.pointerId);return;
  }
  if (screen !== "playing" || e.button !== 0 || drag) return;
  e.preventDefault();
  drag = {
    id: e.pointerId,
    start: e.clientX,
    x: 0,
    target: 0,
  };
  host.setPointerCapture(e.pointerId);
  host.focus({ preventScroll: true });
});
host.addEventListener("pointermove", (e) => {
  if(e.pointerType==='touch'){touchDrive.move(e.pointerId,e.clientX,e.clientY,host.clientWidth);drawSteeringStick();return;}
  if (drag?.id === e.pointerId)
    drag.target = clamp(
      drag.x + ((e.clientX - drag.start) / host.clientWidth) * 2.4,
      -1,
      1,
    );
});
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  host.addEventListener(type, (e) => {if(e.pointerType==='touch'){touchDrive.up(e.pointerId,performance.now(),type!=='pointerup');drawSteeringStick();}if(drag?.id===e.pointerId)drag=null;});
host.addEventListener('contextmenu',e=>{if(screen==='playing')e.preventDefault();});
document.querySelectorAll("[data-drive]").forEach((b) => {
  const release = () => {
    touch[b.dataset.drive] = false;
    b.classList.remove("down");
  };
  b.addEventListener("pointerdown", (e) => {
    if (screen !== "playing") return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    touch[b.dataset.drive] = true;
    b.classList.add("down");
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    b.addEventListener(event, release);
});
