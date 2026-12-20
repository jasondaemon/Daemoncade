// Nicknames are optional, ephemeral display text. Only the relay assigns seats.
// Accept a small alphabet after normalization. Reject invisible formatting,
// markup, fake role labels and names which look like generated seat labels.
export function nickname(raw){
  if(typeof raw!=="string"||raw.length>48||/[\p{C}\p{Default_Ignorable_Code_Point}]/u.test(raw))return null;
  const name=raw.normalize("NFKC").replace(/^ +| +$/g,"");
  if(!name)return "";
  if([...name].length>12||!/^[\p{L}\p{Nd}]+(?:[ '-][\p{L}\p{Nd}]+)*$/u.test(name))return null;
  if(/^(host|guest|admin|server|moderator|system|you|player\d*)$/i.test(name.replace(/[ '-]/g,"")))return null;
  return name;
}

export function label(names,slot){
  const name=names.get(slot);
  if(!name)return "Player "+(slot+1);
  const duplicate=[...names].some(([id,other])=>id!==slot&&other.toLowerCase()===name.toLowerCase());
  return duplicate?name+" #"+(slot+1):name;
}

// The host accepts each seat's name once. Votes can only change between
// matches. Neither message carries a sender ID or confers host authority.
export function acceptPartyInput(party,slot,data){
  const {players,names,votes,round,finished}=party;
  if(!Array.isArray(data)||slot===0||!players.some(p=>p.slot===slot&&p.connected))return false;
  if(data[0]==="name"&&data.length===2&&!names.has(slot)){
    const value=nickname(data[1]);
    if(value===null)return false;
    names.set(slot,value);return true;
  }
  if(data[0]==="vote"&&data.length===3&&finished&&data[1]===round&&data[2]===true){
    if(votes.has(slot))return false;
    votes.add(slot);
    return true;
  }
  return false;
}

export function canRestart({players,votes,finished}){
  return finished&&players.length>=2&&players.some(p=>p.slot===0)&&players.every(p=>p.connected&&(p.slot===0||votes.has(p.slot)));
}

export function partyState({round,players,names,votes}){
  return ["party",round,players.map(({slot})=>[slot,names.get(slot)??"",votes.has(slot)])];
}

// Validate the host's entire presentation snapshot before changing the UI.
export function readParty(data,{round,players,finished},optedIn){
  if(!Array.isArray(data)||data.length!==3||data[0]!=="party")return null;
  const [,next,rows]=data;
  if(next!==round&&!(finished&&optedIn&&next===round+1&&players.length>=2&&players.every(p=>p.connected)))return null;
  if(!Array.isArray(rows)||rows.length!==players.length)return null;
  const names=new Map(),votes=new Set();
  for(const [i,row] of rows.entries()){
    if(!Array.isArray(row)||row.length!==3)return null;
    const [slot,name,vote]=row;
    if(slot!==players[i].slot||typeof name!=="string"||nickname(name)!==name||typeof vote!=="boolean")return null;
    names.set(slot,name);
    if(vote&&next===round)votes.add(slot);
  }
  return {round:next,names,votes};
}
