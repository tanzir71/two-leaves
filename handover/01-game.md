# The game

You live in Sylhet, by the Keane Bridge. You take work wherever it is: a tea garden, a tourist boat, a night on the river, a walk to a waterfall. Every job ends somewhere worth seeing, and the place goes in your album as a postcard. A run ends when nobody will hire you any more, or when you choose to stop.

## The loop

1. **Choose.** A job board in every place. Three offers: calm, fair, bold. New ones after every job.
2. **Get there.** Drive your own CNG if it is near, take the night bus if it is far.
3. **Do the work well.** Two jobs carry the game: plucking tea and saving the stones. Both ask the same thing in different ways: you cannot have it all, so what first?
4. **Get paid, find the view, go again.** Pay buys tools. The view gives a postcard.

Nobody has to take a job. The whole division is open: 24 places, 244 km of road in game, and every river and haor between.

## Controls

| Action | Keyboard and mouse | Touch | Gamepad |
|---|---|---|---|
| Walk, steer | W A S D or arrows | Left stick | Left stick |
| Run, glide the boat | Shift | Push the stick to its edge | B |
| Gas and brake, throttle | W S | Right button, hold; drag down to brake | Triggers |
| Horn, whistle | Space | Second button | X |
| Pluck | Hold F, tap on the beat | Right button | Right bumper |
| Show the way to the scale | T | Second button | Y |
| Step in or out, board, dig, pull stones over | E, hold for the slow ones | Button appears | A |
| Carry, put down | F, G | Button appears | X, Y |
| Call the crew | C | Button appears | Left bumper |
| Look through the camera | C, when nobody is with you to call | Button appears | Left bumper |
| Bail | B | Button appears | Y |
| Let walkers rest, lend a hand | Q, E | Button appears | Y, A |
| Lamp | L | Tap the lamp on the HUD | D-pad up |
| Chart, album, jobs | M, P, J | Tap the chart window | Menu |
| Pause | Esc | Top corner | Start |

## Plucking: how much leaf can you bring in?

The rules are in `reference/missions/tea.js`. Port it as it is.

A shift lasts 4 minutes and ends with a horn. You walk the rows with a basket hung from your head and pluck whatever is in reach.

- **Leaf has an age.** Fresh is two leaves and a bud: light green, full pay. Wait too long and it turns coarse: duller, heavier, paid at a third. Plucked bushes grow back in about 2 minutes, so a row you did first is ready again before the horn.
- **The beat.** Hold to pluck. Tap on the beat, twice a second, and your hands speed up, to half as fast again. Miss it and they start over.
- **Pace.** Plucking at a full walk leaves a third of the leaf behind. Slow down on the good bushes.
- **The basket.** 14 kg. The fuller it is, the slower you walk: 35% slower when full. Leaf pressed in it for more than 100 s starts to spoil.
- **The scale.** Tip the basket at the weigh shed. One more row, or go back now? That is the whole game.
- **The slip.** Up to 8% coarse leaf is grade A and pays 1.25. Up to 22% is grade B and pays 1. More is grade C and pays 0.75. Leaf still in the basket at the horn counts half. After rain, 12% is taken off for water.

Grabbing everything brings in more kilos and less money. In the bot test, careful hands brought 19.9 kg worth 21.1 and greedy hands 30.0 kg worth 15.1.

**Big flush.** After rain every bush is ready at once and the target is far past what one person can do. Three to five pickers join you first. While they are with you they pluck beside you and carry their own leaf to the scale, so call them to the best section. Halfway through, the rain comes.

## Stones: how much can you save?

The rules are in `reference/missions/stones.js`. Port it as it is.

Taking stones from these rivers is banned, so in this game you never take one. You bring them back.

**Put the stones back.** Thieves hide stones under sand. Find the heaps by the spade marks, dig, carry them to your boat, and lay them on the bed they came from.

**Night raid.** Four or five beds of white stone, three to five boats, one of you, until dawn.

| Boat | What you see | What ends it |
|---|---|---|
| Empty, coming in | Low in front, quick: 7 m/s | Whistle within 30 m, or just be at the bed first |
| Loading | Two people lifting, 16 s to fill | Whistle, or come within 12 m: it bolts with what it has |
| Laden, running | Low in the water, slow: 5.2 m/s | Lie across its bow for 1.2 s. It throws its load in and flees |
| Gone | Past the way out | Nothing. Those stones are lost |

- Every boat comes back for more, up to five times, until shortly before dawn.
- A dumped load lies on the bottom for 90 s. Lift it (5 s) and put it on a bed (3 s), or another boat takes it.
- Your own hold takes 90 cubic feet. Full, you are 45% slower.
- You cannot be everywhere. The chart window shows every boat, the red tag at the edge of the screen shows the one about to get away.
- Keep 75% of the stones and you win. 90% is a perfect night.

## What a pickup changes

| Who or what | What you can do now | Goes when |
|---|---|---|
| River keepers, 2 or 3 | **Hook.** Hold alongside a laden boat for 4 s and its stones come over into your hold, not onto the bottom | They step off |
| Pickers, 3 to 5 | **Call.** They come to your section and pluck with you | The shift ends |
| Seven-layer tea | Steady hands: the beat window is twice as wide for 3 minutes | It wears off |
| Walkers, visitors | They see things first. A small tag shows the snake, the egret or the shallow water 4 s before you would | You bring them back |

The button appears when the first one steps aboard and goes when the last one leaves. `can(run)` in `run.js` decides.

## The other work

| Job | The skill |
|---|---|
| Boat trip | Steer up a clear, shallow river full of other boats. Smooth is good: hard knocks frighten the visitors |
| Fare | Drive well. Close passes pay, crashes cost |
| Guide | Keep a line of walkers together over mud, streams and steps. More than 12 m ahead and the last one stops |
| Quiet row, Ratargul | Two oars, left and right. Row softly and glide: noise sends the animals off |
| Across the haor | Open water, waves and squalls in a houseboat |
| Bird count, winter | Cut the engine, drift in, hold still for 3 s to count a kind |

## Postcards

Every place has one view. Stand within 14 m of it, or pass within 40 m in a boat, and hold E for a second. The card shows the hour and season you were there, and gives 500 points times your streak. The album is kept across runs. Places you have no card from are twice as likely on the job board.

## What is in the way

**Fairness rule.** Every hazard can be seen for at least 3 seconds at your closing speed. The spawner draws a clear lane first, then places things outside it.

**Close pass.** Clear a moving vehicle or boat by under 1.5 m at speed: 40 to 100 points times your streak, with a small `+60 Close pass` tag at the spot.

**The border.** The map stops at the border with India. On water it is a rope of red and white floats, on land a row of pillars. At 20 m a whistle blows. If you go on, the boat or CNG slows to nothing and turns round. No guards, no chase, no shot.

The full list is in `handover/06-things.md`.

## Staying on your feet

| Need | Full to empty | When it is empty | Fill it at |
|---|---|---|---|
| Energy | 15 min of work | You cannot run and your hands are 25% slower | Tea stalls, a meal, a water pump |
| Gas | 9,000 m, shown as 90 km | Push the CNG or row at 1.5 m/s, or wave down a passing CNG for 600 m of gas | Pumps, fuel cans |
| CNG or boat | 8 hard knocks | It stops. A roadside fix takes 15 s and gives back a quarter | Tea stalls with a mechanic, repair kits |

Under 20% the bar turns red and blinks. Prices are in `CARE` in `tuning.js`.

## Losing

You have a good name, three marks of it. A failed big job, or harm you caused, takes one, and your streak goes back to x1.0. Lose all three and nobody will hire you: the run ends. A failed small job costs streak only.

Nothing else ends a run. Falling in the water costs your load and a little energy.

## The year

The year turns by itself every 8 jobs, starting from the season you pick.

| Season | Water | What changes |
|---|---|---|
| Spring | Low to middling | First flush, fierce sun, sudden squalls |
| Monsoon | Full. Haors are seas, Ratargul floods | Tea at its best, big flushes, leeches, rising hill water |
| Autumn | Half | Clear days, every job open |
| Winter | Lowest. Sandbanks show, haors shrink to channels | Little tea, fog, birds. No swamp row, no flush |

A day lasts 20 minutes. Raids always run from midnight to dawn.

**Leeches and snakes** can be switched off when you start a run and in pause. Off means never drawn and never named: mud and steps take their place.

## Language

Place names in Bangla with the Latin name beside them. English for the rest. All text sits in `text.en.ts`, so `text.bn.ts` can follow once a reader from Sylhet has checked it.
