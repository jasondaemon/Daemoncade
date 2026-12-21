# Midnight in Hollow Creek

5–12 people, one shared phone or a private room. The in-game How to play guide
covers rules, roles, victory conditions and the difference between modes.
In a room, use one device per person. Conversation is in person or on a separate call.
Only one phone needs local speech enabled. Voice availability varies by device.

## Release handoff

Ship the moderated relay before enabling online play. Register hollow-creek
protocol 1.0.0 for 12 seats in the family allowlist. The server needs the
moderated room handlers and server/moderator.mjs from codex/hollow-creek-dev.
Review production configuration separately. Simply adding the slug to a
generic relay is insufficient. No database, accounts or additional endpoints.

The host can advance public announcements but receives only their own private
view. No guest inputs are forwarded. A disconnect pauses the server clock for
up to 60 seconds. An explicit exit or permanent departure closes the game.
Rematches require everyone to opt in and keep the room code. Shared phone
play is offline after loading and trusts the device owner. Reload ends it.

Keep moderator.mjs identical in the relay and game. Run node --test
games/hollow-creek/moderator.test.mjs, then the local and LAN checks in tools/rooms.
