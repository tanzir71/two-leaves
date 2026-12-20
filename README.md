# Two Leaves • A browser game set in Sylhet, Bangladesh

[Play Two Leaves](https://tanzir71.github.io/two-leaves/) in a desktop or phone browser.

In Two Leaves (দুটি পাতা), you live near Keane Bridge in Sylhet. Pick up a fare in your CNG, guide visitors through Ratargul or take a night shift with the river keepers at Sada Pathor. Jobs change with the seasons. Each of the 24 places has a postcard you can keep across runs.

## A first shift

Choose **Tea shift at Malnicherra** to practise without changing your saved run. Walk through Malnicherra’s tea rows, pick two leaves and a bud and weigh the basket before the horn. A shift lasts four minutes. Pale bushes give the best leaf. A full basket slows you down, and anything left in it at the horn counts for half.

Move with WASD or the arrow keys. Hold F near a bush, or tap twice a second for a faster rhythm. Press T for directions and E at the scale. On a phone, use the stick and the two buttons.

## Exploring Sylhet

Start a new run, choose a season and press **J** for the local job board. Select a job and follow the gold route on the map. Press **M** for the division map, **P** for your postcards and **U** for tools. Between jobs, select any postcard slot to take the night bus there. Hold **E** for a second at the view.

| Activity | Controls |
| --- | --- |
| Walking | WASD or arrows to move, Shift to run, E to enter or leave your CNG |
| Driving or boating | W for throttle, S for brakes and reverse, A and D to steer. Hold T for help following a route. Space sounds the horn. |
| Travelling with a group | E to board or finish. Hold Q to wait for walkers, Shift to glide quietly or B to bail at low speed. |
| Night watch | Space to whistle, L to switch the lamp, F to hook a loaded boat with keepers aboard. Block its path to make it drop the load. Hold E to lift and G to put back. |
| Hidden stones | Hold E by a mound, then F to carry and G to load. Hold G at the bed. |
| Tea stall | R near a board for tea, food, repairs and gas |
| Pause | Esc to pause, export a save, change controls or end the run |

Saves stay in this browser. Use **Saves** to export a backup before clearing site data or changing browsers. After the game finishes caching, the same link can open offline.

## About me

I’m [Tanzir Rahman](https://tanziro.com). I make browser games about places in Bangladesh. In [Rangamati](https://github.com/tanzir71/rangamati), you ferry people across Kaptai Lake. In [Kuakata](https://github.com/tanzir71/kuakata), you go fishing on the coast. In Two Leaves, a walk through the tea garden comes down to one small decision. Is there time for another row?

## Development

Install Node.js 24, then run `npm ci` and `npm run dev`. The production build uses `npm run build`. GitHub Pages serves the static files in `docs/` on `main`. The game uses Three.js, TypeScript and Vite.

[Credits and map licences](handover/credits.md) · [Milestone log](handover/STATUS.md)

The map uses data from OpenStreetMap contributors, Overture Maps, ESA WorldCover, EC JRC/Google and Mapzen. Geography, wages and travel times have been adapted for play.


## Checks

Run `npm test` for the seeded missions, map data, movement, saves and seasonal routing. Run `npm run framing` for the ten simulated camera paths.

For browser checks, install the Playwright browsers with `npx playwright install chromium firefox webkit`. Build and run `npm run preview -- --port 4382`, then use `npm run play`, `npm run resume` and `npm run album` in another terminal. Override `PLAY_URL` to check a different deployment. Browser captures go into the ignored `test-results/` directory.

