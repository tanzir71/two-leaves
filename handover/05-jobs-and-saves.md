# Endless jobs and saves

Port `reference/missions` to TypeScript without changing its logic. It has no dependencies and no browser calls except in `save.js`.

| File | What |
|---|---|
| `rng.js` | Seeded random numbers |
| `tuning.js` | Every number |
| `generator.js` | Makes three offers for any place, for ever |
| `run.js` | Takes a job through its stages, scores, spends, buys, loses marks, ends |
| `tea.js` | A plucking shift as plain data |
| `stones.js` | A night of guarding as plain data |
| `save.js` | Autosave, resume, past runs, album, export |
| `text.en.js` | Every line of job text |
| `bots.js` | Simple players for the balance test |
| `test.mjs` | The last milestone |

The test checked 2,304 offers at all 24 places and played 17,820 jobs, 9,753 of them big, with no dead end, at 0.03 ms a job. It also reads the map and checks that boat routes, stone beds, tea sections and trails are where they should be in every season. How any of it feels to play is untested.

## How a job is made

Seed + job number + place + slot gives the same offer every time. So a resumed run, or a friend typing the same seed, gets the same jobs.

1. Pick a type that suits the slot: calm, fair or bold. Recent types are rare. The season rules some out.
2. Pick a place that can host it. Nearer is likelier, the last five are skipped, and a place with no postcard yet is twice as likely.
3. Add up to three twists that fit the season and the heat.
4. Check time and reward. Any failure, try again.

The first board is the same for everyone: pluck at Malnicherra, a boat trip at Sada Pathor, put stones back at Sada Pathor.

Heat climbs quickly at first and flattens: 1.0 at the start, 2.3 by job 10, 3.1 by job 30, never over 4.6. Every fifth job is easier.

| Type | Shape | From job | Seasons |
|---|---|---|---|
| `tea` | Shift, weigh | 1 | All, rare in winter |
| `ferry` | Board, up the river, wait for pictures, back | 1 | All |
| `ride` | Pick up, drive, drop | 1 | All |
| `stones` | Find heaps, carry, lay on the bed, return | 2 | All |
| `trail` | Meet walkers, lead them, wait at the view, back | 3 | All |
| `swamp` | Board, row, find 2 to 4 animals, back | 3 | Monsoon, autumn |
| `haor` | Board, cross open water, wait, back | 4 | Spring, monsoon, autumn |
| `birds` | Board counters, find 3 to 5 kinds, back | 4 | Winter |
| `raid`, big | Keepers aboard, guard until dawn, put back what you carry, return | 2 | All |
| `flush`, big | Meet pickers, a long shift, weigh | 2 | Spring, monsoon, autumn |

The bold offer is a big one whenever one can be made. It may be anywhere in the division, and never in the last three areas it was in.

**Twists:** night, fog, rain, fierce sun, leeches, half picked already, overgrown, squall coming, hill water rising, low water, roads full, in a hurry, easily startled, one boat is a decoy, two ways out, a truck is waiting.

| Twist | What it does |
|---|---|
| Rain | On tea, wet leaf from the start. On roads, brakes are half as good. On trails, mud |
| Fierce sun | Energy runs down twice as fast outside shade trees |
| Leeches | Every 40 s one finds you: press E or lose 5% energy |
| Half picked, overgrown | Set in `newShift()` |
| Squall | Wind and waves for 50 s, announced 20 s before |
| Hill water rising | On a raid, the current pushes 1 m/s. On a trail, the short way closes when the time is up and you go round |
| Low water | Sandbanks beside the route. Draw the edge 3 m further in |
| Easily startled | Noise counts one and a half times |
| Decoy, two ways out, truck | Set in `newWatch()` |

## Getting there

A place up to 3,200 m away by road starts with a drive. Further than that, the night bus takes you there in an 8 s cut, and your CNG comes along on the roof.

## Stages

| `kind` | Done when |
|---|---|
| `drive` | You stop within 8 m of the job board there |
| `transfer` | The cut ends |
| `board` | Everyone in `p.who` is aboard or beside you |
| `shift` | The horn sounds |
| `weigh` | The last basket is tipped, or 20 s pass |
| `gather` | All heaps are in your boat |
| `guard` | `stepWatch()` says it is over |
| `putback` | The hold is empty. With `loose`, whatever you carry, nothing is fine |
| `cruise` | The boat is within the radius of the spot |
| `wait` | `p.s` seconds near the spot |
| `spot` | `p.see` animals found |
| `lead` | The last walker is at the spot |
| `deliver` | Everyone is back where they boarded |

`act.complete()` takes how well it went: `slip()` for tea, `report()` for a raid, the share of calm visitors, walkers or animals for the rest.

## Score

| For | Points |
|---|---|
| A job | 70 a minute of expected time, more with heat, half as much again if big |
| Doing it badly | Down to 40% of that |
| Leaf | 12 a kilo, times the grade |
| Stones put back | 1.2 a cubic foot |
| People carried | 25 each |
| Close pass | 40 to 100 |
| New postcard | 500 |

Streak runs from x1.0 to x3.0: +0.1 for a job done well, +0.2 if it was big, +0.01 per close pass, -0.3 for a failed job, back to x1.0 when a mark is lost. A late job pays half.

Money is separate from score: 62 taka a minute of expected time, 9 a kilo, 1.1 a cubic foot. It buys tea, gas, repairs and tools. Five tools with three steps each are in `TOOLS`.

## How hard it is, by bot

| Boats in a raid | Doing nothing keeps | Nearest boat first | Choosing well | Choosing well, no keepers |
|---|---|---|---|---|
| 3 | 66% | 90% | 97% | 94% |
| 4 | 66% | 83% | 95% | 86% |
| 5 | 60% | 77% | 81% | 71% |

A win is 75%. The first raids have three boats, four come from about job 6 and five from about job 21. These bots steer perfectly and see the whole chart, so expect people to do worse: if a first raid is lost more than half the time, slow the thieves before anything else.

## Saves

In this browser's local storage only. Nothing leaves the device.

- **Autosave** every 20 s, at every stage change, and when the tab is hidden or closed.
- **Two slots in turn**, each with a checksum. If the newest is damaged, the other is used.
- **Resume** puts you back at the same spot, job, stage, needs and score. A shift or a raid resumes half done: its whole state is in `run.sim`. If you were in a squall or beside a border, you start from `safePose`, the last quiet spot.
- **The album** belongs to the player, not the run, and only grows.
- **Past runs:** the best 50. "Replay this seed" starts the same run again.
- **Export and import** as one line of text, or a file. Import only ever adds.
- If storage is blocked or full the game still plays, and the title screen says it cannot save.
- Safari clears a site's storage after seven days of browser use without a visit. Say so next to Export, and offer Export after a new best.
