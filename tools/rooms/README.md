# Private rooms on the development arcade

Meddle is the first integration. The dev publisher serves the root launcher under
/Daemoncade/ on dev.jasondaemon.net. Enable Beta and select Multiplayer, then
select Meddle. The host uses Start Room, then Share room or Copy room link to invite
a friend on the dev network. Opening a link requests approval directly.
The host can still tap the eight-character code and send it for manual entry
through Join Room. The host approves each request.

Treat the link as private. The code travels in the URL fragment and the
guest page clears it before requesting entry. Messaging apps and anyone
receiving a forwarded link can still see the invitation. It contains no
resume token or display name. Links work only while the lobby is open.
Guests mark themselves ready and the host starts the match.

Use separate foreground browser windows or devices for testing. Each player
appears cyan in their own window. Dominion ends with two shrines held for 45
seconds or one surviving population. The host controls pausing. A lost connection
freezes the world for up to 60 seconds. Recovery requires the original page to
remain open. A guest who leaves forfeits. If the host leaves, the room ends.
Do not refresh the host to reconnect. Multiplayer does not write solo saves or
Hall of Records results.

## Names and rematches

Enter an optional display name before requesting entry or after approval, before
marking ready. Hosts can enter theirs before starting. Leave it blank to use a
player number. The relay permits game messages only after kickoff, so approve
requests by sharing the code privately and confirming who is requesting entry
outside the game. A display name provides no proof of identity.

The arcade header saves one optional name per browser origin. A lobby edit
updates that default at kickoff. Clear the name and save to remove it. The
profile shows Meddle's existing solo history and separate per-game win, loss
and draw counts from completed room rounds. Changing the name keeps these
counts. These are editable local records. Room credentials stay in memory.
Storage failure leaves gameplay available without persistence.

The shared lobby normalizes and validates at
entry, on the host, and again on receiving roster updates. It renders names as
text. The first valid name binds to the relay-assigned seat for the room.
Matching names get seat numbers. Names stay out of matchmaking, URLs and saves.

After the result, each remaining guest chooses Rematch or leaves. When all
remaining guests are connected and ready, the host chooses Start rematch.
The same locked room starts a fresh world. No new players can enter. The
original four-hour room lifetime still applies. Each game supplies its player
limit, subject to relay support. Meddle supports two to four players.

## Browser client

Run npm ci and npm run build here with Node 22 to rebuild the locally bundled
SDK and its attribution file. Commit both generated files in arcade/rooms/.
The arcade and Solo Play do not import Colyseus. The browser talks only to the
LAN /ws route. See Sol's DAEMONCADE-MULTIPLAYER-PROTOCOL.md for the relay contract.
The relay compatibility ID is 1.1.0, independent of the game beta release tag.

The lobby uses the application resume token in memory and disables SDK reconnect.
Only the relay assigns slots. Each move wraps a numeric input tuple with its round number. The host
checks the command, seat, position, resource cost and game rules before applying
it. A trusted host is necessary for fair play. Each kind-1 DCR1 frame contains a
complete gzip-compressed render projection. At most one encode or decode runs at
once. Stale frames may be dropped. A reconnect needs only the next update.
There is no transfer of executable code or solo save files. This game does not
send or accept kind-2 snapshot streams.

## Checks

From the repository root run Node's test runner on arcade/*.test.mjs, arcade/rooms/*.test.mjs and
games/meddle/*.test.mjs. Run the browser smoke test from a workstation with
Playwright, Chrome and LAN access using node tools/rooms/smoke.cjs.
It uses one dev room and two isolated contexts. Do not log room codes, tokens
or raw WebSocket URLs. Repeated runs are subject to the relay's creation limit.

Public use requires a separate relay rollout and review of CSP, the two
development origin checks, edge logs, and authentication of forwarded IPs.
The legacy flattened games site does not serve the root arcade SDK.

## Chess

The development relay allows game `chess`, version `1.1.0`, up to three
players. The number of approved players at kickoff selects the game. Two
play standard chess via the bundled chess.js. Three use six connected
quadrilateral regions (96 squares) with the last-player-standing ending
described by [Exeter Chess Club](https://exeterchessclub.org.uk/sites/exeterchessclub.org.uk/files/Three%20Player%20Chess%20Rules.pdf).
The Rules button lists the specific conventions used here. Remaining
players rotate colors at rematch. A departing guest resigns. The host
must remain connected even after elimination.

Guest commands contain the expected ply and a numeric move. The host checks
the sender's seat, turn and legal destinations. The binary state is a round
number, player count and the complete three-byte move log, capped at 2,048
plies (draw). Guests verify the existing prefix and apply new moves locally.
Updates are event driven. There is no continuous world stream for chess.
As in Meddle the host is trusted for fair play. Room results are local.

Run `node --test games/chess/*.test.mjs` for the rules and wire tests.
With the same LAN browser setup as Meddle, `node tools/rooms/chess.cjs`
checks two simultaneous games, a disconnect, touch zoom, checkmate,
elimination by resignation, and seat rotation across rematches.
