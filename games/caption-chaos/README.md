# Caption Chaos

3–12 players. Start a private room, or pass one phone. See How to play for the rules.
Shared-phone play defaults to unlimited time. If selected, the writing timer starts
at each handoff. Private rooms use the server clock and simultaneous submissions.
Ties share the round bonus. An unanswered ballot counts as an abstention.
A round needs at least two captions to award points. Rematches retain the deck.

The room referee runs in memory. It accepts one submission and one vote per seat
and round. The host receives the same anonymized reveal as guests. No vote-to-voter
mapping is published. Names appear with results, never on exported pictures.
Use trusted private groups. Player text is validated for length and rendered as
text, but there is no profanity filter. The room ends if a player leaves permanently.
Reconnect by reloading the same tab within 60 seconds. Local play trusts the
shared device and is cleared on reload. Save favorites before a rematch.

## Production handoff

Deploy the moderated relay code from codex/caption-chaos-dev before enabling
the site. Include caption-chaos 1.0.0 in the family allowlist with 12 seats and
the server/referee.mjs module in the image. Use production-specific settings.
Keep referee.mjs identical between relay and client. No accounts, external
image services or new endpoints are needed. See tools/rooms for smoke tests.

The [art prompts](../../docs/art/caption-chaos.md) describe the 208 original scenes.
The gallery, voice selection and PNG exports run locally in the browser.
