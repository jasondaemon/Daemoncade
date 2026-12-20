# Meddle 1.0.0 Stable

Production release: the current authored worlds, terrain and animation work,
solo progression, and private Dominion rooms for 2–4 players. Start and join
rooms from the standalone arcade. Invites request entry; the host approves
guests before they can play. Multiplayer never overwrites solo saves.

The game's release version is 1.0.0. Its independent relay compatibility ID
remains 1.1.0, matching the tested client and server contract. A server restart
ends rooms; there is no persistent account or cross-device save service.

## Earlier LAN qualification notes

Baseline f22e453 on codex/dev. Chrome play at 1100×720 and 390×844 showed clipped stats, a scrolling power list, overlapping walkers and broken snow banks. The recent face studies (de40e94 through 987ccd6) are opt-in and disable saves. The ordinary game still projects nonplanar quads, picks water differently and places feet at tile averages. Keep title illustration, music, rotating dwelling art, veterans, orders and four authored rulesets. Defer standalone Frontier (separate resource game and save) and diagnostic renderers.

1. Compare a seeded opening with bounded grades, continuous foot heights and painted contours in the current Canvas painter. Check rotations before extending.
2. Connect routes, edits, previews and powers. Give builders destinations, protect rival foundations and audit conquest pacing.
3. Rig walkers, stage construction and impacts, simplify command access and handle interruption.
4. Exercise Chrome matches and storage, capture motion and performance, then fast-forward LAN only and verify the build marker.

Design references
- [Populous manual](https://ts.popre.net/archive/Downloads/Docs/Populous_1989_Manual.pdf) connects plateau size with expansion and defense. Show buildable terrain during edits.
- [Reus 2](https://store.steampowered.com/app/1875060/Reus_2/) makes local environmental relationships important. Keep cultivation visible beside dwellings.
- [The Universim](https://store.steampowered.com/news/posts/?appids=352720&enddate=1617300026&feed=steam_community_announcements) uses brief local marks after intervention. Use short effects anchored to the affected land.

All new visuals are original canvas drawing under the repository license. Existing local art and recordings retain their existing provenance. No third-party assets added.
