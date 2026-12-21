# MindTwins

Play with 3–12 people in one private room or pass one device. The host chooses
a 15, 30 or 50 point target, blank position, difficulty and reveal style.
Online rooms also offer 15, 30 or 60 seconds per prompt or unlimited time.
Leave the host tab in front for the timer and individual reveals.

Each player locks one word. Exactly two matches earn four points each. After
your first pair, each new pair partner earns you one extra point. A larger
group earns one apiece. Unmatched answers and passes earn zero. The host
can merge spelling variants before confirming. Forgiving mode suggests
possible merges. Strict mode leaves corrections entirely to the host.
Finish the round and share the win if tied for the lead at the target.

The host browser is the trusted referee. It receives answers before reveal.
Other guests receive lock status and only the words revealed so far.
The host tab's recovery checkpoint can include answers. Reload the same tab
within the relay's reconnect window. A permanent departure below three seats
requires a new room. Rematches keep the room and rotate through unused cues.

Protocol 1.0.0 requires the relay allowlist and a 12-seat ceiling for mindtwins.
Run node --test games/mindtwins/rules.test.mjs from the repository root.
