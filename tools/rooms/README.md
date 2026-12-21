# Private rooms on the arcade

Production runs at https://arcade.jasondaemon.net/. The separate LAN build remains
at https://dev.jasondaemon.net/Daemoncade/. Select Multiplayer, then Meddle or Chess.
The host uses Start Room, then Share room or Copy room link to invite
a friend. Opening a link requests approval directly.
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
freezes the world for up to 60 seconds. Accidental Back navigation and reload can recover the seat in the same tab
through the arcade profile during that window. An explicit guest Leave forfeits;
an explicit host Leave ends the room. Multiplayer does not write solo saves or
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
counts. These are editable local records. Room credentials stay in memory and same-tab session storage.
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
same-origin /ws route. See DAEMONCADE-MULTIPLAYER-PROTOCOL.md for the relay contract.
The relay compatibility ID is 1.1.0, independent of the game release version.

The lobby uses the application resume token in memory, checkpoints it in
same-tab session storage for navigation recovery, and disables SDK reconnect.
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

Production uses a separate isolated relay behind the public arcade's WAF.
Only the public arcade Origin is accepted there; LAN rooms accept only the dev Origin.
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

## Squigglekin

Development game slug `squigglekin`, protocol `1.0.0`, 2–12 seats. The
development relay has a dedicated family-room opt-in. Before public release,
the separate production relay needs a capacity review, compatible image
and game allowlist entry. The public four-seat image cannot host this game.

After all guests ready up, Set up teams locks admission so names can be
shared. The host moves or shuffles players and sets the clock and round count.
A player who disconnects pauses the game during reconnect grace. After a
permanent departure the group returns to setup. A host departure ends the room.

The host judges guesses and time. It sends prompt choices through a targeted
game.snapshot, game.state for public turn data, and binary canvas frames
only as needed. The host can inspect game data and is trusted for fairness.
Short guesses and drawings are visible to the room. No drawing archive,
accounts or chat service are required. Use invitations with people you know.

Run `node --test games/squigglekin/game.test.mjs` to check rules and drawing limits.
Run `node tools/rooms/squigglekin.cjs 4` for a multiplayer phone smoke test.
Use 12 for a full household. Each run uses one private development room,
one browser context per player, and one host reconnect. Allow the per-IP
join budget to refill between runs.

Squigglekin's host can disable one-typo matching at team setup. It applies
to typed guesses for answers and aliases of at least five letters. Exact
matches to other deck entries cannot win via typo matching. Each browser
keeps its completed sketches in memory for the current match. Save drawing
opens a PNG preview on reveal. The results gallery also lets players export
earlier turns. Starting over clears the gallery.

Use `node tools/rooms/squigglekin.cjs 4 spoken` to exercise Shout it out with
movie titles. The artist or host awards points for spoken guesses. Use an
existing call or sit together. The game does not access the microphone.
Each player in a room sees the canvas, so no screen sharing is needed.

### Two-player board games

Run `node tools/rooms/duels.cjs` with Playwright and Chrome available to exercise
Tic-Tac-Toe, Connect Four and Checkers on dev. Pass one slug to test just that
game. A full run creates three rooms, so allow a minute between full runs.
The tests include local mode, cancelling a pending computer move, multiplayer
admission, alternating rematches, reconnects, forced jumps and resignation.

These games share protocol 1.1.0 and a two-seat cap. The host validates the
sender, turn, move number and legal move. Each peer applies the accepted
moves with its own copy of the rules. Checkers transmits each jump separately,
with mandatory continuation and promotion ending the turn. Online checkers
draws on threefold repetition or after 512 moves including individual jumps.

For touch and rotation coverage, serve the repository root locally with
`python3 -m http.server 18149 --bind 127.0.0.1` and run
`node tools/rooms/duel-mobile.cjs`. An optional base URL with a trailing
slash selects another deployment. This uses Chrome touch emulation and
checks portrait and landscape layouts, checker dragging, column taps
between discs, and board state after rotation.

Run `node tools/rooms/duels.cjs dots-and-boxes` separately for Dots and Boxes.
The host picks a 3 × 3 board and shares an invitation. The test completes
a double capture, reconnects, finishes the round, and verifies the guest
opens the rematch with the same board size. The mobile suite also exercises
dot-to-dot strokes on all three sizes. Run the rules tests with
`node --test games/dots-and-boxes/rules.test.mjs`.
## Returning after accidental navigation

The arcade profile lists active rooms for the current tab. Resume restores the
approved seat within the existing 60-second relay grace period. Rejoin tokens
and host checkpoints live only in same-origin sessionStorage, never in invite
links, browser-wide profile records or analytics. Back, reload and forward
navigation preserve a checkpoint; explicit Leave, rejection, expiry or room
closure clears the entry. A closed tab or another device cannot use it.
Host adapters must implement checkpoint() and restore their authoritative state
from the sixth start argument. Guests receive fresh state from the host.

## Mobile gestures

Run `node tools/rooms/mobile-input.cjs http://127.0.0.1:18149/` with a static
checkout running at that address and Playwright with Chrome installed.
This checks gesture handling in all seven games without opening rooms.
For device QA, long-press a piece, start a diagonal drag near either screen
edge, switch apps mid-stroke, then return and make another move. Check that
the room code can still be pasted and the finished sketch saved. Test on
Safari and Android with gesture navigation enabled. Browser emulation cannot
reproduce OS back gestures or the native iOS touch menu.

## Board game layouts

Run `node tools/rooms/table-layout.cjs http://127.0.0.1:4174/` against a static
checkout with Playwright and Chrome. It checks the shared tabletop layout
on desktop and simulated touch devices, including the Hangman and iMines
variants. The four match games also check rules, turns and restart.

## Hangman

Two seats, relay ID `hangman`, protocol `1.1.0`. The host sets the first
puzzle. The setter alternates on each same-room rematch. The setter checks
letters and sends the mask, ordered guesses and category. The solver checks
that a reply matches the requested letter and all prior reveals. A setter
can still choose an unfair word. This is a private game among friends.

Only the setter needs the unrevealed answer. Either seat may now preserve
a tab-scoped checkpoint on navigation when the game opts in. Never include
a private phrase in profile stats, room invitations or logs. After six
misses or a solve the answer is visible to both players.

Run `node --test games/hangman/rules.test.mjs` for the deck and validation.
Run `node tools/rooms/hangman.cjs` with Chrome and Playwright on the LAN
for host approval, both roles, reloads, outcomes and rematch. For production,
enable the same two-seat game and protocol on the public relay before
promoting the catalog. Production activation is a separate operation.

## Retro arcade checks

Serve the checkout with `./scripts/serve.sh 18151`. With Playwright and Chrome installed, run
`node tools/rooms/retro-mobile.cjs` for the phone and tablet checks and
`node tools/rooms/retro-loop.cjs` for launcher, result and replay coverage.
The loop test advances the browser clock and places an apple ahead of the snake.
Run `node --test games/shared/retro/retro.test.mjs` for game rules and wire validation.

Run `node tools/rooms/retro.cjs` against dev for Paddle Duel, Spacefighter and Canyon Crawler.
It creates three private matches, tests an invited guest, pause and guest reload,
then closes each room. Paddle Duel also exercises the result and rematch flow.
Run `node tools/rooms/retro.cjs --pair` for Snake Battle and Orbit Run, including results and rematches. Allow the relay creation budget to refill between suites.
The optional `--local` flag targets a separate Colyseus test relay on loopback
port 18152 allowing origin http://127.0.0.1:18152 and the selected games on protocol
1.1.0. Playwright serves the game files from port 18151 in that test only.

## Circuit Rush

The dev relay entry is `"circuit-rush":{"versions":["1.0.0"],"maxPlayers":4}`.
Keep that entry when regenerating the dev allowlist. Production needs the same
entry before the public card can open rooms. No new service is required.

The host simulates all four cars. Empty seats use CPU drivers. Guests send
steering and pedals, and render the host's snapshots with local steering
prediction. Any driver can pause. The pausing driver or host can resume.
After a disconnect, wait for rejoin or the relay's 60-second grace period.
The host can then resume. If a guest leaves, a CPU takes that car.

Quick Race uses three laps. Custom Race lets the host set laps, pace and
hazards. Grand Prix visits all six tracks in order. Finishers earn 10, 6, 3
and 1 points, with one bonus point for the fastest lap among finishers.
The first human finish starts a 20-second grace period. Drivers who miss
the finish get zero points. Total time breaks points ties. Between races,
save wrenches or spend two on one upgrade before readying up.
Choose Rematch lobby on the last results screen to vote for a new event.

Run `node tools/rooms/circuit-rush.cjs 4` on the LAN to create one dev room,
drive, reload the host, simulate finishes through the Grand Prix and check
rematch. Use 2 or 3 to include CPU opponents. Run
`node scripts/test-circuit-rush.mjs` for the offline mode and touch suite
with the repository served on localhost port 4174 or CIRCUIT_URL pointing
to the game directory.

## Sinkhole City 1.4

The dev allowlist includes `"sinkhole-city":{"versions":["1.0.0"],"maxPlayers":4}`.
Preserve this entry on relay configuration updates. Include it in production
before promoting the game. The relay protocol version is independent of the
game version. No additional services or accounts are required.

From the arcade card, start a room or join via a private link or code.
After the initial ready check, the host chooses Metro or Basecamp, rules,
duration, difficulty and optional CPU seats. Guests confirm the settings
before play. Hosts can shuffle teams or select two opposite players to swap
them. An explicit guest departure hands the hole to a CPU. A disconnected
seat has the standard one-minute recovery window. The host or pausing player
can resume. Rematches return to event selection in the same room.

* City Showdown ranks individual points. Chains multiply points up to 1.8×.
* Team Takedown is always two versus two. Landmarks give both partners 500.
* Predator is optional in both competitive modes. A 40% size advantage lets
  you take 12% of an opponent's score. They return after 1.6 seconds with
  reduced size and five seconds of protection.
* Total Collapse shares growth. Clear all ordinary objects before time runs
  out. Three-minute games with at least three holes have a second wave.
  Gold meteors and the emergency convoy are optional.
* New arena on the title screen runs local practice. The daily UTC challenge
  uses a common district seed, three CPU rivals and 90 seconds. The collection
  tracks match records and earned rims on this browser. Arena stats and daily
  results are separate from expedition backups and never replace the solo run.

The host owns physics, contest order, scoring, time and event changes. Peers
send steering inputs. Clients regenerate the layout from the seed, then apply
independent snapshots of removals, active transforms and players. These are
casual private matches. Scores depend on the host and are not trusted rankings.

Run `node tools/rooms/sinkhole-city.cjs 4` against dev with 2, 3 or 4 players.
It uses real clients, reloads both roles and advances the timer near the end
of each mode. Run `node scripts/test-sinkhole-showdown.mjs` locally against
port 4174 or set SINKHOLE_BASE_URL to the arcade root without a trailing slash.

## Racecar 1.2.0

Protocol 1.2.0 supports 2–8 people on the dev family relay. The host can fill
empty seats with CPUs up to four or eight total cars. Everyone gets the same
pace and upgrade package. Drivers choose any of the 25 vehicle bodies before
readying up, independent of career ownership. Duplicate picks are allowed.
The room keeps each driver's color and body through reconnects, heats and
rematches. Body choices never grant career abilities or affect collisions.
Ghost contact is the default. Physical contact
uses the host simulation. Drivers can vote on any of the 20 tracks. A tied
host vote wins, otherwise the first tied track wins. Changing the host track
clears votes. Settings changes require renewed readiness.

Choose one race or a three-race cup. The cup keeps class, contact, laps,
upgrades and CPU fill fixed. Points are 10/8/6/5/4/3/2/1. Equal finishes
earn equal points and tied leaders share the result. Finishers can watch the
remaining field for up to 30 seconds. Unfinished drivers rank by distance.
The private match record counts only the final outcome. Rematches reuse the
same room. The host is trusted for this casual mode.

Run `node tools/rooms/racecar.cjs 8` on the LAN and
`RACECAR_CUP=1 node tools/rooms/racecar.cjs 2` for a physical cup with CPU fill.
The checks accelerate the finish and cover role reloads and rematches.
Set RACECAR_URL for scripts/test-racecar-mobile.mjs and test-racecar-lab.mjs.

Production handoff for Sol. Before publishing the client, permit Racecar
1.2.0 with eight seats in the production allowlist and its server-side seat
check. Retain four for 1.1.0. The dev change on codex/racecar-eight is gated
by family mode in development. Use a production-specific change and verify
eight clients on shared Wi-Fi. Keep existing game limits and trusted proxy
configuration. Never apply the dev manifest to production.

### MindTwins

For the 1.0.0 production rollout, include `"mindtwins":{"versions":["1.0.0"],"maxPlayers":12}` in the relay GAMES map and deploy the relay build with MindTwins in the 12-seat family game list. The lobby requires at least three players. Verify room creation and joining on the public origin alongside the web release.

Run `node tools/rooms/mindtwins.cjs 4` on the dev LAN with Playwright and Chrome.
This creates a private room and checks invitations, scoring, typo correction,
host reload, and rematch. Use 12 for a full table with simultaneous reveal.
Use 3 to check a timed rematch with a guest reload and unanswered seats.
Run `node tools/rooms/mindtwins-local.cjs http://127.0.0.1:18564/` against
a local static server for touch and shared-device play.

### Midnight in Hollow Creek

Use `node tools/rooms/hollow-creek-local.cjs http://127.0.0.1:18564/`
with a local static server for the shared-phone test. Run
`node tools/rooms/hollow-creek.cjs 5` and `node tools/rooms/hollow-creek.cjs 12`
on the dev LAN. These create temporary private rooms, deal roles and play through
a town win and rematch. Five seats also checks host and guest reloads.

Hollow Creek uses server moderation. Deploy the moderator and allowlist together.
See the [release handoff](../../games/hollow-creek/README.md) before promotion.

### Caption Chaos

Use `node tools/rooms/caption-chaos-local.cjs http://127.0.0.1:18564/`
against a static server for one-phone play, voting, PNG download and rematch.
Run `node tools/rooms/caption-chaos.cjs 3` and `node tools/rooms/caption-chaos.cjs 12`
separately on the dev LAN with Playwright and Chrome. These use temporary rooms.
The three-player test also reloads the host and a guest during writing.
See [production handoff](../../games/caption-chaos/README.md) for relay requirements.
