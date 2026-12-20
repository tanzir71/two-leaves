# People, vehicles, boats and hazards

Starting numbers, not playtested. Jobs, tea and stones use the copy in `reference/missions/tuning.js`. The rest belong in `src/tuning.ts`.

## What you can be or drive

| Name | Model | Speed m/s | Turn deg/s | To 90% s | Carries | One thing about it |
|---|---|---|---|---|---|---|
| On foot | `picker_woman`, `picker_man` | 3.4 walk, 5 run | at once | 0.2 | Basket, 14 kg | Goes everywhere dry. Running doubles energy use |
| CNG | `cng` | 15 | 95 | 2.6 | 3 people | Roads and lanes. 40% speed on grass and sand |
| Tourist boat | `tourist_nouka` | 8 | 60 | 1.8 | 8 people or 90 cubic feet | The river and raid boat |
| Row boat | `dingi` | 2.4 | 80 | 1 | 4 people | Silent if you glide. Ratargul |
| Engine boat | `engine_nouka` | 7 | 55 | 2 | 2 counters | Cut the engine near birds |
| Houseboat | `haor_houseboat` | 6 | 35 | 3.5 | 12 people | Rides waves, turns slowly |

A job lends you the boat it needs at the ghat. The CNG is yours and waits where you left it.

## How things move

- **On foot:** turn at once, slide along edges. Mud and the first 4 m of shallow water take 40% off. Steps and bridges do not.
- **CNG:** thrust toward the chosen speed. Turning is full from 4 m/s and eases to 45 deg/s at top speed. Brakes 9 m/s each second, half that on a wet road. Off the road it slows, it never sticks. Reverse always works.
- **Boats:** position, heading, speed and sideways slip on a flat plane. Turning needs way on. Slip dies at 2.5 per second. A bank grounds you softly. Bob and roll are for show, except on the haor.
- **Rowing:** left and right oar. Both together go straight. Shift glides: no stroke, no noise, speed falls by a third each second.
- **Knocks:** under 30 degrees is a scrape, 25% speed and a quarter of a hit. Head-on above 60% speed is one full hit, then 1 s without damage. Passengers flinch, nobody is hurt. People on foot always step aside.

## Noise, for the swamp and the bird count

Noise runs from 0 to 1. Engine 1, rowing hard 0.45, rowing softly 0.25, gliding 0.1. It falls by half each second. An animal within 25 m leaves when noise goes over 0.6. Stay within 14 m under 0.3 for 3 s and it counts as seen. The small bar above the boat shows it.

## Waves, for the haor

- Waves come in sets: two small, one big. A foam line marks the big one 3 s ahead, and the red strip says which way to turn.
- Meet it within 45 degrees of the bow. Side on, you take water: 18% from a big wave, 8% from a small one.
- Hold B at low speed to bail, 10% a second. At 100% the boat settles on a shoal, the job fails and everyone wades ashore.
- Calm haor has no waves worth the name. Squalls bring them, in spring and the monsoon.

## Walkers, for the trails

They follow in a line, 1.4 m apart, at 2.7 m/s. More than 12 m behind, the last one stops and the panel says so: wait with Q, or go back and give a hand with E. A slip in the mud costs 4 s. All of them must reach the view.

## What to watch for

| Hazard | Where, when | What it does | How you see it coming |
|---|---|---|---|
| Bus, truck | Main roads. Stone trucks near Sada Pathor and Jaflong | Full hit. Never moves for you | Horn 3 s before it enters the frame, lamps at night |
| Laguna, CNG, rickshaw | Roads and lanes, thick in Sylhet and Sreemangal | Scrape or hit | They signal with the body: a lean before a turn |
| Cows | Lanes and fields | Scrape. They are never hurt | White, slow, always in twos or more |
| Wet road | Rain | Brakes halved | Darker road, puddles |
| Boulders | Stone rivers | Full hit | Pale ring in the water around each |
| Shallows | Every river in winter, stone rivers always | Grounding | Water turns clear, the state line says which side |
| Other boats | Sada Pathor, Jaflong, Lalakhal, Sunamganj | Scrape, streak lost | Wakes |
| Rope floats | The border, the bathing place at Sada Pathor | Stops you softly | Red and white |
| Hyacinth, lilies | Swamp, haor edges | Half speed | Green mats |
| Bamboo stakes, brush piles, nets | Haors, slow rivers | Scrape. Nets foul the engine: hold E, 4 s | Poles and orange floats |
| Drift logs | After rain, hill rivers | Knock | Half sunk, a ripple in front |
| Squall | Haors, spring and monsoon | Wind and waves for 50 s | Dark line on the water, 20 s before |
| Green snake | Trails and tea rows, monsoon | Walkers stop until you step around it | Tag at 4 s |
| Leeches | Monsoon, tea and trails | 5% energy | A spot on your leg and a tag |
| Mud | Trails after rain | 40% slower, walkers may slip | Dark, shiny patch |

Gibbons, egrets, ducks and monkeys are there to be seen. They are never hazards and cannot be hurt.

## Traffic

- Follows `roads.json` on the left side of the road, as in life. Slows in towns. Buses and trucks hold their line, small things move aside late.
- Boats follow the boat route of the place and keep to the right.
- Spawn at 1.6 times the view from the player and remove at 2.2 times. Never spawn inside the view.
- Busy: 12 vehicles around the Keane Bridge, 8 boats at Sada Pathor by day. Quiet: 2 on a lane.

## The gang and the keepers

- Thieves use `thief`, dark clothes, face cloth, no mark. Two to a `barki`. Blocked or hooked, they raise their hands, then row off empty.
- Keepers use `keeper` and `keeper_woman`, teal shirts, with a torch and a bamboo pole with a hook. Nobody carries a weapon.
- The truck in the `truck` twist waits on the bank with its lamps off. Come within 10 m of the bed and it drives away empty.
