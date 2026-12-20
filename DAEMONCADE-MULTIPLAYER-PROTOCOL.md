# Daemoncade private multiplayer — protocol 1

Status: LAN integration candidate. Colyseus selected explicitly by the owner.
This replaces the proposal's native-WebSocket-only assumption. Games and the
browser SDK are separate work; no individual game was modified by this service.

## Endpoints and dependencies

- SDK base: `https://dev.jasondaemon.net/ws` (LAN only).
- WebSocket base: `wss://dev.jasondaemon.net/ws`; the SDK appends
  `/{processId}/{roomCode}?sessionId={oneTimeSeat}`. `/ws` itself is not an upgrade endpoint.
- Planned public SDK base: `https://arcade.jasondaemon.net/ws`;
  planned WebSocket base: `wss://arcade.jasondaemon.net/ws`.
  **No public DNS, edge routing, or production relay is deployed.**
- Required browser dependency: `@colyseus/sdk` **0.18.10**, bundled locally by
  the integration agent, not fetched from a CDN at runtime. Native WebSocket
  alone cannot speak the Colyseus transport protocol.
- Server: `@colyseus/core` 0.18.30 / `@colyseus/ws-transport` 0.18.5.
- Only `Origin: https://dev.jasondaemon.net` is accepted in dev. Browsers set it
  automatically. No cookies, account, name, Authorization header, or auth token.
- Dev allows `meddle` and `racecar` (2–4 players) and `chess` (2–3 players),
  all using compatibility version `1.1.0`. This is a **multiplayer protocol compatibility
  version**, not a claim those games already implement multiplayer. Exact
  equality is required. Add a game/version by reviewing the `GAMES` ConfigMap.

## Connection and seat reservation

Use `client.create('private', options)` or `client.joinById(code, options)`.
The SDK POSTs to `/ws/matchmake/create/private` or
`/ws/matchmake/joinById/ABCDEFGH`. All other matchmaking methods, room lists,
OpenAPI, monitoring, playground, authentication, and directory routes are denied.

Create options (JSON; unknown fields rejected):

```json
{"v":1,"game":"meddle","gameVersion":"1.1.0","maxPlayers":4}
```

Join options: `{"v":1,"game":"meddle","gameVersion":"1.1.0"}`.
Resume seat options add `"resume":true`. `maxPlayers` is optional at creation
and defaults to that game's configured limit. Room codes are exactly eight
uppercase characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`; do not log codes.

Colyseus issues a 10-second, single-use seat ID in the SDK's WebSocket query.
It is a temporary capability, not our reconnect credential. Do not log request
URLs, request/response bodies, room codes, or SDK reconnection tokens. The LAN
Traefik has no access log enabled; public edge query redaction must be verified
before public activation. Do not put long-lived credentials in query strings.

## Control envelopes

`room.send('control', message)`; listen with `room.onMessage('control', fn)`.
Every message is an object with `v:1`, `type:string`. No extra keys are accepted
on client messages. Optional client `requestId` is a string of at most 64
characters; it does not change authorization and is not an RPC acknowledgment.

Client messages and their additional fields:

| Type | Required fields | Permission / condition |
| --- | --- | --- |
| `room.join` | none | Pending socket; once; host connected; lobby only |
| `room.accept` | `playerId:string` | Host; lobby; value is pending `r…` request ID |
| `room.reject` | `playerId:string` | Host; lobby; same pending request ID |
| `room.kick` | `playerId:string` | Host; approved guest `p…` ID; revokes credential |
| `room.ready` | `ready:boolean` | Approved player; lobby |
| `room.start` | none | Host; at least two approved, connected, ready players |
| `room.leave` | none | Anyone; approved guest removed; host closes room |
| `room.close` | none | Host |
| `session.resume` | `resumeToken:string` | Pending resume socket; 43-char base64url credential |
| `game.input` | `seq`, `payload` | Approved guest; playing; host connected |
| `game.state` | `seq`, `payload` | Host; playing; broadcast to approved guests |
| `game.snapshot` | `seq`, `payload`, `target:string` | Host; playing; target approved guest ID |
| `game.sync` | none | Approved guest; playing; 2 burst / one per 5 seconds |

`seq` is a nonnegative safe integer and strictly increases per connection across
game input/state/snapshot messages **and binary frames**. It resets on a newly
resumed connection. Relay forwarding assigns the sender's identity and slot;
client identity/role/room fields are rejected. Payloads are opaque game data,
not code. The host must validate legal game actions and simulation versions.
JSON payload depth ≤12, ≤2048 nodes, ≤512 array entries, ≤128 object keys,
≤8192 chars/string, finite numbers only; prototype-related keys are rejected.

Server messages (all include `v:1`):

| Type | Additional fields |
| --- | --- |
| `room.created` / `room.joined` | Identity object below |
| `room.pending` | `requestId` (server-generated `r…`; no roster or game data) |
| `room.request` | `requestId` (sent only to host after guest sends `room.join`) |
| `room.updated` | `room`, `started`, `maxPlayers`, `players` |
| `room.started` | `room` |
| `room.closed` | `reason` |
| `player.disconnected` / `player.reconnected` | `playerId` |
| `session.resumed` | Identity object plus `started` |
| `game.input` | `seq`, `playerId`, `slot`, `payload` (host only) |
| `game.state` / `game.snapshot` | `seq`, `payload` (approved guests only) |
| `game.sync` | `playerId`, `slot` (host only) |
| `error` | `code` |

Identity: `room`, `game`, `gameVersion`, `playerId` (`p…`), `slot` (host 0,
guests 1–3), `role` (`host`/`guest`), `resumeToken`, `expiresAt` (Unix ms).
Roster entries: `{playerId,slot,role,ready,connected}`. Never expose tokens in
the roster. Identity messages contain only the receiving player's token.

Close reasons: `host_closed`, `host_left`, `removed`, `rejected`, `started`,
`expired`, `idle`, `host_disconnected`, `empty`, `disabled`, `shutdown`.
Clients must tolerate future additional server fields and close reasons.

## Example admission

1. Host creates; receives `room.created` and records its private identity.
2. Guest joins by code; receives `room.pending`, then sends `room.join`.
3. Host receives `{"v":1,"type":"room.request","requestId":"r1"}`.
4. Host approves with `{"v":1,"type":"room.accept","playerId":"r1"}`.
5. Guest receives `room.joined`. Both receive `room.updated`.
6. Guest sends `room.ready` with `ready:true`; host is ready by default.
7. Host sends `room.start`. Pending connections are removed; everyone approved
   receives `room.started`. Only then may game traffic flow.

## State transitions and reconnect

Room: reserved/empty → lobby → playing → closed. No host migration. New
admissions are logically locked after start. The Colyseus seat path remains
available **only with `resume:true`** so an unapproved transport can prove an
existing identity. This does not admit a new player or reveal state.

Player: pending → approved → disconnected → resumed, removed, or expired.
Pending requests expire after 30 seconds; a socket that neither requests
admission nor resumes expires after 10 seconds. Disconnect retains the approved
slot for 60 seconds. Guest expiration removes the guest. Host expiration closes
the entire room; host absence suspends all game traffic immediately.

Disable SDK auto-reconnect: `room.reconnection.enabled = false`. Do **not** use
`client.reconnect()` or its framework reconnection token. Instead:

1. Keep application `resumeToken`, room, game, version privately in memory (or
   sessionStorage if reload recovery is desired; never URLs/analytics).
2. Obtain a fresh SDK seat with `joinById(code,{...options,resume:true})`.
3. On the new pending connection send `session.resume` with `resumeToken`.
4. Server accepts only a disconnected identity in that same room within grace;
   it cannot displace a currently connected player.
5. `session.resumed` returns a **rotated** token. Replace the old one immediately.
6. A resumed guest triggers `game.sync` to the host, which supplies its snapshot.
   A resumed host restores its own simulation; the relay stores no world state.

Explicit `room.leave`, kick, rejection, room close, idle expiry, or process restart
invalidates credentials. Closing only the SDK socket is a recoverable disconnect;
send application `room.leave` first when the player intends to leave permanently.

## Binary transport

Use `room.sendBytes('binary', Uint8Array)` and
`room.onMessage('binary', bytes => ...)`. This is Colyseus's byte-message channel,
not a raw WebSocket frame. No WebSocket compression. Host only, playing only.
The relay validates and forwards chunks without reassembling/caching snapshots.

24-byte header, followed by 1–32768 payload bytes; all integers big-endian:

| Bytes | Meaning |
| --- | --- |
| 0–3 | ASCII `DCR1` |
| 4 | kind: 1 state update; 2 snapshot chunk |
| 5 | flags: bit 0 BEGIN, bit 1 END; no other bits |
| 6 | destination slot; 255 broadcast for state, 1–3 for snapshot |
| 7 | sender slot; must be 0 (host) |
| 8–11 | uint32 stream ID |
| 12–15 | uint32 sequence, strictly increasing across text/binary game messages |
| 16–19 | uint32 total payload bytes |
| 20–23 | uint32 chunk offset |

State update: stream 0, flags 0, offset 0, total = payload length, destination255.
Snapshot: total ≤1048576 (1 MiB), destination one connected approved guest,
BEGIN at offset0, contiguous offsets, END iff offset+length equals total.
One active snapshot stream per host connection, complete within 10 seconds.
Single-chunk snapshots set both flags. Unknown/extra bytes, overlapping, skipped,
out-of-order, oversized, or inconsistent chunks are rejected. Do not interleave
two snapshot streams. Normal state updates may be interleaved with increasing seq.

The browser SDK must bound reassembly to 1 MiB, expire it after 10 seconds,
discard it on disconnect, and apply only a complete validated game snapshot.
It must pace sends using transport bufferedAmount or bounded acknowledgments;
never enqueue an entire large world in an unbounded loop. `server/smoke.mjs`
demonstrates a working 750 KiB transfer through the LAN proxies.

## Limits and errors

| Resource | Limit |
| --- | --- |
| Rooms / connected WebSockets | 50 / 250 |
| Approved players / pending sockets per room | 2–4 / 4 (8 transport seats total) |
| WebSockets per verified IP | 8 |
| HTTP requests per IP | 5/s, burst10 |
| Room creates / join-seat attempts per IP | 3/min burst3 / 10/min burst10 |
| WebSocket upgrades per IP | 1/s, burst8 |
| Total open HTTP/TCP sockets | 512 |
| Tracked IP budgets | 4096; idle budgets evicted after10min |
| Control envelope / transport payload | 16 KiB / 33024 bytes |
| Per-connection message rate | 60/s, burst120 |
| Per-connection ingress | 512 KiB/s, burst2 MiB |
| Aggregate game ingress | 4 MiB/s, burst8 MiB |
| Per-client / aggregate buffered output | 256 KiB / 8 MiB |
| Room absolute life / idle lobby | 4 hours / 10 minutes |
| Empty room / reconnect grace | 30 seconds / 60 seconds |
| Heartbeat | 10 seconds; 2 missed ping responses terminate |

Slow consumers are disconnected rather than retaining unbounded state. Clients
should display a useful reconnect/unavailable state and preserve single-player.
Games must not rely on the service for their static assets or single-player saves.

HTTP errors use `{code:number,error:string}`; the SDK raises MatchMakeError.
Statuses:400 invalid request/incompatible game,403 disallowed origin or generic
room_unavailable,404 unsupported endpoint,413 too large,429 rate limit,
503 disabled/capacity. No existence distinction for unavailable join targets.
Control error codes: `not_allowed`, `invalid_message`, `capacity`, `not_ready`,
`rate_limit`. Three invalid control attempts close the socket.
Application WebSocket close codes:4000 normal application termination,
4003 permission/removal,4008 limits/timeouts. Also handle standard1001/1006
(shutdown/network),1009 (oversize), and Colyseus handshake errors. Never show
internal exception strings to players.

## Browser connection example

```js
import { Client } from '@colyseus/sdk';
const client = new Client('https://dev.jasondaemon.net/ws');
const options = {v:1, game:'meddle', gameVersion:'1.1.0'};
const room = await client.create('private', {...options, maxPlayers:4});
room.reconnection.enabled = false;
room.onMessage('control', message => {
  if (message.type === 'room.created') showPrivateInvite(message.room);
  if (message.type === 'room.request') showApprovePrompt(message.requestId);
  // On explicit approval:
  // room.send('control', {v:1,type:'room.accept',playerId:message.requestId});
});
// Guest: await client.joinById(code, options), install listeners, then send:
// room.send('control', {v:1,type:'room.join'});
// Remain in the lobby until room.started; never treat SDK join as approval.
```

## Compatibility and promotion

Envelope `v` and binary magic version change only for incompatible transport
changes. Exact gameVersion isolates incompatible simulation implementations.
Pin the SDK with the app lockfile. Upgrade framework/server/SDK together in LAN
qualification; do not silently change this contract under an installed client.
Public deployment requires owner approval plus a separate static-host, DNS/TLS,
edge WebSocket/seat-log-redaction, origin, and forwarded-IP trust review.
