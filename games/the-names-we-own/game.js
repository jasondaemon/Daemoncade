"use strict";

const bridge = document.querySelector("#bridge");
const caption = document.querySelector("#bridge-status");
const output = document.querySelector("#output");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const captions = {
  fog:"Fog hides the center of the bridge.",
  debt:"The missing name is taking shape. The gate is still shut.",
  paid:"Bellwick’s name is restored. The bridge is open.",
  tolls:"Bellwick’s name is restored. The gate is closed for inspection.",
};
const placeNames = {tollhouse:"Tollhouse", riverbank:"Riverbank", crossing:"Bellwick bridge", ridge:"Signal ridge", vestry:"Orchard shed", records:"Copy room"};
let pendingFrame;
let ambientTimer;
let ambientPhase = 0;
let motionPaused = false;
const motionButton = document.querySelector("#scene-motion");
const twinkle = ["+", "+", "x", "*", "+", "+", ".", "+", "+"];
const lamp = ["+", "*", "+", "o", "+", "+", "*", "+", "o"];
const ripple = ["~", "~", "-", "=", "~", ".", "~", "~", "-"];

function sceneMotionEnabled() {
  return !motionPaused && !motion.matches && !document.hidden;
}

function syncSceneMotion() {
  clearInterval(ambientTimer);
  motionButton.disabled = motion.matches;
  motionButton.textContent = motion.matches ? "Scene motion off" : motionPaused ? "Resume scene motion" : "Pause scene motion";
  motionButton.setAttribute("aria-pressed", String(motionPaused || motion.matches));
  if (!sceneMotionEnabled()) {
    stopPortrait();
    paintSceneEffects(0);
    return;
  }
  ambientTimer = setInterval(() => {
    if (artHidden) return;
    ambientPhase++;
    paintSceneEffects(ambientPhase);
    for (const cell of bridge.querySelectorAll("[data-ambient]")) {
      const frames = {star:twinkle, water:ripple, lamp}[cell.dataset.ambient];
      cell.textContent = frames[(ambientPhase + Number(cell.dataset.phase)) % frames.length];
    }
  }, 360);
}

motionButton.addEventListener("click", () => {
  motionPaused = !motionPaused;
  syncSceneMotion();
});
motion.addEventListener("change", syncSceneMotion);
document.addEventListener("visibilitychange", syncSceneMotion);
syncSceneMotion();

function updateScene(animate = true) {
  const room = player.loc;
  const stage = locations[room] ? (room==="village" && player.address ? "rill" : room) : {
    ridge: player.ridgeSignal ? "signaled" : "ridge",
    vestry: player.keptPromise ? "promise" : "vestry",
    records: player.clerkCopy ? "copied" : "records",
    washout: player.roadDecision || "washed",
    orchard: player.orchardDecision || "unheard",
    hall: player.hearingDecision || (player.charterClue ? "read" : "dim"),
    home: player.completed ? "complete" : "arrival",
  }[room] || (player.daylight || player.ferryCrossing ? "paid" : player.resolution) || (player.spokeUp ? "debt" : "fog");
  if (bridge.dataset.stage === stage && bridge.dataset.location === room) return;
  const reveal = stage !== bridge.dataset.stage && (stage === "paid" || stage === "tolls");
  bridge.dataset.stage = stage;
  bridge.dataset.location = room;
  clearTimeout(pendingFrame);
  const [chapter, title] = chapterTitles[room];
  document.querySelector("#chapter").textContent = "CHAPTER " + chapter + " / " + title.toUpperCase();
  const sceneStatus = {
    ridge:"The signal basket is dark.", signaled:"Two lights burn on the ridge.",
    vestry:"A river stone holds down a folded note.", promise:"The private note stays beneath its stone.",
    records:"The winter drawer is open.", copied:"The copyist’s note is ready to take to the hearing.",
    washed:"A washout cuts the village road.", oral:"The crossing is clear for the cart.", marked:"Fen has copied the milepost dates.",
    unheard:"Name tags move in the orchard.", public:"The volunteered names can be read in public.", sealed:"The testimony is sealed.",
    dim:"An oil lamp stands beside the road charter.", read:"The original expiry date is visible.", shared:"The hall records a shared repair agreement.", local:"The hall returns the crossings to local hands.",
    arrival:"Bellwick’s kitchen door stands open.", complete:"The last letter is delivered.",
  };
  caption.textContent = locations[room] || (placeNames[room] || title) + " / " + (room === "tollhouse" || room === "riverbank" || room === "crossing" ? captions[stage] : sceneStatus[stage] || endingTitle());
  if (!animate || !sceneMotionEnabled() || !reveal) {
    setSceneArt(room, stage, 8);
    return;
  }
  let visible = 0;
  function frame() {
    setSceneArt(room, stage, sceneMotionEnabled() ? visible : 8);
    if (visible++ < 8 && sceneMotionEnabled()) pendingFrame = setTimeout(frame, 65);
  }
  frame();
}

const artToggle = document.querySelector("#scene-view-toggle");
const retry = document.querySelector("#retry-run");

artToggle.addEventListener("click", () => {
  artHidden = !artHidden;
  syncArtVisibility();
  paintSceneEffects(ambientPhase);
  artToggle.textContent = artHidden ? "Show art" : "Hide art";
});

const commandBar = document.querySelector("#commands");
const campaignButtons = new Map();
for (const choice of campaignChoices) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.command = choice.command;
  button.textContent = choice.label;
  button.hidden = true;
  campaignButtons.set(choice, button);
  commandBar.append(button);
}
for(const {from,to,way,can} of valleyPaths){
 if(document.querySelector('[data-room="'+from+'"][data-command="'+way+'"]'))continue;
 const button=document.createElement("button");
 button.dataset.room=from;button.dataset.command=way;button.canTravel=can;
 button.textContent=way[0].toUpperCase()+way.slice(1)+" · "+(locations[to]||placeNames[to]||w[to].alias);
 commandBar.append(button)
}
const commandButtons = commandBar.querySelectorAll("[data-command]");
const commandConditions = {
  cross: bridgeOpen,
  road: () => Boolean(player.roadDecision),
  orchard: () => Boolean(player.orchardDecision),
  hearing: () => Boolean(player.hearingDecision),
  confront: () => hasEvidence() && !player.spokeUp,
  settle: () => player.spokeUp && !player.resolution,
};

function updateCommands() {
  retry.hidden = !runFailed;
  document.querySelector("#encounter-invitation").disabled = !w.invitation.isAtLoc(player.name);
  for (const button of commandButtons) {
    const {room, reveal, requires} = button.dataset;
    button.hidden = Boolean((room && room !== player.loc) || (reveal && !commandConditions[reveal]()));
    button.disabled = Boolean(runFailed || io.disableLevel || (button.canTravel&&!button.canTravel()) || (requires && !commandConditions[requires]()));
  }
  const evidence = {
    PresentDriver: player.roadDecision === "oral",
    PresentRubbing: player.roadDecision === "marked",
    PresentNames: player.orchardDecision === "public",
    PresentTally: player.orchardDecision === "sealed",
  };
  for (const [choice, button] of campaignButtons) {
    button.hidden = player.loc !== choice.room || !choice.ready() || evidence[choice.id] === false || (choice.id==="RiskCrossing"&&!player.gateSeen);
  }
  refreshFieldbook();
}

// Old QuestJS saves include room descriptions with directions from that edition.
// Keep the current text and exits together when restoring a previous journey.
for (const room of Object.keys(chapterTitles)) {
  const {desc,afterLoad}=w[room];
  w[room].afterLoad=function(){
    afterLoad?.call(this);
    this.desc=desc;
  };
}

settings.afterLoad = () => {
  clearHintMarks();
  previousLead = "";
  crossingWarned = false;
  disclosureWarned = false;
  closeEncounter();
  updateScene(false);
  updateCommands();
  storeCheckpoint();
};
settings.playMode = "poc";
world.init();
let input;
let historyDraft = "";
let parserFailed = false;
const endTurn = world.endTurn;
world.endTurn = function(result) {
  parserFailed ||= result === world.PARSER_FAILURE;
  return endTurn.call(this, result);
};

io.msgInputText = function(command) {
  const line = document.createElement("p");
  line.className = "input-text";
  line.textContent = "> " + command;
  output.append(line);
};

function submit(raw) {
  const command = raw.trim();
  clearHintMarks();
  const before = output.childElementCount;
  const finished = player.completed;
  wakeAudio();
  if (runFailed) {
    if (/^(?:retry|retry from the tollhouse)$/i.test(command)) {
      runFailed = false;
      metamsg("Back at the tollhouse. Orra’s hand is still on the gate.");
      updateCommands();
      input.focus();
    } else if (command) {
      metamsg("The run has ended. Type RETRY to return to the tollhouse.");
    }
    input.value = "";
    revealText(before);
    return;
  }
  const location = player.loc;
  if (!command || io.disableLevel > 1 && !parser.override) return;
  if(!parser.override&&!/^(leave|leave conversation|end conversation)$/i.test(command))closeEncounter();
  if (/[<>&]/.test(command)) {
    metamsg("Please enter a plain-text command.");
  } else {
    if (io.savedCommands.at(-1) !== command) io.savedCommands.push(command);
    io.savedCommandsPos = io.savedCommands.length;
    parserFailed = false;
    const line=parser.override ? command : normalizeCourier(command);
    if(!parser.override&&["map","mailbag","evidence","options","saves","endings"].includes(line)){
      openBook(line==="endings"?"Journey":line[0].toUpperCase()+line.slice(1))
    }else runCmd(line);
    if (parserFailed) metamsg("Try LOOK to see what’s nearby. Use HINT once for a clue or twice for the next step.");
    if (location !== player.loc) {
      previousLead = "";
      crossingWarned = false;
      disclosureWarned = false;
    }
    noteVisit();
    storeCheckpoint();
  }
  input.value = "";
  historyDraft = "";
  if (player.loc !== encounterRoom) closeEncounter();
  updateScene();
  updateCommands();
  revealText(before);
  if(!finished&&player.completed)rememberEnding();
  if(location!==player.loc){
    travelChime();
    if(innerWidth<960 && innerHeight>540 && !artHidden && !book.open)document.querySelector("figure").scrollIntoView({block:"start"});
  }
  if (runFailed) retry.focus();
}

// QuestJS also handles keys on document. Keep form controls and screen-reader
// navigation outside its global shortcuts, and submit only from our prompt.
document.addEventListener("keydown", event => {
  if (document.querySelector("#book").open){event.stopImmediatePropagation();return}
  if (event.key === "Escape" && !event.isComposing && closeEncounter()) {
    event.preventDefault();
    event.stopImmediatePropagation();
    input.focus();
    return;
  }
  if (event.target !== input) {
    event.stopImmediatePropagation();
    return;
  }
  if (!io.keydownFunctions.length && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
    event.stopImmediatePropagation();
    if (event.isComposing || parser.override || io.disableLevel) return;
    event.preventDefault();
    const history = io.savedCommands;
    if (!history.length) return;
    if (io.savedCommandsPos === history.length) historyDraft = input.value;
    const step = event.key === "ArrowUp" ? -1 : 1;
    io.savedCommandsPos = Math.max(0, Math.min(history.length, io.savedCommandsPos + step));
    input.value = history[io.savedCommandsPos] ?? historyDraft;
    input.setSelectionRange(input.value.length, input.value.length);
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.isComposing) submit(input.value);
  } else if (!io.keydownFunctions.length) {
    event.stopImmediatePropagation();
  }
});

io.init();
input = document.querySelector("#textbox");
input.setAttribute("aria-label", "Type a command");
input.placeholder = "Type a command";
input.maxLength = 120;
input.autocapitalize = "off";
input.enterKeyHint = "go";
input.spellcheck = false;

const enter = document.createElement("button");
enter.type = "button";
enter.textContent = "ENTER";
enter.addEventListener("click", () => submit(input.value));
document.querySelector("#input").append(enter);
for (const button of commandButtons) {
  button.addEventListener("click", event => {
    const tap=event.detail>0;
    if(tap)input.readOnly=true;
    try{submit(button.dataset.command)}finally{
      if(tap){input.blur();input.readOnly=false;button.focus({preventScroll:true})}
    }
    if (event.detail === 0 && (button.hidden || button.disabled)) input.focus({preventScroll:true});
  });
}
for (const button of encounter.querySelectorAll("[data-topic]")) {
  button.addEventListener("click", () => submit(button.dataset.topic));
}
document.querySelector("#encounter-close").addEventListener("click", () => {
  submit("leave conversation");
  input.focus();
});
retry.addEventListener("click", () => {
  submit("retry");
  input.focus();
});
restoreCheckpoint();
initFieldbook();
noteVisit();
updateScene(false);
updateCommands();
