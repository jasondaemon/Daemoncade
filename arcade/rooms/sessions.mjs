// Rejoin credentials stay in this tab's session storage, never in links or
// the shared profile. Navigating away starts the relay's 60-second grace.
export const SESSION_KEY = 'daemoncade.active-rooms.v1';
const slugs = new Set(['meddle','chess','squigglekin','mindtwins','caption-chaos','hollow-creek','checkers','connect-four','tic-tac-toe','dots-and-boxes','hangman','paddle-duel','spacefighter','canyon-crawler','orbit-run','snake','circuit-rush','sinkhole-city','racecar','apex-run']);
const limit = 2_000_000;
export function readSessions(storage, now = Date.now()) {
  try {
    const raw = storage.getItem(SESSION_KEY);
    if (!raw || raw.length > limit) return [];
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows)) return [];
    return rows.filter(r => r && slugs.has(r.game) && /^[A-HJ-NP-Z2-9]{8}$/.test(r.room) &&
      /^[A-Za-z0-9_-]{43}$/.test(r.resumeToken) && ['host','guest'].includes(r.role) &&
      typeof r.gameVersion === 'string' && Number.isFinite(r.expiresAt) && r.expiresAt > now).slice(0,8);
  } catch { return []; }
}
export function saveSession(storage, record) {
  try {
    const rows = readSessions(storage).filter(r => r.game !== record.game);
    const raw = JSON.stringify([record,...rows].slice(0,8));
    if (raw.length > limit) return false;
    storage.setItem(SESSION_KEY, raw);
    return true;
  } catch { return false; }
}
export function removeSession(storage, game, room) {
  try { storage.setItem(SESSION_KEY, JSON.stringify(readSessions(storage).filter(r => r.game !== game || r.room !== room))); } catch {}
}
export function resumeURL(record) {
  if (!slugs.has(record.game) || !['host','guest'].includes(record.role)) return null;
  return `games/${record.game}/?room=${record.role === 'host' ? 'host' : 'join'}#resume`;
}
