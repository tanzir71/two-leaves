# Two Leaves milestone log

## 1. Pluck a shift at Malnicherra

Done. Walk, run, pluck, follow the scale marker, tip a basket and play a new seed. Built with strict TypeScript and the provided JS pixel kit, map sampler and shaders. The preview opened and plucking advanced the basket without console errors.

Decisions. Published as tanzir71/two-leaves. The About Me section is in the project README. The first shift starts near the scale with a 13 kg target. The horn is synthesized. The small map currently draws roads and tea sections.

Next. Add CNG traffic, needs, menus and local saves.

## 2. Drive from Keane Bridge and save a run

Done. Title, character and season choice, driving, dismounting, traffic, close passes, wear and fuel, tea stalls, pause, run records, replay and file backups. Opened a spring run and drove with no console errors.

Decisions. The job generator is typed here because run.ts imports it. Job offers stay hidden until the next milestone. Practice lives separately from the save. Road service is grouped around each board. A horn call gives emergency gas when empty. Traffic uses nearby road lines and turns off at their endpoints.

Next. Connect jobs and pay, boating, directions and map.

## 3. Connect job offers, driving directions and tourist boats

Done. The seeded board, stages, map, pay, bus, tea work, fares and ferry trips are playable. Resumed the driving save, took the night bus and steered up the Dhalai without console errors.

Decisions. Press J for the local board, even away from its sign. T offers steering help on marked routes. The board draws replacement offers from later rerolls while some job types are hidden. Transfers between the local board, ghat and rows are automatic. Short boat routes currently make a single round trip.

Next. Stone recovery, guarding, keepers and reports.

## 4. Guard white stone beds and return hidden loads

Done. Added water routing, night watch, whistle, keeper-only hook, blocking, retrieval, lamp, marks, job loss, morning report and daytime recovery. Started a three-boat watch at Sada Pathor with two keepers and no console errors.

Decisions. Shallow bank heaps are reached from the boat. E digs, F carries and G loads. Crew are seated at model sockets. The watch uses the supplied rules with a seasonal flood fill. Boat tags point to the closest loaded boat.

Next. Crew shifts, weather and the changing year.

## 5. Call a picking crew and follow the seasons

Done. Big flush offers, call the crew with C, rain and wet leaf, heat, removable leeches and a wildlife toggle. Season changes rebuild the map after eight jobs. Played the spring shift without console errors.

Decisions. The crew credits leaf directly at the scale as in tea.js, with workers walking to each called location. Sun drains energy across the garden. Lighting currently changes by time of day.

Next. Nature trips, postcards, tools, remaining twists and local landmarks.

## 6. Explore all 24 places and collect postcards

Done. All ten job families use the original generator. Added quiet spotting, waves, bailing, walkers, tools, local props, terrain border markers, twists, album and travel. Opened an existing watch and the album without console errors.

Decisions. Outside a job, the album offers a free eight-second bus journey to a viewpoint. Some species share the available bird models. Walkers use direct following. Flood detours, wind, traffic and several hazard warnings are simplified. Stamp details stay in settings. The water map and movement apply the shallow twist together.

Next. Offline caching, settings, music, effects, interface and rendering work.

## 7. Add sound, offline play, accessibility and phone controls

Done. Four 80-bar scores, effects, new render detail levels, safe areas, clear type, reduced motion, colour-safe leaf, remapping, basic gamepad input, PNG sharing, credits and a versioned offline cache. Updated search metadata and project description. Opened a practice shift and picked tea with no console errors.

Decisions. The built-in browser showed that Suno was out of monthly credits. Music and sound effects use original Web Audio synthesis instead. Offline play requires the background cache to finish. The title image and all sprites are from the supplied UI.

Next. Port and run the full test suite, play on desktop and phone sizes, fix issues and report remaining gaps.

## 8. Verify missions, saves, seasonal navigation and offline play

Done. Built the static game and ported the supplied mission and map suite. The suite passed 2,304 offers across 24 places and 17,820 jobs, including 9,753 big jobs. Nine additional tests cover movement, damage, repairs, saves and seasonal navigation. All 50 applicable route and season pairs passed sampling with the game's shoreline wobble. Both approaches and all eight beds at each stone site are connected after adjusting the boat targets.

Browser results. Two 60-second Playwright drives at 1440 × 810 and 844 × 390 passed reload, resume and offline play in Chromium. Short checks also passed in Chrome, Edge, Firefox and WebKit. A separate run collected all 24 postcards, carried them across the end of a run and saved the share card as a PNG. That test shortened the bus cut. Mid-shift and mid-watch reloads kept the basket and load. The storage-blocked practice shift worked. Seven phone-sized samples peaked at 74 draw calls and 143,546 triangles. Ten simulated camera paths sampled 300 positions each and averaged 75% to 100% enterable area in the ground-plane projection.

Changes. Fixed offline asset matching, phone actions, the trail start, camera framing, distant tea geometry and posed people. A few original coordinates are on sand, across disconnected shallows or beyond the border. The game projects raid approach points and postcard stops onto accessible cells. The source map is unchanged. The night watch requires active participation. The original reference archive stays local, with map attribution, sources and bake scripts in the repository.

Next. Real-device frame rates, iPhone Safari and Android Chrome still need hands-on checks. The phone measurements use desktop browser emulation. First-time player difficulty, the minimum reaction time of every hazard, continuous five-minute visual coverage and the absence of allocations in every frame remain unconfirmed. Some crowd, wildlife, seasonal hazards and crew animation are simplified. The cultural and language review in open-gaps.md remains outstanding.
