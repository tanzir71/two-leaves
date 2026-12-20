# Milestones

Each milestone ends with a push to `main` and a page that plays. The owner starts playing after milestone 1. Nothing is tested properly until the last milestone; until then, only check that the build finishes and the page plays without console errors.

Do them in order. If something in a milestone fights back for long, ship the simple version, note it in `STATUS.md` and move on.

---

## 1. Pluck a shift

**You can now:** open the link on a laptop or a phone, walk the rows at Malnicherra, fill a basket on the beat, tip it at the scale and read your slip before the horn.

- Vite project, publishing to `/docs`, GitHub Pages on
- World loading around the player, terrain, tea rows, light and fog from `reference/lookdev`
- Walking, running, ground you cannot enter, the camera
- Port `tea.js` with its numbers. Bushes change colour as they are plucked, turn fresh and turn coarse
- The horn, the weigh slip, "Again" with a new seed
- HUD: place sign, job strip, basket, beat, chart window, score, `tanziro.com`
- Keyboard, and a touch stick with two buttons

## 2. The road

**You can now:** step into your CNG at the Keane Bridge, drive any road in Sylhet Division, dodge buses and cows for close passes, run low on gas, and close the tab and carry on later.

- CNG driving, roads from `roads.json`, stepping in and out anywhere
- Traffic, knocks, close passes, streak
- Energy, gas and CNG wear, with pumps and tea stalls that fill them
- Title, new run, pause, run ended, past runs, the share card
- Port `save.js` and `run.js`: autosave, resume from the last point, past runs, export and import

## 3. Jobs that never end

**You can now:** read a job board in any place, take tea work, fares and tourist boats, get paid, and see the white stones of Sada Pathor from the water.

- Port `rng.js`, `generator.js` and `text.en.js` as they are. Do not rewrite the logic
- Job board, job strip, stages, timers, the night bus
- Boats: steering, shallows, boulders, other boats
- Job types in this milestone: `tea`, `ride`, `ferry`. Filter the rest out of the offers until theirs
- The chart screen, with routes from `routes.json`

## 4. Save the stones

**You can now:** guard the beds through a night: whistle boats off, block the laden ones, pick up river keepers and hook the stones back, then read what is left in the morning.

- Port `stones.js` as it is. Boats move along water with the distance to the edge, never across sand
- `raid`, with the lamp, the whistle, the way out, dumped loads and the red tag at the screen's edge
- The hook, which exists only while keepers are aboard
- `stones` by day: find heaps, dig, carry, lay back
- Good name marks, the morning report, the job lost screen

## 5. The big flush

**You can now:** meet a crew of pickers, call them to the ripest section and race the rain for fifty kilos.

- `flush`, with the crew plucking beside you and carrying their own leaf
- Rain, wet leaf, fierce sun, leeches with their off switch
- Seasons: water level, colours and the year turning every 8 jobs

## 6. All of Sylhet

**You can now:** row through Ratargul, cross Tanguar Haor in a squall, lead walkers to Hum Hum, count ducks in winter, buy tools, and fill the album with all 24 places.

- `swamp`, `haor`, `birds`, `trail`
- Every twist in `TWISTS`
- Postcards and the album, the tools screen
- All 24 places dressed with the props that belong to them, see `handover/03-world.md`

## 7. Sound, phone and finish

**You can now:** hear it, play it comfortably on a phone, and leave it to a friend.

- Music: generate with Suno through the built-in browser. One for the gardens, one for the river by day, one for the raid, one for the haor in a storm. Crossfade, never loop under 2 minutes. The plucking beat is 120 a minute, so the garden track must sit at 120 or 60
- Sounds from open sources, with each licence in `handover/credits.md`. Horn, whistle, gibbon call, rain on leaves and engine first
- Phone layouts, safe areas, landscape prompt
- Settings, colour-safe leaf and warnings, reduced motion, clear type, remapping, beat sound off
- Works offline after the first visit
- Share card saved as a PNG
- Detail levels and instancing up to the targets in `AGENTS.md`
- Credits screen from `handover/credits.md`

## 8. Test everything

Now, and only now.

- Port `reference/missions/test.mjs` and run it on the TypeScript version, its map checks included
- Unit tests for movement, collisions, needs, saves
- Playwright: open, play 60 s, reload, resume, on desktop and phone sizes
- Check each line in the list below by playing
- Fix, balance, push

### Checklist

| Check | Pass |
|---|---|
| Ground you can enter | At least 70% of the frame, averaged over 5 min in each of 10 places |
| Fairness | No hazard appears with under 3 s to react |
| Plucking | A first-time player reaches 13 kg on the first job. Careful play pays more than greedy play |
| The beat | Playable with sound off, by the light on the bar alone |
| Raids | A new player wins a first raid, three boats, by the third try. Doing nothing never wins |
| Hook | Never shown without keepers aboard |
| Water | All 13 boat routes are sailable in every season they have jobs. No boat crosses sand |
| Border | You cannot cross it anywhere on foot, by road or by water. You are always turned back within 3 s |
| Endless | 200 jobs in a row by bot without a dead end |
| Album | All 24 postcards can be reached |
| Saves | Kill the tab in mid-shift and mid-raid: resume at the same place, same job, same basket, same score |
| Storage blocked | The game still plays and says it cannot save |
| Leeches and snakes off | None drawn, none named, in 20 trail and tea jobs |
| Speed | 60 fps on a mid-range phone, targets in `AGENTS.md` |
| Watermark | On every screen, never covered |
| Browsers | Chrome, Safari, Firefox, Edge; Android Chrome, iPhone Safari |
