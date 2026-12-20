# Private rooms on the development arcade

Meddle is the first integration. The dev publisher serves the root launcher under
/Daemoncade/ on dev.jasondaemon.net. Enable Beta and select Multiplayer, then
select Meddle. The host uses Start Room and shares the eight-character code
privately. Another browser uses Join Room. The host approves each request.
Guests mark themselves ready and the host starts the match.

Use separate foreground browser windows or devices for testing. Each player
appears cyan in their own window. Dominion ends with two shrines held for 45
seconds or one surviving population. The host controls pausing. A lost connection
freezes the world for up to 60 seconds. Recovery requires the original page to
remain open. A guest who leaves forfeits. If the host leaves, the room ends.
Do not refresh the host to reconnect. Multiplayer does not write solo saves or
Hall of Records results.

## Browser client

Run npm ci and npm run build here with Node 22 to rebuild the locally bundled
SDK and its attribution file. Commit both generated files in arcade/rooms/.
The arcade and Solo Play do not import Colyseus. The browser talks only to the
LAN /ws route. See Sol's DAEMONCADE-MULTIPLAYER-PROTOCOL.md for the relay contract.
The relay compatibility ID is 1.1.0, independent of the game beta release tag.

The lobby uses the application resume token in memory and disables SDK reconnect.
Only the relay assigns slots. Each guest sends a numeric input tuple. The host
checks the command, seat, position, resource cost and game rules before applying
it. A trusted host is necessary for fair play. Each kind-1 DCR1 frame contains a
complete gzip-compressed render projection. At most one encode or decode runs at
once. Stale frames may be dropped. A reconnect needs only the next update.
There is no transfer of executable code or solo save files. This game does not
send or accept kind-2 snapshot streams.

## Checks

From the repository root run Node's test runner on arcade/*.test.mjs and
games/meddle/*.test.mjs. Run the browser smoke test from a workstation with
Playwright, Chrome and LAN access using node tools/rooms/smoke.cjs.
It uses one dev room and two isolated contexts. Do not log room codes, tokens
or raw WebSocket URLs. Repeated runs are subject to the relay's creation limit.

Public use requires a separate relay rollout and review of CSP, the two
development origin checks, edge logs, and authentication of forwarded IPs.
The legacy flattened games site does not serve the root arcade SDK.
