// Nicknames are optional, local display text. Only the relay assigns seats.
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

const nameKey = "daemoncade.name.v1";
const resultsKey = slug => "daemoncade.rooms.v1." + slug;

export function readName() {
  try { return nickname(localStorage.getItem(nameKey)) || ""; }
  catch { return ""; }
}

export function saveName(value) {
  const name = nickname(value);
  if (name === null) return false;
  try {
    if (name) localStorage.setItem(nameKey, name);
    else localStorage.removeItem(nameKey);
    return true;
  } catch { return false; }
}

const outcomes = ["win", "loss", "draw"];
export function roomRecord(slug) {
  try {
    const data = JSON.parse(localStorage.getItem(resultsKey(slug)));
    if (data && outcomes.every(k => Number.isSafeInteger(data[k]) && data[k] >= 0 && data[k] < 1e9))
      return {win:data.win, loss:data.loss, draw:data.draw};
  } catch {}
  return {win:0, loss:0, draw:0};
}

// Store only totals. Changing the display name keeps this browser's history.
export function recordRound(slug, outcome) {
  if (!/^[a-z0-9-]{1,64}$/.test(slug) || !outcomes.includes(outcome)) return false;
  const counts = roomRecord(slug);
  counts[outcome]++;
  try {
    localStorage.setItem(resultsKey(slug), JSON.stringify(counts));
    return true;
  } catch { return false; }
}
