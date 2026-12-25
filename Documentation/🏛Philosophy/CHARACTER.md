# Character

This is a page that does not want to lie to a technician. It says where every number came from, and it keeps a failure red only when something is really wrong.

## Voice

Long, narrative comments that argue a case:

- `SWITCH/js/api.js`: "A LIVE ROW IS NEVER SIMULATED. If a real switch is unreachable that stays an error and says so, because a working-looking port map drawn over a switch that is actually down is the one failure this whole path must not create."
- `SWITCH/js/bus.js`: "SAID OUT LOUD, because a silent downgrade is how nobody notices the agent has been dead for a week."
- `SWITCH/js/boot.js`: "THREE ANSWERS, IN ORDER, AND THE WINDOW IS NEVER EMPTY."
- `SWITCH/js/switches.js`: "NOT `.error` — nothing is wrong."
- `SWITCH/js/simulator.js`: simulated values use documentation ranges so that no invented neighbour looks like a real device.

## What it cares about

- A guess is drawn as a guess: dimmed for a candidate, dashed for an assumed switch.
- One bus connection, owned by the shell.
- A person confirms each write.

## Odd choices

- The DOM is the switch list. The top-bar buttons carry `data-id`, `data-host` and `data-vendor`, and other files read them.
- Candidates are refreshed by a sync, not a rebuild, so the selection and focus stay.

## Scars

- An apostrophe in a room name broke the upstream inline handler, so names go in with `textContent`.
- An empty list and an unreachable server once showed the same sentence.
- A boot-time candidate card stayed forever until `reAskCandidates` was written.
